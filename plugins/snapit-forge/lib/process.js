// Small, dependency-free child-process runner used by the Forge engine.
import { spawn } from 'node:child_process'

export function runProcess(command, args = [], options = {}) {
  const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : 120000
  const maxStdout = options.maxStdout || 64 * 1024 * 1024
  const maxStderr = options.maxStderr || 2 * 1024 * 1024
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(command, args, {
        cwd: options.cwd || undefined,
        env: { ...process.env, ...(options.env || {}) },
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    } catch (error) {
      resolve({ code: -1, stdout: '', stderr: String((error && error.message) || error), timedOut: false, truncated: false })
      return
    }
    let stdout = ''
    let stderr = ''
    let truncated = false
    let timedOut = false
    let settled = false
    let timer = null
    function finish(code) {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve({ code: typeof code === 'number' ? code : -1, stdout, stderr, timedOut, truncated })
    }
    child.stdout.on('data', (chunk) => {
      if (stdout.length < maxStdout) stdout += chunk.toString('utf8')
      else truncated = true
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
      if (stderr.length > maxStderr) stderr = stderr.slice(-maxStderr)
    })
    child.once('error', (error) => {
      if (!stderr) stderr = String((error && error.message) || error)
      finish(-1)
    })
    child.once('close', (code) => finish(code))
    timer = setTimeout(() => {
      timedOut = true
      try { child.kill() } catch (error) { /* gone */ }
      setTimeout(() => finish(-1), 500).unref?.()
    }, timeoutMs)
    timer.unref?.()
    if (!child.stdin) return
    child.stdin.on('error', () => {})
    if (options.stdin === undefined || options.stdin === null) child.stdin.end()
    else child.stdin.end(options.stdin)
  })
}

export function firstLine(text, max = 500) {
  const clean = String(text == null ? '' : text).replace(/\r/g, '').trim()
  if (!clean) return ''
  const line = clean.split('\n').find((part) => part.trim()) || clean
  return line.slice(0, max)
}

export function quoteSh(value) {
  return "'" + String(value).replace(/'/g, "'\\''") + "'"
}
