// SnapIt Arsenal workspace shell — runs inside the Kasm container as kasm-user.
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
const startedAt = Date.now();
let win = null;
let twinPid = null;
let terminalPid = null;
const events = [];

function alive(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}
function note(kind, message) {
  events.unshift({ kind, message, at: Date.now() });
  if (events.length > 20) events.pop();
}
function detached(executable, args, options = {}) {
  const child = spawn(executable, args, { detached: true, stdio: 'ignore', ...options });
  child.on('error', (error) => note('error', error.message));
  child.unref();
  return child.pid;
}

function launchTwinDesk() {
  if (alive(twinPid)) return { ok: true, running: true, pid: twinPid, already: true };
  try {
    const script = path.join(__dirname, 'scripts', 'launch-twindesk.sh');
    twinPid = detached('/bin/sh', [script], { cwd: manifest.repo.path });
    note('launch', 'TwinDesk pid ' + twinPid);
    return { ok: true, running: true, pid: twinPid };
  } catch (error) {
    note('error', error.message);
    return { ok: false, error: error.message };
  }
}
function openTerminal() {
  if (alive(terminalPid)) return { ok: true, running: true, pid: terminalPid, already: true };
  try {
    // xfce4-terminal parses --command itself; pass a plain executable path
    // (no nested shell quotes). The wrapper prints the banner and execs bash.
    const shellScript = path.join(__dirname, 'scripts', 'operator-shell.sh');
    terminalPid = detached('xfce4-terminal', [
      '--working-directory=' + manifest.repo.path,
      '--title=SNAPIT // OPERADOR',
      '--geometry=120x30+120+120',
      '--command=' + shellScript
    ]);
    note('terminal', 'Terminal pid ' + terminalPid);
    return { ok: true, running: true, pid: terminalPid };
  } catch (error) { note('error', error.message); return { ok: false, error: error.message }; }
}

function createWindow() {
  win = new BrowserWindow({
    title: 'SnapIt Arsenal // KASM @ VPL2',
    width: 1440, height: 900,
    minWidth: 940, minHeight: 640,
    fullscreen: true, frame: false, backgroundColor: '#060a09',
    show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
}

const only = app.requestSingleInstanceLock();
if (!only) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });
  app.commandLine.appendSwitch('disable-dev-shm-usage');
  app.disableHardwareAcceleration();
  app.whenReady().then(() => {
    ipcMain.handle('arsenal:boot', () => ({ manifest, startedAt, events }));
    ipcMain.handle('arsenal:status', () => ({
      twinRunning: alive(twinPid), twinPid, terminalRunning: alive(terminalPid),
      startedAt, uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), events
    }));
    ipcMain.handle('arsenal:launch-twin', () => launchTwinDesk());
    ipcMain.handle('arsenal:open-terminal', () => openTerminal());
    ipcMain.handle('arsenal:open-folder', async () => {
      const error = await shell.openPath(manifest.repo.path);
      return { ok: !error, error: error || undefined };
    });
    ipcMain.handle('arsenal:open-commit', () => { shell.openExternal(manifest.repo.commitUrl); return { ok: true }; });
    ipcMain.handle('arsenal:open-fork', () => { shell.openExternal(manifest.repo.forkUrl); return { ok: true }; });
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}
