// SnapIt -> DeepSeek Harness job runner.
// Launched by the generated run-dsh-agent.ps1 for jobs dispatched with the
// "dsh" harness. It executes `dsh --profile headless -`, takes the request from
// dispatch.txt and sends it through stdin (no shell quoting / command-line
// length limits), and records the same status.json contract as the Hermes
// runners: queued -> running -> done | error.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { extractRequest } from './board.js'

export const DSH_PROFILE = 'dsh'

const CLI_REL = path.join('dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js')
const DSH_ARGS = ['--profile', 'headless', '-']

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function stripBom(text) {
  return String(text == null ? '' : text).replace(/^\uFEFF/, '')
}

// DSH stores the DeepSeek key under named refs inside ~/.dsh/.credentials.yaml
// (newer versions) or in a flat mapping (older ones). Either way the line is
// `DEEPSEEK_API_KEY: <value>`. An explicit environment variable always wins.
export function readDshApiKey(env = process.env, homeDir = os.homedir()) {
  if (env && typeof env.DEEPSEEK_API_KEY === 'string' && env.DEEPSEEK_API_KEY.trim()) {
    return env.DEEPSEEK_API_KEY.trim()
  }
  const text = readText(path.join(homeDir, '.dsh', '.credentials.yaml'))
  const match = /^[ \t]*DEEPSEEK_API_KEY[ \t]*:[ \t]*(\S.*?)[ \t]*$/m.exec(text)
  if (!match) return ''
  let value = match[1].trim()
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1)
  }
  return value
}

// The desktop DSH bundles its CLI behind the Electron executable: the .cmd shim
// sets ELECTRON_RUN_AS_NODE=1 and runs dsh-desktop-host/lib/cli.js inside
// app.asar. Spawning the exe directly keeps the prompt on stdin and avoids cmd.
// SNAPIT_DSH_APP overrides the application folder (used by tests / custom
// installs outside %LOCALAPPDATA%\Programs).
export function resolveDshCli(options = {}) {
  const env = options.env || process.env
  const exists = options.exists || fs.existsSync
  const candidates = []
  if (env.SNAPIT_DSH_APP && String(env.SNAPIT_DSH_APP).trim()) candidates.push(String(env.SNAPIT_DSH_APP).trim())
  if (env.LOCALAPPDATA) candidates.push(path.join(env.LOCALAPPDATA, 'Programs', 'DeepSeek Harness'))

  for (const appDir of candidates) {
    const exe = path.join(appDir, 'DeepSeek Harness.exe')
    const asar = path.join(appDir, 'resources', 'app.asar')
    if (!exists(exe) || !exists(asar)) continue
    return {
      command: exe,
      args: ['--expose-internals', path.join(asar, CLI_REL), ...DSH_ARGS],
      env: { ELECTRON_RUN_AS_NODE: '1' },
    }
  }
  return null
}

function writeStatus(jobDir, status) {
  const file = path.join(jobDir, 'status.json')
  const text = JSON.stringify(status, null, 2) + '\n'
  try {
    fs.writeFileSync(file + '.tmp', text, 'utf8')
    fs.renameSync(file + '.tmp', file)
  } catch (error) {
    try {
      fs.writeFileSync(file, text, 'utf8')
    } catch (ignored) {
      /* the caller still reports the failure on stderr */
    }
  }
}

