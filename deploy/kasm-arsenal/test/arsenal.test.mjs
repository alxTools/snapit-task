// Contract checks for the SnapIt Arsenal Kasm workspace. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const docker = read("Dockerfile");
const pkg = JSON.parse(read("package.json"));

test('manifest points at the signed fork commit and truthful TwinDesk version', () => {
  assert.equal(manifest.repo.fork, 'alxTools/TwinDesk');
  assert.equal(manifest.repo.upstream, 'InukaAsith/TwinDesk');
  assert.equal(manifest.repo.version, '3.4.1');
  assert.equal(manifest.repo.commit, '4798395dd29c244ddacc0d00c7a8ae5a43807d35');
  assert.equal(manifest.repo.commitUrl, 'https://github.com/alxTools/TwinDesk/commit/' + manifest.repo.commit);
  assert.equal(manifest.repo.path, '/opt/snapit/arsenal/forks/TwinDesk');
});

test('Dockerfile builds the exact fork commit, not upstream or a moving branch', () => {
  assert.equal(manifest.repo.commit, docker.match(/ARG TWINDESK_COMMIT=(\w+)/)[1]);
  assert.equal('https://github.com/alxTools/TwinDesk.git', docker.match(/ARG TWINDESK_FORK=(\S+)/)[1]);
  assert.match(docker, /git -C \/opt\/snapit\/arsenal\/forks\/TwinDesk fetch --depth 1 origin "\$TWINDESK_COMMIT"/);
  assert.match(docker, /rev-parse HEAD\)" = "\$TWINDESK_COMMIT"/);
  assert.match(docker, /npm run build:helper/);
  assert.match(docker, /NodeVersion=22\.24\.0/);
  assert.match(docker, /sha256sum -c -/);
  assert.match(docker, /node node_modules\/electron\/install\.js/);
  assert.match(docker, /test -x node_modules\/electron\/dist\/electron/);
  assert.doesNotMatch(docker, /github\.com\/InukaAsith\/TwinDesk/);
});

test('Dockerfile is a user-space Kasm desktop image that compiles native helpers and autostarts the operator shell', () => {
  assert.match(docker, /^FROM kasmweb\/ubuntu-noble-desktop:1\.19\.0$/m);
  assert.match(docker, /^USER 1000\s*$/m);
  assert.match(docker, /install -Dm755 \/opt\/snapit\/arsenal\/scripts\/kasm-custom-startup.sh \$STARTUPDIR\/custom_startup.sh/);
  for (const bin of ['macshare-linuxhelper', 'macshare-linuxhelper-multi', 'twindesk-wifiap', 'twindesk-vcam', 'twindesk-pad']) {
    assert.ok(docker.includes('test -x ../linux-helper/bin/' + bin), 'missing native helper check: ' + bin);
  }
  assert.ok(read('scripts/kasm-custom-startup.sh').includes('/usr/bin/desktop_ready'));
  assert.match(read('scripts/kasm-custom-startup.sh'), /xrandr --output VNC-0 --mode 1680x1050/);
  assert.ok(read('scripts/launch-twindesk.sh').includes('/opt/snapit/arsenal/forks/TwinDesk/linux'));
});

test('operator terminal uses a quote-safe executable wrapper instead of nested --command quoting', () => {
  const main = read('main.cjs');
  const shell = read('scripts/operator-shell.sh');
  assert.match(main, /path\.join\(__dirname, 'scripts', 'operator-shell\.sh'\)/);
  assert.match(main, /'--command=' \+ shellScript/);
  assert.doesNotMatch(main, /--command=bash -c/);
  assert.match(shell, /^#!\/bin\/sh\n/);
  assert.match(shell, /SNAPIT \/\/ OPERADOR TERMINAL/);
  assert.match(shell, /exec \/bin\/bash -i/);
});

test('Electron renderer has a context-isolated, sandboxed bridge with no Node exposure', () => {
  assert.equal(pkg.main, 'main.cjs');
  const main = read('main.cjs');
  assert.match(main, /contextIsolation: true/);
  assert.match(main, /nodeIntegration: false/);
  assert.match(main, /sandbox: true/);
  for (const fn of ['launch-twin', 'open-terminal', 'open-folder', 'open-commit', 'open-fork', 'boot', 'status']) {
    assert.ok(main.includes("ipcMain.handle('arsenal:" + fn + "'"), 'missing IPC channel ' + fn);
  }
  const preload = read('preload.cjs');
  assert.match(preload, /contextBridge\.exposeInMainWorld\('arsenal'/);
  assert.doesNotMatch(preload, /exposeInMainWorld\('require|nodeIntegration|exec|spawn/);
});

test('JavaScript parses and the web surface only references local assets', () => {
  for (const file of ['main.cjs', 'preload.cjs', 'ui/app.js']) new vm.Script(read(file), { filename: file });
  const html = read('ui/index.html');
  assert.ok(html.includes('src="app.js"'));
  assert.ok(html.includes('href="style.css"'));
  assert.ok(fs.statSync(path.join(root, 'ui/style.css')).size > 1000);
  assert.doesNotMatch(html, /<(?:script|link)[^>]+(?:src|href)=["']https?:/i);
  assert.doesNotMatch(read('ui/app.js'), /fetch\(|https?:\/\//);
});

test('deployment tree contains no obvious secrets and previews are not part of the deliverable', () => {
  const files = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else files.push(full);
    }
  };
  walk(root);
  for (const file of files) {
    const text = fs.readFileSync(file).toString();
    assert.doesNotMatch(text, /BEGIN (OPENSSH|RSA|PRIVATE) PRIVATE KEY|ghp_[A-Za-z0-9]{20,}|admin_password\s*=/);
    assert.ok(!file.includes('__preview'), 'temporary preview should be removed: ' + file);
  }
});
