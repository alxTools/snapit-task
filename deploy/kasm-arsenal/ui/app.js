// SnapIt Arsenal renderer — sandboxed, IPC-only bridge, no remote content.
(function () {
  'use strict';
  var bridge = window.arsenal;
  var state = { startedAt: Date.now(), running: false, terminal: false, busy: false };
  var toastTimer = 0;

  function byId(id) { return document.getElementById(id); }
  function all(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }
  function field(path) {
    var value = bootedManifest;
    path.split('.').forEach(function (part) { value = value && value[part]; });
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  }
  var bootedManifest = {};

  function applyManifest(manifest) {
    bootedManifest = manifest || {};
    document.title = (manifest.workspace || 'SnapIt Arsenal') + ' // ' + (manifest.node || 'KASM');
    all('[data-field]').forEach(function (node) {
      var text = field(node.getAttribute('data-field'));
      if (text) node.textContent = text;
    });
  }

  function pad(value) { return String(value).padStart(2, '0'); }
  function formatUptime(total) {
    total = Math.max(0, Math.floor(Number(total) || 0));
    var hours = Math.floor(total / 3600);
    return pad(hours) + ':' + pad(Math.floor((total % 3600) / 60)) + ':' + pad(total % 60);
  }
  function tickClock() {
    var now = new Date();
    byId('clock').textContent = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
    byId('uptime').textContent = formatUptime((Date.now() - state.startedAt) / 1000);
  }

  function toast(message, bad) {
    var node = byId('toast');
    byId('toast-text').textContent = message;
    node.classList.toggle('toast-bad', Boolean(bad));
    node.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { node.classList.remove('show'); }, 3600);
  }

  function fail(error) {
    var message = error && error.message ? error.message : String(error || 'Operación no disponible');
    toast('No se pudo completar: ' + message, true);
  }

  async function call(method) {
    if (!bridge || typeof bridge[method] !== 'function') {
      throw new Error('El puente del workspace no está conectado.');
    }
    var args = Array.prototype.slice.call(arguments, 1);
    var result = await bridge[method].apply(bridge, args);
    if (result && result.ok === false) throw new Error(result.error || 'La operación fue rechazada.');
    return result;
  }

  function twinCopy(running, pid) {
    byId('twin-state').textContent = running ? 'EN EJECUCIÓN · PID ' + pid : 'LISTO PARA LANZAR';
    document.body.classList.toggle('twin-live', Boolean(running));
    state.running = Boolean(running);
  }

  async function refreshStatus() {
    if (!bridge || typeof bridge.status !== 'function') return;
    try {
      var status = await bridge.status();
      state.startedAt = Number(status.startedAt) || state.startedAt;
      state.terminal = Boolean(status.terminalRunning);
      twinCopy(status.twinRunning, status.twinPid || '');
    } catch (error) { /* A status read must never break the workspace. */ }
  }

  async function launch() {
    if (state.busy) return;
    state.busy = true;
    var buttons = [byId('launch-main'), byId('launch-card')];
    buttons.forEach(function (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
    byId('twin-state').textContent = 'ABRIENDO TWINDESK…';
    try {
      var result = await call('launchTwin');
      toast(result.already ? 'TwinDesk ya estaba en ejecución.' : 'TwinDesk abriendo · PID ' + (result.pid || '—'));
      await refreshStatus();
    } catch (error) {
      byId('twin-state').textContent = 'NO SE PUDO LANZAR';
      fail(error);
    } finally {
      state.busy = false;
      buttons.forEach(function (button) { button.disabled = false; button.removeAttribute('aria-busy'); });
    }
  }

  async function openTerminal() {
    try {
      var result = await call('openTerminal');
      toast(result.already ? 'La terminal del operador ya está abierta.' : 'Terminal del operador abierta.');
      state.terminal = Boolean(result.running);
    } catch (error) { fail(error); }
  }

  async function external(method, message) {
    try { await call(method); toast(message); } catch (error) { fail(error); }
  }

  function wire() {
    byId('launch-main').addEventListener('click', launch);
    byId('launch-card').addEventListener('click', launch);
    byId('terminal-main').addEventListener('click', openTerminal);
    byId('terminal-card').addEventListener('click', openTerminal);
    byId('fork-link').addEventListener('click', function () { external('openFork', 'Abriendo tu fork en el navegador.'); });
    byId('commit-link').addEventListener('click', function () { external('openCommit', 'Abriendo el commit firmado.'); });
    byId('repo-card').addEventListener('click', function () { external('openFolder', 'Abriendo el checkout del fork.'); });
  }

  async function boot() {
    tickClock();
    window.setInterval(tickClock, 1000);
    wire();
    if (!bridge || typeof bridge.boot !== 'function') {
      toast('Modo vista: el puente Electron no está conectado.', true);
      return;
    }
    try {
      var result = await bridge.boot();
      applyManifest(result.manifest);
      state.startedAt = Number(result.startedAt) || Date.now();
      await refreshStatus();
      window.setInterval(refreshStatus, 2000);
    } catch (error) { fail(error); }
  }

  boot();
})();