export async function runJob(jobDir, options = {}) {
  const job = path.resolve(String(jobDir || ''))
  const spawnImpl = options.spawnImpl || spawn
  const dispatch = readText(path.join(job, 'dispatch.txt'))
  const request = extractRequest(dispatch)

  const status = {
    version: 1,
    state: 'queued',
    pid: null,
    profile: DSH_PROFILE,
    sessionId: '',
    exitCode: null,
    startedAt: null,
    finishedAt: null,
    updatedAt: new Date().toISOString(),
    detail: '',
  }

  function save() {
    status.updatedAt = new Date().toISOString()
    writeStatus(job, status)
  }

  function abort(detail) {
    status.state = 'error'
    status.detail = detail
    status.finishedAt = new Date().toISOString()
    save()
    try {
      process.stderr.write('[snapit-dsh] ' + detail + '\n')
    } catch (error) {
      /* stderr may be unavailable */
    }
  }

  if (!request.trim()) {
    abort('empty-request')
    return { ok: false, error: 'empty-request' }
  }

  const cli = options.cli || resolveDshCli()
  if (!cli) {
    abort('dsh-cli-not-found')
    return { ok: false, error: 'dsh-cli-not-found' }
  }

  const env = { ...process.env, ...(cli.env || {}) }
  if (!env.DEEPSEEK_API_KEY) {
    const key = readDshApiKey(process.env)
    if (key) env.DEEPSEEK_API_KEY = key
  }

  const outFile = path.join(job, 'dsh-output.txt')
  const errFile = path.join(job, 'dsh-error.txt')
  let outStream = null
  let errStream = null
  try {
    outStream = fs.createWriteStream(outFile, { flags: 'w' })
    errStream = fs.createWriteStream(errFile, { flags: 'w' })
  } catch (error) {
    /* fall back to console-only output */
  }
  if (outStream) outStream.on('error', function () {})
  if (errStream) errStream.on('error', function () {})

  status.detail = ''
  save()

  let child
  try {
    child = spawnImpl(cli.command, cli.args, {
      env,
      cwd: options.cwd || os.homedir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })
  } catch (error) {
    abort('spawn-failed: ' + String((error && error.message) || error))
    return { ok: false, error: 'spawn-failed' }
  }

  let settled = false
  let doneResolve = null
  const done = new Promise(function (resolve) {
    doneResolve = resolve
  })
  function settle(state, exitCode, detail) {
    if (settled) return
    settled = true
    status.state = state
    status.exitCode = typeof exitCode === 'number' ? exitCode : null
    status.detail = detail || ''
    status.finishedAt = new Date().toISOString()
    save()
    // Resolve once both log files are flushed and closed, so the process (and
    // the tests) never see a half-written dsh-output.txt.
    let pendingStreams = 2
    function streamClosed() {
      pendingStreams -= 1
      if (pendingStreams === 0 && doneResolve) {
        doneResolve({ state: status.state, exitCode: status.exitCode, detail: status.detail })
      }
    }
    try {
      outStream.once('close', streamClosed)
      outStream.end()
    } catch (error) {
      streamClosed()
    }
    try {
      errStream.once('close', streamClosed)
      errStream.end()
    } catch (error) {
      streamClosed()
    }
  }

  child.once('spawn', function () {
    status.state = 'running'
    status.pid = child.pid
    status.startedAt = new Date().toISOString()
    save()
  })

  child.once('error', function (error) {
    settle('error', null, 'spawn-failed: ' + String((error && error.message) || error))
  })

  if (child.stdout) {
    child.stdout.on('data', function (chunk) {
      try {
        if (outStream) outStream.write(chunk)
      } catch (error) {
        /* ignore */
      }
      try {
        process.stdout.write(chunk)
      } catch (error) {
        /* ignore */
      }
    })
  }
  if (child.stderr) {
    child.stderr.on('data', function (chunk) {
      try {
        if (errStream) errStream.write(chunk)
      } catch (error) {
        /* ignore */
      }
      try {
        process.stderr.write(chunk)
      } catch (error) {
        /* ignore */
      }
    })
  }

  child.once('close', function (code, signal) {
    if (code === 0) {
      settle('done', 0, '')
      return
    }
    const exitCode = typeof code === 'number' ? code : 1
    settle('error', exitCode, signal ? 'signal ' + signal : code === null ? 'no-exit-code' : 'exit-code-' + code)
  })

  try {
    child.stdin.end(request, 'utf8')
  } catch (error) {
    settle('error', null, 'stdin-failed: ' + String((error && error.message) || error))
  }

  return { ok: true, pid: child.pid, done }
}

const isMain = (() => {
  try {
    return Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
  } catch (error) {
    return false
  }
})()

if (isMain) {
  runJob(process.argv[2])
    .then(function (result) {
      if (!result || !result.ok) {
        process.exitCode = 1
        return null
      }
      return result.done.then(function (fin) {
        process.exitCode = fin.state === 'done' ? 0 : fin.exitCode && fin.exitCode > 0 ? fin.exitCode : 1
      })
    })
    .catch(function (error) {
      try {
        process.stderr.write('[snapit-dsh] ' + String((error && error.stack) || error) + '\n')
      } catch (ignored) {
        /* ignore */
      }
      process.exitCode = 1
    })
}
