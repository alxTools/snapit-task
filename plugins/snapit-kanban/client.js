/* SnapIt kanban — DSH client plugin.
 * Loaded by the DSH web shell through window.__ModuleLoader__.load. Only
 * require('react') is used; everything else is plain DOM/CSS and the board JSON
 * served by the host half of this bundle. */
window.__ModuleLoader__.load({
  id: 'snapit-kanban',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'snapit-kanban'
    const API_URL = '/snapit-kanban/api/board'
    const REVEAL_URL = '/snapit-kanban/api/reveal'
    const HARNESSES_URL = '/snapit-kanban/api/harnesses'
    const DISPATCH_URL = '/snapit-kanban/api/dispatch'
    const POLL_MS = 5000
    const MAX_PROMPT_CHARS = 20000

    // ------------------------------------------------------------------ i18n
    const ES = {
      'panel.label': 'Tareas SnapIt',
      'kicker': 'SNAPIT · FLOW',
      'title': 'Flujo de tareas',
      'subtitle': 'Lo que SnapIt captura, despacha y ejecuta en este equipo. Se actualiza cada pocos segundos.',
      'sync.live': 'En vivo',
      'sync.updated': 'En vivo · hace {n} s',
      'sync.updatedMin': 'En vivo · hace {n} min',
      'sync.error': 'Sin conexión con el tablero',
      'refresh': 'Actualizar',
      'refresh.aria': 'Actualizar el tablero ahora',
      'compose.cta': 'Nueva tarea',
      'compose.title': 'Ejecutar una petición',
      'compose.subtitle': 'Escribe la petición y elige el harness que la ejecutará. Se creará una nueva tarea en el tablero.',
      'compose.prompt': 'Petición',
      'compose.promptPlaceholder': 'Describe la tarea que debe ejecutar el agente…',
      'compose.harness': 'Harness',
      'compose.harnessAria': 'Harness para ejecutar la petición',
      'compose.harnessHint': 'Elige de la lista o escribe un harness. «dsh» ejecuta con DeepSeek Harness (perfil headless); el resto son perfiles de Hermes de SnapIt.',
      'compose.harnessesError': 'No se pudo cargar la lista de harnesses. Puedes escribir «dsh» manualmente.',
      'compose.cancel': 'Cancelar',
      'compose.run': 'Ejecutar',
      'compose.running': 'Ejecutando…',
      'compose.close': 'Cerrar',
      'compose.required': 'Escribe la petición antes de ejecutar.',
      'compose.count': '{n} / {max}',
      'compose.fromItem': 'Ejecutar esta petición',
      'compose.error': 'No se pudo lanzar la tarea: {detail}',
      'compose.error.empty': 'La petición está vacía.',
      'compose.error.invalid': 'Ese harness no está disponible en SnapIt.',
      'compose.error.tooLong': 'La petición es demasiado larga (máximo {max} caracteres).',
      'compose.error.timeout': 'El lanzamiento tardó demasiado. Revisa el tablero por si la tarea llegó a crearse.',
      'compose.error.network': 'No se pudo conectar con el servicio de SnapIt.',
      'output.title': 'Respuesta de DeepSeek Harness',
      'search.placeholder': 'Buscar por texto o perfil…',
      'search.aria': 'Buscar tareas',
      'search.clear': 'Limpiar búsqueda',
      'summary.empty': 'Sin tareas registradas',
      'summary.one': '1 tarea',
      'summary.total': '{count} tareas',
      'summary.filtered': '{shown} de {total} tareas',
      'col.draft': 'Borradores',
      'col.queued': 'En cola',
      'col.doing': 'En curso',
      'col.done': 'Hechas',
      'col.attention': 'Atención',
      'col.untracked': 'Sin registro',
      'col.draft.hint': 'Prompts guardados en SnapIt que aún no se han despachado.',
      'col.queued.hint': 'Jobs creados cuyo runner todavía no arranca.',
      'col.doing.hint': 'Runner en ejecución según su PID.',
      'col.done.hint': 'La ejecución inicial terminó con código 0; la sesión interactiva puede seguir abierta.',
      'col.attention.hint': 'Errores, runners interrumpidos o colas atascadas.',
      'col.untracked.hint': 'Jobs sin estado registrado: antiguos, solo-web o con un estado desconocido.',
      'col.empty': 'Sin tareas',
      'column.aria': 'Columna {name}: {count} tareas',
      'channel.capture': 'Captura',
      'channel.voice': 'Voz',
      'channel.web': 'Web',
      'channel.draft': 'Borrador',
      'channel.job': 'Job',
      'channel.dsh': 'DSH',
      'state.draft': 'Borrador',
      'state.queued': 'En cola',
      'state.running': 'En ejecución',
      'state.done': 'Terminada',
      'state.error': 'Error',
      'state.interrupted': 'Interrumpida',
      'state.stalled': 'Atascada',
      'state.untracked': 'Sin registro',
      'state.unknown': 'Desconocido',
      'card.running': 'En ejecución',
      'card.exit': 'salida {code}',
      'card.sessionLive': 'sesión abierta',
      'card.open': 'Ver detalle de: {title}',
      'time.justNow': 'ahora',
      'time.seconds': 'hace {n} s',
      'time.minutes': 'hace {n} min',
      'time.hours': 'hace {n} h',
      'time.days': 'hace {n} d',
      'error.load': 'No se pudo leer el tablero.',
      'error.update': 'No se pudo actualizar el tablero.',
      'error.retry': 'Reintentar',
      'error.crashed': 'La vista del tablero falló. Recarga la página de DSH para volver a montarla.',
      'error.detail.timeout': 'El tablero tardó demasiado en responder.',
      'error.detail.network': 'No se pudo conectar con el servicio del tablero.',
      'error.detail.http': 'El servicio del tablero respondió con un error (HTTP {status}).',
      'error.detail.invalid': 'El servicio del tablero devolvió una respuesta no válida.',
      'error.detail.unknown': 'Error inesperado al leer el tablero.',
      'loading': 'Cargando tablero de SnapIt…',
      'empty.title': 'SnapIt todavía no tiene tareas',
      'empty.body': 'Cuando SnapIt cree un job o guarde un borrador, aparecerá aquí.',
      'empty.path': 'Carpeta observada: {path}',
      'empty.search': 'Ninguna tarea coincide con «{query}».',
      'empty.searchClear': 'Limpiar búsqueda',
      'board.aria': 'Tablero kanban de tareas de SnapIt',
      'footer.source': 'Datos locales de SnapIt: {path}',
      'drawer.titleAria': 'Detalle de {title}',
      'drawer.close': 'Cerrar detalle',
      'drawer.prompt': 'Prompt',
      'drawer.meta': 'Detalles',
      'drawer.files': 'Archivos del job',
      'drawer.created': 'Creada',
      'drawer.started': 'Inicio',
      'drawer.finished': 'Fin',
      'drawer.duration': 'Duración',
      'drawer.profile': 'Perfil',
      'drawer.exit': 'Código de salida',
      'drawer.pid': 'PID del runner',
      'drawer.session': 'Sesión de Hermes',
      'drawer.folder': 'Carpeta',
      'drawer.image': 'Imagen',
      'drawer.copy': 'Copiar prompt',
      'drawer.copied': 'Copiado',
      'drawer.copyError': 'No se pudo copiar',
      'drawer.open': 'Abrir carpeta',
      'drawer.opening': 'Abriendo…',
      'drawer.opened': 'Abierta',
      'drawer.revealError': 'No se pudo abrir la carpeta.',
      'note.draft': 'Borrador guardado por SnapIt. Todavía no se ha despachado como job.',
      'note.queued': 'Job creado; el runner de SnapIt está a punto de arrancar.',
      'note.running': 'El runner está en ejecución (PID {pid}). SnapIt escribirá el estado final al terminar.',
      'note.done': 'La ejecución inicial terminó correctamente (código 0).',
      'note.doneSession': 'La ejecución inicial terminó correctamente (código 0) y la sesión interactiva de Hermes sigue abierta (PID {pid}).',
      'note.error': 'La ejecución terminó con código {code}.',
      'note.interrupted': 'El runner ya no está en ejecución y nunca escribió un estado final. No se sabe si la tarea llegó a completarse.',
      'note.stalled': 'El job quedó en cola demasiado tiempo: probablemente el runner nunca llegó a arrancar.',
      'note.untracked': 'Job sin status.json (anterior al seguimiento de estado). SnapIt no registró si terminó.',
      'note.unknown': 'El status.json registra un estado no reconocido («{state}»). Revisa el job manualmente.',
      'note.web': 'Prompt preparado para SnapIt Web; este job no lo ejecuta un runner local.',
      'detail.durationSec': '{n} s',
      'detail.durationMin': '{m} min {s} s',
      'detail.durationHour': '{h} h {m} min',
    }

    const EN = {
      'panel.label': 'SnapIt tasks',
      'kicker': 'SNAPIT · FLOW',
      'title': 'Task flow',
      'subtitle': 'What SnapIt captures, dispatches and runs on this machine. Refreshes every few seconds.',
      'sync.live': 'Live',
      'sync.updated': 'Live · {n} s ago',
      'sync.updatedMin': 'Live · {n} min ago',
      'sync.error': 'Not connected to the board',
      'refresh': 'Refresh',
      'refresh.aria': 'Refresh the board now',
      'compose.cta': 'New task',
      'compose.title': 'Run a request',
      'compose.subtitle': 'Write the request and choose the harness that will run it. A new task will be added to the board.',
      'compose.prompt': 'Request',
      'compose.promptPlaceholder': 'Describe the task the agent should carry out…',
      'compose.harness': 'Harness',
      'compose.harnessAria': 'Harness to run the request',
      'compose.harnessHint': 'Pick from the list or type a harness. “dsh” runs with DeepSeek Harness (headless profile); the rest are SnapIt Hermes profiles.',
      'compose.harnessesError': 'Could not load the harness list. You can still type “dsh” manually.',
      'compose.cancel': 'Cancel',
      'compose.run': 'Run',
      'compose.running': 'Running…',
      'compose.close': 'Close',
      'compose.required': 'Write the request before running.',
      'compose.count': '{n} / {max}',
      'compose.fromItem': 'Run this request',
      'compose.error': 'Could not start the task: {detail}',
      'compose.error.empty': 'The request is empty.',
      'compose.error.invalid': 'That harness is not available in SnapIt.',
      'compose.error.tooLong': 'The request is too long (maximum {max} characters).',
      'compose.error.timeout': 'Starting the task took too long. Check the board in case it was created anyway.',
      'compose.error.network': 'Could not connect to the SnapIt service.',
      'output.title': 'DeepSeek Harness answer',
      'search.placeholder': 'Search by text or profile…',
      'search.aria': 'Search tasks',
      'search.clear': 'Clear search',
      'summary.empty': 'No tasks recorded',
      'summary.one': '1 task',
      'summary.total': '{count} tasks',
      'summary.filtered': '{shown} of {total} tasks',
      'col.draft': 'Drafts',
      'col.queued': 'Queued',
      'col.doing': 'Running',
      'col.done': 'Done',
      'col.attention': 'Needs attention',
      'col.untracked': 'No tracking',
      'col.draft.hint': 'Prompts saved in SnapIt that have not been dispatched yet.',
      'col.queued.hint': 'Jobs created whose runner has not started yet.',
      'col.doing.hint': 'Runner running, according to its recorded PID.',
      'col.done.hint': 'The initial run finished with exit code 0; the interactive session may still be open.',
      'col.attention.hint': 'Errors, interrupted runners or stuck queue entries.',
      'col.untracked.hint': 'Jobs without a recorded state: older, web-only or with an unknown state.',
      'col.empty': 'No tasks',
      'column.aria': 'Column {name}: {count} tasks',
      'channel.capture': 'Capture',
      'channel.voice': 'Voice',
      'channel.web': 'Web',
      'channel.draft': 'Draft',
      'channel.job': 'Job',
      'channel.dsh': 'DSH',
      'state.draft': 'Draft',
      'state.queued': 'Queued',
      'state.running': 'Running',
      'state.done': 'Done',
      'state.error': 'Error',
      'state.interrupted': 'Interrupted',
      'state.stalled': 'Stalled',
      'state.untracked': 'No tracking',
      'state.unknown': 'Unknown',
      'card.running': 'Running',
      'card.exit': 'exit {code}',
      'card.sessionLive': 'session open',
      'card.open': 'Open details for: {title}',
      'time.justNow': 'just now',
      'time.seconds': '{n} s ago',
      'time.minutes': '{n} min ago',
      'time.hours': '{n} h ago',
      'time.days': '{n} d ago',
      'error.load': 'Could not read the board.',
      'error.update': 'Could not refresh the board.',
      'error.retry': 'Retry',
      'error.crashed': 'The board view crashed. Reload the DSH page to mount it again.',
      'error.detail.timeout': 'The board took too long to respond.',
      'error.detail.network': 'Could not connect to the board service.',
      'error.detail.http': 'The board service returned an error (HTTP {status}).',
      'error.detail.invalid': 'The board service returned an invalid response.',
      'error.detail.unknown': 'Unexpected error while reading the board.',
      'loading': 'Loading the SnapIt board…',
      'empty.title': 'SnapIt has no tasks yet',
      'empty.body': 'When SnapIt creates a job or saves a draft, it will show up here.',
      'empty.path': 'Watched folder: {path}',
      'empty.search': 'No task matches “{query}”.',
      'empty.searchClear': 'Clear search',
      'board.aria': 'SnapIt task kanban board',
      'footer.source': 'Local SnapIt data: {path}',
      'drawer.titleAria': 'Details for {title}',
      'drawer.close': 'Close details',
      'drawer.prompt': 'Prompt',
      'drawer.meta': 'Details',
      'drawer.files': 'Job files',
      'drawer.created': 'Created',
      'drawer.started': 'Started',
      'drawer.finished': 'Finished',
      'drawer.duration': 'Duration',
      'drawer.profile': 'Profile',
      'drawer.exit': 'Exit code',
      'drawer.pid': 'Runner PID',
      'drawer.session': 'Hermes session',
      'drawer.folder': 'Folder',
      'drawer.image': 'Image',
      'drawer.copy': 'Copy prompt',
      'drawer.copied': 'Copied',
      'drawer.copyError': 'Copy failed',
      'drawer.open': 'Open folder',
      'drawer.opening': 'Opening…',
      'drawer.opened': 'Opened',
      'drawer.revealError': 'Could not open the folder.',
      'note.draft': 'Draft saved by SnapIt. It has not been dispatched as a job yet.',
      'note.queued': 'Job created; the SnapIt runner is about to start.',
      'note.running': 'The runner is executing (PID {pid}). SnapIt will write the final state when it ends.',
      'note.done': 'The initial run finished successfully (exit code 0).',
      'note.doneSession': 'The initial run finished successfully (exit code 0) and the Hermes interactive session is still open (PID {pid}).',
      'note.error': 'The run finished with exit code {code}.',
      'note.interrupted': 'The runner is no longer running and never wrote a final state. It is unknown whether the task completed.',
      'note.stalled': 'The job stayed queued for too long: its runner probably never started.',
      'note.untracked': 'Job without status.json (from before status tracking). SnapIt did not record whether it finished.',
      'note.unknown': 'status.json records an unrecognized state (“{state}”). Check the job manually.',
      'note.web': 'Prompt prepared for SnapIt Web; no local runner executes this job.',
      'detail.durationSec': '{n} s',
      'detail.durationMin': '{m} min {s} s',
      'detail.durationHour': '{h} h {m} min',
    }

    let boundT = null

    function warn(message, error) {
      try {
        if (error === undefined) console.warn('[snapit-kanban] ' + message)
        else console.warn('[snapit-kanban] ' + message, error)
      } catch (ignored) {
        /* console may be unavailable in odd embeds */
      }
    }

    function tr(key, params) {
      let text = ''
      if (boundT) {
        try {
          const value = boundT(key, params)
          if (typeof value === 'string' && value) text = value
        } catch (error) {
          text = ''
        }
      }
      if (!text || text === key) text = ES[key] !== undefined ? ES[key] : key
      if (params) {
        text = text.replace(/\{(\w+)\}/g, function (match, name) {
          return params[name] === undefined || params[name] === null ? match : String(params[name])
        })
      }
      return text
    }

    function installLocale(ctx) {
      try {
        if (ctx && ctx.locale && typeof ctx.locale.register === 'function') {
          const register = function () {
            const disposers = []
            try {
              disposers.push(ctx.locale.register(NS, 'es', ES))
            } catch (error) {
              warn('locale register es', error)
            }
            try {
              disposers.push(ctx.locale.register(NS, 'en', EN))
            } catch (error) {
              warn('locale register en', error)
            }
            return function () {
              for (const dispose of disposers) {
                if (typeof dispose === 'function') {
                  try {
                    dispose()
                  } catch (error) {
                    warn('locale dispose', error)
                  }
                }
              }
            }
          }
          if (typeof ctx.effect === 'function') ctx.effect(register, 'snapit-kanban: dictionaries')
          else register()
        }
      } catch (error) {
        warn('locale install', error)
      }
      try {
        if (ctx && ctx.locale && typeof ctx.locale.bind === 'function') {
          const bound = ctx.locale.bind(NS)
          boundT = typeof bound === 'function' ? bound : null
        }
      } catch (error) {
        boundT = null
        warn('locale bind', error)
      }
    }

    // --------------------------------------------------------------- constants
    const COLUMNS = [
      { id: 'draft', accent: 'var(--dsw-alias-state-idle-primary)' },
      { id: 'queued', accent: 'var(--dsw-alias-state-warn-primary)' },
      { id: 'doing', accent: 'var(--dsw-alias-brand-primary)' },
      { id: 'done', accent: 'var(--dsw-alias-state-success-primary)' },
      { id: 'attention', accent: 'var(--dsw-alias-state-error-primary)' },
      { id: 'untracked', accent: 'var(--dsw-alias-label-secondary)' },
    ]

    const ACCENTS = {}
    for (const column of COLUMNS) ACCENTS[column.id] = column.accent

    const CHANNEL_COLORS = {
      capture: 'var(--dsw-alias-brand-primary)',
      voice: 'var(--dsw-alias-state-warn-primary)',
      web: 'var(--dsw-alias-state-idle-primary)',
      draft: 'var(--dsw-alias-label-secondary)',
      job: 'var(--dsw-alias-label-secondary)',
      dsh: 'color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-state-success-primary))',
    }

    const STATES = ['draft', 'queued', 'running', 'done', 'error', 'interrupted', 'stalled', 'untracked', 'unknown']
    const CHANNELS = ['capture', 'voice', 'web', 'draft', 'job', 'dsh']
    const DEFAULT_HARNESSES = [{ id: 'dsh', name: 'DeepSeek Harness', profile: 'dsh' }]

    function stateKeyOf(item) {
      return STATES.indexOf(item.state) >= 0 ? item.state : 'unknown'
    }

    function channelKeyOf(item) {
      return CHANNELS.indexOf(item.channel) >= 0 ? item.channel : 'job'
    }

    // ----------------------------------------------------------------- helpers
    function parseTime(value) {
      if (!value) return null
      const time = Date.parse(value)
      return Number.isFinite(time) ? time : null
    }

    function relativeTime(iso, now) {
      const time = parseTime(iso)
      if (time === null) return ''
      const diff = Math.max(0, now - time)
      if (diff < 10000) return tr('time.justNow')
      if (diff < 60000) return tr('time.seconds', { n: Math.floor(diff / 1000) })
      if (diff < 3600000) return tr('time.minutes', { n: Math.floor(diff / 60000) })
      if (diff < 86400000) return tr('time.hours', { n: Math.floor(diff / 3600000) })
      return tr('time.days', { n: Math.floor(diff / 86400000) })
    }

    function formatAbsolute(iso) {
      const time = parseTime(iso)
      if (time === null) return '—'
      try {
        return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time))
      } catch (error) {
        return new Date(time).toLocaleString()
      }
    }

    function formatDuration(milliseconds) {
      const totalSeconds = Math.max(0, Math.round(milliseconds / 1000))
      if (totalSeconds < 60) return tr('detail.durationSec', { n: totalSeconds })
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      if (minutes < 60) return tr('detail.durationMin', { m: minutes, s: seconds })
      const hours = Math.floor(minutes / 60)
      return tr('detail.durationHour', { h: hours, m: minutes % 60 })
    }

    function normalizeText(value) {
      const text = value === null || value === undefined ? '' : String(value)
      try {
        return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      } catch (error) {
        return text.toLowerCase()
      }
    }

    // Accent-insensitive search that also understands the localized labels of
    // columns, channels and states (for example "hechas" or "ejecucion").
    function matchesQuery(item, query) {
      const parts = [
        item.title,
        item.prompt,
        item.profile,
        item.channel,
        item.channel ? tr('channel.' + channelKeyOf(item)) : '',
        item.state,
        item.state ? tr('state.' + stateKeyOf(item)) : '',
        item.column ? tr('col.' + item.column) : '',
        item.statusReason,
        item.sessionId,
        item.filename,
      ]
      if (Array.isArray(item.files)) parts.push(item.files.join(' '))
      return normalizeText(parts.join(' ')).indexOf(query) >= 0
    }

    function sortKey(item) {
      return parseTime(item.finishedAt) || parseTime(item.createdAt) || 0
    }

    function stateNote(item) {
      switch (item.state) {
        case 'draft':
          return tr('note.draft')
        case 'queued':
          return tr('note.queued')
        case 'running':
          return tr('note.running', { pid: item.pid == null ? '—' : item.pid })
        case 'done':
          if (item.pidAlive === true) {
            return tr('note.doneSession', { pid: item.pid == null ? '—' : item.pid })
          }
          return tr('note.done')
        case 'error':
          return tr('note.error', { code: item.exitCode == null ? '?' : item.exitCode })
        case 'interrupted':
          return tr('note.interrupted')
        case 'stalled':
          return tr('note.stalled')
        case 'untracked':
          return item.channel === 'web' ? tr('note.web') : tr('note.untracked')
        default:
          return tr('note.unknown', { state: item.state || '?' })
      }
    }

    // Turns a fetch failure into a small, localizable descriptor. The raw
    // technical message only goes to the console.
    function describeLoadError(error, timedOut) {
      if (timedOut) return { kind: 'timeout' }
      if (error && typeof error.kind === 'string') return { kind: error.kind, status: error.status }
      if (error && error.name === 'SyntaxError') return { kind: 'invalid' }
      if (error && error.name === 'AbortError') return null
      if (error && error.name === 'TypeError') return { kind: 'network' }
      return { kind: 'unknown' }
    }

    // --------------------------------------------------------------------- CSS
    const CSS = `
.sk-root {
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  -webkit-font-smoothing: antialiased;
}
.sk-root *, .sk-root *::before, .sk-root *::after { box-sizing: border-box; }
.sk-page { display: flex; flex-direction: column; gap: 18px; max-width: 1680px; min-height: 100%; margin: 0 auto; padding: 26px 26px 44px; container-type: inline-size; }
.sk-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 18px; }
.sk-head-main { min-width: 0; }
.sk-kicker { display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.16em; line-height: 1.4; color: var(--dsw-alias-brand-primary); }
.sk-kicker-mark { width: 14px; height: 3px; border-radius: 99px; background: var(--dsw-alias-brand-primary); flex: none; }
.sk-title { margin: 9px 0 0; font-size: 28px; line-height: 1.15; font-weight: 650; letter-spacing: -0.02em; color: var(--dsw-alias-label-primary); }
.sk-sub { margin: 8px 0 0; max-width: 620px; font-size: 13px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.sk-head-side { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; padding-top: 4px; }
.sk-sync { display: flex; align-items: center; gap: 7px; font-size: 12px; line-height: 1.4; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.sk-sync-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-success-primary); flex: none; }
.sk-sync.is-error .sk-sync-dot { background: var(--dsw-alias-state-error-primary); }
.sk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; margin: 0; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px; font-weight: 550; line-height: 1; white-space: nowrap; cursor: pointer; transition: background-color .15s ease, border-color .15s ease, opacity .15s ease; }
.sk-btn:hover { background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-border-l2); }
.sk-btn:active { transform: translateY(1px); }
.sk-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.sk-btn:disabled { opacity: .55; cursor: default; }
.sk-btn-sm { height: 28px; padding: 0 9px; border-radius: 7px; font-size: 12px; }
.sk-btn-primary { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-1)); }
.sk-refresh.is-busy .sk-icon-refresh { animation: sk-spin .9s linear infinite; }
.sk-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
.sk-search { display: flex; align-items: center; gap: 8px; flex: 0 1 340px; min-width: 220px; height: 36px; padding: 0 6px 0 11px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); transition: border-color .15s ease; }
.sk-search:focus-within { border-color: var(--dsw-alias-brand-primary); }
.sk-search-icon { flex: none; opacity: .8; }
.sk-search input { flex: 1 1 auto; min-width: 0; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; }
.sk-search input::-webkit-search-cancel-button { display: none; }
.sk-search input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .8; }
.sk-search-clear { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.sk-search-clear:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.sk-search-clear:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sk-summary { font-size: 12px; line-height: 1.4; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.sk-board { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 12px; padding: 2px 0 10px; }
.sk-board:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 4px; border-radius: 6px; }
.sk-col { display: flex; flex-direction: column; min-width: 0; overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); }
.sk-col.is-doing { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 34%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-1)); }
.sk-col.is-attention { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 4%, var(--dsw-alias-bg-layer-1)); }
.sk-col-rule { height: 3px; background: var(--sk-accent); opacity: .85; }
.sk-col-head { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 11px 12px 8px; }
.sk-col-hint { margin: -2px 12px 9px; font-size: 10.5px; line-height: 1.45; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.sk-col-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--sk-accent); }
.sk-col.is-doing .sk-col-dot, .sk-run-dot { animation: sk-pulse 1.6s ease-in-out infinite; }
.sk-col-name { margin: 0; font-size: 12.5px; font-weight: 650; letter-spacing: .01em; line-height: 1.4; color: var(--dsw-alias-label-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sk-count { display: inline-flex; align-items: center; justify-content: center; flex: none; min-width: 22px; height: 20px; margin-left: auto; padding: 0 6px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 650; line-height: 1; font-variant-numeric: tabular-nums; }
.sk-col-body { display: flex; flex-direction: column; gap: 8px; padding: 2px 10px 12px; }
.sk-col-empty { padding: 16px 8px; border: 1px dashed var(--dsw-alias-border-l1); border-radius: 10px; text-align: center; font-size: 11.5px; line-height: 1.4; color: var(--dsw-alias-label-secondary); opacity: .75; }
.sk-card { position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 8px; width: 100%; margin: 0; padding: 11px 11px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 11px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; appearance: none; -webkit-appearance: none; transition: border-color .15s ease, box-shadow .15s ease, transform .15s ease; }
.sk-card:hover { border-color: color-mix(in srgb, var(--sk-accent) 55%, var(--dsw-alias-border-l1)); box-shadow: 0 8px 20px -14px color-mix(in srgb, var(--sk-accent) 75%, transparent); }
.sk-card:active { transform: translateY(1px); }
.sk-card:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sk-card-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
.sk-channel { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; font-weight: 700; letter-spacing: .1em; line-height: 1.4; text-transform: uppercase; white-space: nowrap; }
.sk-channel-dot { flex: none; width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.sk-card-time { flex: none; font-size: 10.5px; line-height: 1.4; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.sk-card-title { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; font-size: 12.8px; font-weight: 500; line-height: 1.48; color: var(--dsw-alias-label-primary); }
.sk-card-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-width: 0; }
.sk-tag { display: inline-flex; align-items: center; max-width: 100%; padding: 2px 6px; border-radius: 5px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 10.5px; font-weight: 500; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sk-tag-profile { max-width: 140px; }
.sk-run { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; font-weight: 600; line-height: 1.4; color: var(--dsw-alias-brand-primary); white-space: nowrap; }
.sk-run-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-brand-primary); }
.sk-exit { display: inline-flex; align-items: center; padding: 2px 6px; border-radius: 5px; font-size: 10.5px; font-weight: 600; line-height: 1.4; white-space: nowrap; }
.sk-exit.is-ok { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); }
.sk-exit.is-error { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.sk-loading { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 64px 16px; font-size: 13px; color: var(--dsw-alias-label-secondary); }
.sk-spinner { width: 14px; height: 14px; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; animation: sk-spin .8s linear infinite; flex: none; }
.sk-empty { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 30px 28px; border: 1px dashed var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-bg-layer-1); }
.sk-empty h2 { margin: 0; font-size: 17px; font-weight: 650; line-height: 1.3; color: var(--dsw-alias-label-primary); }
.sk-empty p { margin: 0; max-width: 560px; font-size: 13px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.sk-empty-code { margin-top: 2px; padding: 4px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 11.5px; line-height: 1.5; overflow-wrap: anywhere; }
.sk-error { display: flex; align-items: flex-start; gap: 10px; padding: 11px 13px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 38%, var(--dsw-alias-border-l1)); border-radius: 11px; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); font-size: 12.5px; line-height: 1.5; }
.sk-error-text { flex: 1 1 auto; min-width: 0; }
.sk-error-title { display: block; font-weight: 600; color: var(--dsw-alias-label-primary); }
.sk-error-detail { display: block; margin-top: 2px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.sk-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding-top: 2px; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary); opacity: .85; }
.sk-foot code { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 11px; overflow-wrap: anywhere; }
.sk-fatal { display: flex; flex-direction: column; gap: 6px; padding: 28px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); }
.sk-overlay { position: fixed; inset: 0; z-index: 1200; display: flex; justify-content: flex-end; background: rgba(0, 0, 0, .42); animation: sk-fade .15s ease-out; }
.sk-drawer { display: flex; flex-direction: column; width: min(580px, 100vw); height: 100%; border-left: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: -24px 0 60px -30px rgba(0, 0, 0, .55); animation: sk-slide .2s ease-out; }
.sk-drawer-head { display: flex; align-items: center; flex: none; gap: 10px; padding: 13px 18px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.sk-state-pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-size: 11px; font-weight: 600; line-height: 1.4; white-space: nowrap; }
.sk-icon-btn { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 30px; height: 30px; margin: 0 0 0 auto; padding: 0; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; cursor: pointer; }
.sk-icon-btn:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.sk-icon-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.sk-drawer-body { display: flex; flex-direction: column; flex: 1 1 auto; gap: 16px; min-height: 0; overflow-y: auto; padding: 18px 20px 24px; }
.sk-drawer-title { margin: 0; font-size: 20px; font-weight: 650; letter-spacing: -.01em; line-height: 1.35; overflow-wrap: anywhere; color: var(--dsw-alias-label-primary); }
.sk-note { padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l1); border-left: 3px solid var(--sk-accent, var(--dsw-alias-border-l2)); border-radius: 9px; background: var(--dsw-alias-bg-layer-2); font-size: 12.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.sk-block { display: flex; flex-direction: column; gap: 7px; }
.sk-section-label { font-size: 10.5px; font-weight: 700; letter-spacing: .1em; line-height: 1.4; text-transform: uppercase; color: var(--dsw-alias-label-secondary); }
.sk-prompt { max-height: 300px; overflow-y: auto; padding: 12px 13px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.sk-meta { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); }
.sk-meta-row { display: flex; gap: 12px; padding: 8px 12px; border-bottom: 1px solid var(--dsw-alias-border-l1); font-size: 12px; line-height: 1.5; }
.sk-meta-row:last-child { border-bottom: 0; }
.sk-meta-label { flex: 0 0 112px; color: var(--dsw-alias-label-secondary); }
.sk-meta-value { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; color: var(--dsw-alias-label-primary); }
.sk-mono { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 11.5px; line-height: 1.55; }
.sk-files { display: flex; flex-wrap: wrap; gap: 5px; }
.sk-file { display: inline-flex; align-items: center; padding: 2px 7px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-secondary); font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.sk-drawer-foot { display: flex; align-items: center; flex-wrap: wrap; flex: none; gap: 8px; padding: 12px 18px; border-top: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.sk-foot-error { font-size: 12px; color: var(--dsw-alias-state-error-primary); }
.sk-modal-overlay { justify-content: center; align-items: center; padding: 20px 16px; overflow-y: auto; z-index: 1300; }
.sk-modal { display: flex; flex-direction: column; width: min(660px, 100%); max-height: min(88vh, 780px); overflow: hidden; border: 1px solid var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: 0 30px 80px -30px rgba(0, 0, 0, .60); animation: sk-pop .16s ease-out; }
.sk-modal-head { display: flex; align-items: flex-start; gap: 12px; padding: 20px 20px 0; }
.sk-modal-heading { flex: 1 1 auto; min-width: 0; }
.sk-modal-title { margin: 0; font-size: 19px; line-height: 1.3; font-weight: 680; letter-spacing: -.01em; color: var(--dsw-alias-label-primary); }
.sk-modal-sub { margin: 6px 0 0; font-size: 12.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.sk-modal-body { display: flex; flex-direction: column; gap: 14px; flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 16px 20px 14px; }
.sk-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.sk-field-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.sk-counter { font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.sk-counter.is-over { color: var(--dsw-alias-state-error-primary); font-weight: 600; }
.sk-textarea, .sk-input { width: 100%; box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13.5px; line-height: 1.6; outline: none; transition: border-color .12s ease, box-shadow .12s ease; }
.sk-textarea { min-height: 170px; resize: vertical; padding: 11px 13px; }
.sk-input { height: 38px; padding: 0 12px; }
.sk-textarea::placeholder, .sk-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .7; }
.sk-textarea:focus, .sk-input:focus { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
.sk-textarea:disabled, .sk-input:disabled { opacity: .6; cursor: not-allowed; }
.sk-hint { margin: 0; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.sk-hint-warn { color: var(--dsw-alias-state-warn-primary); }
.sk-modal-error { font-size: 12.5px; line-height: 1.5; }
.sk-modal-foot { display: flex; flex: none; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 13px 20px 18px; border-top: 1px solid var(--dsw-alias-border-l1); }
@keyframes sk-spin { to { transform: rotate(360deg); } }
@keyframes sk-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes sk-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sk-slide { from { transform: translateX(24px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
@keyframes sk-pop { from { opacity: 0; transform: translateY(10px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
@container (min-width: 560px) {
  .sk-board { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (min-width: 860px) {
  .sk-board { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (min-width: 1280px) {
  .sk-board { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .sk-page { padding: 18px 14px 34px; }
  .sk-title { font-size: 24px; }
}
@media (prefers-reduced-motion: reduce) {
  .sk-root *, .sk-root *::before, .sk-root *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .001ms !important; }
}
`

    // ------------------------------------------------------------------- icons
    function iconSvg(size, children, extraClass) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
          className: extraClass || undefined,
        },
        children,
      )
    }

    function RefreshIcon(props) {
      const size = (props && props.size) || 14
      return iconSvg(
        size,
        [
          h('path', { key: 'a', d: 'M20 11a8 8 0 0 0-14.6-4.6L4 8' }),
          h('path', { key: 'b', d: 'M4 4v4h4' }),
          h('path', { key: 'c', d: 'M4 13a8 8 0 0 0 14.6 4.6L20 16' }),
          h('path', { key: 'd', d: 'M20 20v-4h-4' }),
        ],
        'sk-icon-refresh',
      )
    }

    function SearchIcon(props) {
      const size = (props && props.size) || 14
      return iconSvg(
        size,
        [
          h('circle', { key: 'a', cx: 11, cy: 11, r: 6.5 }),
          h('path', { key: 'b', d: 'm20 20-3.6-3.6' }),
        ],
        'sk-search-icon',
      )
    }

    function CloseIcon(props) {
      const size = (props && props.size) || 16
      return iconSvg(size, [
        h('path', { key: 'a', d: 'M6 6l12 12' }),
        h('path', { key: 'b', d: 'M18 6 6 18' }),
      ])
    }

    function CopyIcon(props) {
      const size = (props && props.size) || 14
      return iconSvg(size, [
        h('rect', { key: 'a', x: 9, y: 9, width: 11, height: 11, rx: 2 }),
        h('path', { key: 'b', d: 'M5 15V6a2 2 0 0 1 2-2h9' }),
      ])
    }

    function FolderIcon(props) {
      const size = (props && props.size) || 14
      return iconSvg(size, [
        h('path', { key: 'a', d: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l2 2.4h7.8A2.5 2.5 0 0 1 21 9.9v7.6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z' }),
      ])
    }

    function PlayIcon(props) {
      const size = (props && props.size) || 14
      return iconSvg(size, [h('path', { key: 'a', d: 'M8 5.2 19 12 8 18.8z' })])
    }

    // --------------------------------------------------------------- components
    function Card(props) {
      const item = props.item
      const now = props.now
      const onOpen = props.onOpen
      const accent = ACCENTS[item.column] || 'var(--dsw-alias-border-l2)'
      const channel = channelKeyOf(item)
      const channelColor = CHANNEL_COLORS[channel] || 'var(--dsw-alias-label-secondary)'

      const bits = []
      if (item.state === 'running') {
        bits.push(
          h(
            'span',
            { key: 'run', className: 'sk-run' },
            h('span', { className: 'sk-run-dot', 'aria-hidden': 'true' }),
            tr('card.running'),
          ),
        )
      }
      if (item.exitCode !== null && item.exitCode !== undefined) {
        const ok = item.exitCode === 0
        bits.push(
          h(
            'span',
            { key: 'exit', className: 'sk-exit ' + (ok ? 'is-ok' : 'is-error') },
            tr('card.exit', { code: item.exitCode }),
          ),
        )
      }
      if (item.state === 'error' || item.state === 'interrupted' || item.state === 'stalled') {
        bits.push(h('span', { key: 'state', className: 'sk-tag' }, tr('state.' + stateKeyOf(item))))
      }
      if (item.state === 'done' && item.pidAlive === true) {
        bits.push(h('span', { key: 'session', className: 'sk-tag' }, tr('card.sessionLive')))
      }
      if (item.profile) {
        bits.push(
          h('span', { key: 'profile', className: 'sk-tag sk-tag-profile', title: item.profile }, '@' + item.profile),
        )
      }

      return h(
        'button',
        {
          type: 'button',
          className: 'sk-card',
          style: { '--sk-accent': accent },
          onClick: function () {
            onOpen(item.id)
          },
          'aria-label': tr('card.open', { title: item.title }),
        },
        h(
          'span',
          { className: 'sk-card-top' },
          h(
            'span',
            { className: 'sk-channel', style: { color: channelColor } },
            h('span', { className: 'sk-channel-dot', 'aria-hidden': 'true' }),
            tr('channel.' + channel),
          ),
          h('span', { className: 'sk-card-time' }, relativeTime(item.createdAt, now)),
        ),
        h('span', { className: 'sk-card-title' }, item.title),
        bits.length ? h('span', { className: 'sk-card-meta' }, bits) : null,
      )
    }

    function Column(props) {
      const meta = props.meta
      const items = props.items || []
      const accent = ACCENTS[meta.id]
      const classes = 'sk-col' + (meta.id === 'doing' ? ' is-doing' : meta.id === 'attention' ? ' is-attention' : '')
      return h(
        'section',
        {
          className: classes,
          style: { '--sk-accent': accent },
          'aria-label': tr('column.aria', { name: tr('col.' + meta.id), count: items.length }),
        },
        h('div', { className: 'sk-col-rule', 'aria-hidden': 'true' }),
        h(
          'div',
          { className: 'sk-col-head' },
          h('span', { className: 'sk-col-dot', 'aria-hidden': 'true' }),
          h('h2', { className: 'sk-col-name', title: tr('col.' + meta.id + '.hint') }, tr('col.' + meta.id)),
          h('span', { className: 'sk-count' }, items.length),
        ),
        h('p', { className: 'sk-col-hint' }, tr('col.' + meta.id + '.hint')),
        h(
          'div',
          { className: 'sk-col-body' },
          items.length === 0 ? h('div', { className: 'sk-col-empty' }, tr('col.empty')) : null,
          items.map(function (item) {
            return h(Card, { key: item.id, item: item, now: props.now, onOpen: props.onOpen })
          }),
        ),
      )
    }

    function Header(props) {
      const loadError = props.loadError
      const since = props.lastSyncAt ? Math.max(0, Math.floor((props.now - props.lastSyncAt) / 1000)) : null
      let syncText = tr('sync.live')
      if (loadError) syncText = tr('sync.error')
      else if (since !== null && since >= 2) {
        syncText = since < 60 ? tr('sync.updated', { n: since }) : tr('sync.updatedMin', { n: Math.floor(since / 60) })
      }
      return h(
        'header',
        { className: 'sk-head' },
        h(
          'div',
          { className: 'sk-head-main' },
          h('div', { className: 'sk-kicker' }, h('span', { className: 'sk-kicker-mark', 'aria-hidden': 'true' }), tr('kicker')),
          h('h1', { className: 'sk-title' }, tr('title')),
          h('p', { className: 'sk-sub' }, tr('subtitle')),
        ),
        h(
          'div',
          { className: 'sk-head-side' },
          h(
            'button',
            {
              type: 'button',
              className: 'sk-btn sk-btn-primary',
              onClick: props.onCompose,
              title: tr('compose.cta'),
            },
            h(PlayIcon, { size: 12 }),
            h('span', null, tr('compose.cta')),
          ),
          h(
            'div',
            { className: 'sk-sync' + (loadError ? ' is-error' : '') },
            h('span', { className: 'sk-sync-dot', 'aria-hidden': 'true' }),
            h('span', null, syncText),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'sk-btn sk-refresh' + (props.refreshing ? ' is-busy' : ''),
              onClick: props.onRefresh,
              disabled: props.refreshing,
              title: tr('refresh.aria'),
              'aria-label': tr('refresh.aria'),
            },
            h(RefreshIcon, { size: 14 }),
            h('span', null, tr('refresh')),
          ),
        ),
      )
    }

    function ErrorBanner(props) {
      const hasData = props.hasData
      const detail = props.detail
      let detailText = ''
      if (detail) {
        const kind = typeof detail.kind === 'string' ? detail.kind : 'unknown'
        detailText = tr('error.detail.' + kind, { status: detail.status })
        if (detailText === 'error.detail.' + kind) detailText = tr('error.detail.unknown')
      }
      return h(
        'div',
        { className: 'sk-error', role: 'alert' },
        h(
          'div',
          { className: 'sk-error-text' },
          h('span', { className: 'sk-error-title' }, tr(hasData ? 'error.update' : 'error.load')),
          detailText ? h('span', { className: 'sk-error-detail' }, detailText) : null,
        ),
        h(
          'button',
          { type: 'button', className: 'sk-btn sk-btn-sm', onClick: props.onRetry, disabled: props.refreshing },
          tr('error.retry'),
        ),
      )
    }

    function EmptyBoard(props) {
      return h(
        'div',
        { className: 'sk-empty' },
        h('h2', null, tr('empty.title')),
        h('p', null, tr('empty.body')),
        props.home ? h('span', { className: 'sk-empty-code' }, tr('empty.path', { path: props.home })) : null,
      )
    }

    function DetailDrawer(props) {
      const item = props.item
      const onClose = props.onClose
      const onRun = props.onRun
      const [copied, setCopied] = useState(null)
      const [opening, setOpening] = useState(false)
      const [opened, setOpened] = useState(null)
      const [revealFailed, setRevealFailed] = useState(false)
      const closeRef = useRef(null)
      const drawerRef = useRef(null)
      const copyTimer = useRef(null)
      const openTimer = useRef(null)
      const revealController = useRef(null)
      const aliveRef = useRef(true)

      const accent = ACCENTS[item.column] || 'var(--dsw-alias-border-l2)'
      const channel = channelKeyOf(item)
      const stateKey = stateKeyOf(item)

      useEffect(() => {
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            try {
              event.stopPropagation()
            } catch (error) {
              /* ignore */
            }
            onClose()
            return
          }
          if (event.key !== 'Tab') return
          // Keep Tab inside the modal drawer.
          const root = drawerRef.current
          if (!root) return
          const nodes = root.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          )
          const focusable = []
          for (let i = 0; i < nodes.length; i += 1) {
            const node = nodes[i]
            if (node.getClientRects && node.getClientRects().length > 0) focusable.push(node)
          }
          if (!focusable.length) {
            event.preventDefault()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          const active = document.activeElement
          if (event.shiftKey) {
            if (active === first || !root.contains(active)) {
              event.preventDefault()
              last.focus()
            }
          } else if (active === last || !root.contains(active)) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return function () {
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [onClose])

      useEffect(() => {
        aliveRef.current = true
        const previous = typeof document !== 'undefined' ? document.activeElement : null
        if (closeRef.current && typeof closeRef.current.focus === 'function') {
          try {
            closeRef.current.focus()
          } catch (error) {
            /* ignore */
          }
        }
        return function () {
          aliveRef.current = false
          if (copyTimer.current) clearTimeout(copyTimer.current)
          if (openTimer.current) clearTimeout(openTimer.current)
          if (revealController.current) {
            try {
              revealController.current.abort()
            } catch (error) {
              /* ignore */
            }
            revealController.current = null
          }
          try {
            if (previous && previous.isConnected && typeof previous.focus === 'function') previous.focus()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])

      function flashCopy(value) {
        setCopied(value)
        if (copyTimer.current) clearTimeout(copyTimer.current)
        copyTimer.current = setTimeout(function () {
          if (aliveRef.current) setCopied(null)
        }, 1800)
      }

      function handleCopy() {
        const text = item.prompt || ''
        if (!text) return
        let finished = false
        function finish(ok) {
          if (finished || !aliveRef.current) return
          finished = true
          flashCopy(ok ? 'ok' : 'error')
        }
        try {
          if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(
              function () {
                finish(true)
              },
              function () {
                finish(fallbackCopy(text))
              },
            )
            return
          }
        } catch (error) {
          /* fall through to the textarea fallback */
        }
        finish(fallbackCopy(text))
      }

      function fallbackCopy(text) {
        try {
          const area = document.createElement('textarea')
          area.value = text
          area.setAttribute('readonly', 'readonly')
          area.style.position = 'fixed'
          area.style.top = '-1000px'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          const ok = document.execCommand('copy')
          document.body.removeChild(area)
          return Boolean(ok)
        } catch (error) {
          return false
        }
      }

      function handleReveal() {
        if (opening) return
        setOpening(true)
        setOpened(null)
        setRevealFailed(false)
        const controller = new AbortController()
        revealController.current = controller
        let timer = null
        let settled = false
        function finish() {
          if (settled) return
          settled = true
          if (timer) clearTimeout(timer)
          if (revealController.current === controller) revealController.current = null
          if (aliveRef.current) setOpening(false)
        }
        try {
          timer = setTimeout(function () {
            try {
              controller.abort()
            } catch (error) {
              /* ignore */
            }
          }, 15000)
          fetch(REVEAL_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: item.id }),
            signal: controller.signal,
          })
            .then(function (response) {
              return response
                .json()
                .catch(function () {
                  return null
                })
                .then(function (payload) {
                  if (!response.ok || !payload || !payload.ok) {
                    throw new Error((payload && payload.error) || 'HTTP ' + response.status)
                  }
                  return payload
                })
            })
            .then(function () {
              if (!aliveRef.current) return
              setOpened('ok')
              if (openTimer.current) clearTimeout(openTimer.current)
              openTimer.current = setTimeout(function () {
                if (aliveRef.current) setOpened(null)
              }, 2000)
            })
            .catch(function () {
              if (aliveRef.current) setRevealFailed(true)
            })
            .then(finish, finish)
        } catch (error) {
          if (aliveRef.current) setRevealFailed(true)
          finish()
        }
      }

      const rows = []
      rows.push({ key: 'created', label: tr('drawer.created'), value: formatAbsolute(item.createdAt) })
      if (item.startedAt) rows.push({ key: 'started', label: tr('drawer.started'), value: formatAbsolute(item.startedAt) })
      if (item.finishedAt) rows.push({ key: 'finished', label: tr('drawer.finished'), value: formatAbsolute(item.finishedAt) })
      if (item.startedAt && item.finishedAt) {
        const start = parseTime(item.startedAt)
        const end = parseTime(item.finishedAt)
        if (start !== null && end !== null && end >= start) {
          rows.push({ key: 'duration', label: tr('drawer.duration'), value: formatDuration(end - start) })
        }
      }
      if (item.profile) rows.push({ key: 'profile', label: tr('drawer.profile'), value: item.profile })
      if (item.exitCode !== null && item.exitCode !== undefined) {
        rows.push({ key: 'exit', label: tr('drawer.exit'), value: String(item.exitCode), mono: true })
      }
      if (item.pid !== null && item.pid !== undefined) {
        rows.push({ key: 'pid', label: tr('drawer.pid'), value: String(item.pid), mono: true })
      }
      if (item.sessionId) rows.push({ key: 'session', label: tr('drawer.session'), value: item.sessionId, mono: true })
      if (item.image) rows.push({ key: 'image', label: tr('drawer.image'), value: item.image, mono: true })
      rows.push({ key: 'folder', label: tr('drawer.folder'), value: item.dir || '—', mono: true })

      const files = Array.isArray(item.files) ? item.files : []

      return h(
        'div',
        {
          className: 'sk-overlay',
          onMouseDown: function (event) {
            if (event.target === event.currentTarget) onClose()
          },
        },
        h(
          'aside',
          {
            ref: drawerRef,
            className: 'sk-drawer',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': tr('drawer.titleAria', { title: item.title }),
          },
          h(
            'div',
            { className: 'sk-drawer-head' },
            h(
              'span',
              { className: 'sk-channel', style: { color: CHANNEL_COLORS[channel] || 'var(--dsw-alias-label-secondary)' } },
              h('span', { className: 'sk-channel-dot', 'aria-hidden': 'true' }),
              tr('channel.' + channel),
            ),
            h(
              'span',
              { className: 'sk-state-pill', style: { '--sk-accent': accent } },
              h('span', { className: 'sk-col-dot', 'aria-hidden': 'true' }),
              tr('state.' + stateKey),
            ),
            h(
              'button',
              {
                type: 'button',
                ref: closeRef,
                className: 'sk-icon-btn',
                onClick: onClose,
                'aria-label': tr('drawer.close'),
                title: tr('drawer.close'),
              },
              h(CloseIcon, { size: 16 }),
            ),
          ),
          h(
            'div',
            { className: 'sk-drawer-body' },
            h('h2', { className: 'sk-drawer-title' }, item.title),
            h('div', { className: 'sk-note', style: { '--sk-accent': accent } }, stateNote(item)),
            item.prompt
              ? h(
                  'section',
                  { className: 'sk-block' },
                  h('div', { className: 'sk-section-label' }, tr('drawer.prompt')),
                  h('div', { className: 'sk-prompt' }, item.prompt),
                )
              : null,
            item.output
              ? h(
                  'section',
                  { className: 'sk-block' },
                  h('div', { className: 'sk-section-label' }, tr('output.title')),
                  h('div', { className: 'sk-prompt' }, item.output),
                )
              : null,
            h(
              'section',
              { className: 'sk-block' },
              h('div', { className: 'sk-section-label' }, tr('drawer.meta')),
              h(
                'div',
                { className: 'sk-meta' },
                rows.map(function (row) {
                  return h(
                    'div',
                    { key: row.key, className: 'sk-meta-row' },
                    h('span', { className: 'sk-meta-label' }, row.label),
                    h('span', { className: 'sk-meta-value' + (row.mono ? ' sk-mono' : '') }, row.value),
                  )
                }),
              ),
            ),
            files.length
              ? h(
                  'section',
                  { className: 'sk-block' },
                  h('div', { className: 'sk-section-label' }, tr('drawer.files')),
                  h(
                    'div',
                    { className: 'sk-files' },
                    files.map(function (file) {
                      return h('span', { key: file, className: 'sk-file' }, file)
                    }),
                  ),
                )
              : null,
          ),
          h(
            'div',
            { className: 'sk-drawer-foot' },
            item.prompt
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'sk-btn sk-btn-primary',
                    onClick: function () {
                      onRun(item)
                    },
                    title: tr('compose.fromItem'),
                  },
                  h(PlayIcon, { size: 12 }),
                  h('span', null, tr('compose.fromItem')),
                )
              : null,
            h(
              'button',
              {
                type: 'button',
                className: 'sk-btn',
                onClick: handleCopy,
                disabled: !item.prompt,
              },
              h(CopyIcon, { size: 14 }),
              h(
                'span',
                { 'aria-live': 'polite', 'aria-atomic': 'true' },
                copied === 'ok' ? tr('drawer.copied') : copied === 'error' ? tr('drawer.copyError') : tr('drawer.copy'),
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'sk-btn',
                onClick: handleReveal,
                disabled: opening,
              },
              h(FolderIcon, { size: 14 }),
              h(
                'span',
                null,
                opening ? tr('drawer.opening') : opened === 'ok' ? tr('drawer.opened') : tr('drawer.open'),
              ),
            ),
            revealFailed ? h('span', { className: 'sk-foot-error', role: 'alert' }, tr('drawer.revealError')) : null,
          ),
        ),
      )
    }

    // --------------------------------------------------------------- composer
    function Composer(props) {
      const onClose = props.onClose
      const onDone = props.onDone
      const harnesses = Array.isArray(props.harnesses) ? props.harnesses : []
      const [prompt, setPrompt] = useState(typeof props.initialPrompt === 'string' ? props.initialPrompt : '')
      const [harness, setHarness] = useState(
        typeof props.initialHarness === 'string' && props.initialHarness ? props.initialHarness : 'dsh',
      )
      const [busy, setBusy] = useState(false)
      const [errorText, setErrorText] = useState('')
      const modalRef = useRef(null)
      const areaRef = useRef(null)
      const aliveRef = useRef(true)
      const abortRef = useRef(null)
      const timerRef = useRef(null)

      useEffect(function () {
        aliveRef.current = true
        const previous = document.activeElement
        if (areaRef.current) {
          try {
            areaRef.current.focus()
          } catch (error) {
            /* ignore */
          }
        }
        return function () {
          aliveRef.current = false
          if (timerRef.current) clearTimeout(timerRef.current)
          if (abortRef.current) {
            try {
              abortRef.current.abort()
            } catch (error) {
              /* ignore */
            }
          }
          if (previous && typeof previous.focus === 'function' && document.body && document.body.contains(previous)) {
            try {
              previous.focus()
            } catch (error) {
              /* ignore */
            }
          }
        }
      }, [])

      useEffect(
        function () {
          function onKeyDown(event) {
            if (event.key === 'Escape') {
              if (busy) return
              event.preventDefault()
              event.stopPropagation()
              onClose()
              return
            }
            if (event.key !== 'Tab') return
            const root = modalRef.current
            if (!root) return
            const focusable = root.querySelectorAll(
              'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
            )
            if (!focusable.length) return
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            const active = document.activeElement
            if (event.shiftKey) {
              if (active === first || !root.contains(active)) {
                event.preventDefault()
                last.focus()
              }
            } else if (active === last) {
              event.preventDefault()
              first.focus()
            }
          }
          document.addEventListener('keydown', onKeyDown, true)
          return function () {
            document.removeEventListener('keydown', onKeyDown, true)
          }
        },
        [busy, onClose],
      )

      function fail(code, fallbackDetail) {
        let text = ''
        if (code === 'empty-request') text = tr('compose.error.empty')
        else if (code === 'invalid-harness') text = tr('compose.error.invalid')
        else if (code === 'request-too-long') text = tr('compose.error.tooLong', { max: MAX_PROMPT_CHARS })
        else if (code === 'timeout') text = tr('compose.error.timeout')
        else if (code === 'network') text = tr('compose.error.network')
        else text = tr('compose.error', { detail: fallbackDetail || code || 'error' })
        if (aliveRef.current) setErrorText(text)
      }

      function stopWaiting() {
        if (timerRef.current) {
          clearTimeout(timerRef.current)
          timerRef.current = null
        }
        abortRef.current = null
        if (aliveRef.current) setBusy(false)
      }

      function handleSubmit(event) {
        if (event) event.preventDefault()
        if (busy) return
        const text = prompt.trim()
        if (!text) {
          setErrorText(tr('compose.required'))
          if (areaRef.current) areaRef.current.focus()
          return
        }
        if (text.length > MAX_PROMPT_CHARS) {
          setErrorText(tr('compose.error.tooLong', { max: MAX_PROMPT_CHARS }))
          return
        }
        const controller = new AbortController()
        abortRef.current = controller
        let timedOut = false
        timerRef.current = setTimeout(function () {
          timedOut = true
          try {
            controller.abort()
          } catch (error) {
            /* ignore */
          }
        }, 60000)
        setBusy(true)
        setErrorText('')
        fetch(DISPATCH_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ prompt: text, harness: harness.trim() || 'dsh' }),
          signal: controller.signal,
        })
          .then(function (response) {
            return response
              .json()
              .catch(function () {
                return null
              })
              .then(function (payload) {
                return { response: response, payload: payload }
              })
          })
          .then(function (result) {
            if (!aliveRef.current) return
            const payload = result.payload
            if (result.response.ok && payload && payload.ok) {
              stopWaiting()
              onDone(payload)
              return
            }
            fail(payload && payload.error, payload && payload.detail ? payload.detail : 'HTTP ' + result.response.status)
            stopWaiting()
          })
          .catch(function (error) {
            if (!aliveRef.current) return
            if (timedOut) fail('timeout')
            else fail('network', String((error && error.message) || error))
            stopWaiting()
          })
      }

      return h(
        'div',
        {
          className: 'sk-overlay sk-modal-overlay',
          onMouseDown: function (event) {
            if (event.target === event.currentTarget && !busy) onClose()
          },
        },
        h(
          'form',
          {
            ref: modalRef,
            className: 'sk-modal',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': tr('compose.title'),
            onSubmit: handleSubmit,
          },
          h(
            'div',
            { className: 'sk-modal-head' },
            h(
              'div',
              { className: 'sk-modal-heading' },
              h('h2', { className: 'sk-modal-title' }, tr('compose.title')),
              h('p', { className: 'sk-modal-sub' }, tr('compose.subtitle')),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'sk-icon-btn',
                onClick: function () {
                  if (!busy) onClose()
                },
                disabled: busy,
                'aria-label': tr('compose.close'),
                title: tr('compose.close'),
              },
              h(CloseIcon, { size: 16 }),
            ),
          ),
          h(
            'div',
            { className: 'sk-modal-body' },
            h(
              'div',
              { className: 'sk-field' },
              h(
                'div',
                { className: 'sk-field-head' },
                h('label', { htmlFor: 'sk-compose-prompt', className: 'sk-section-label' }, tr('compose.prompt')),
                h(
                  'span',
                  { className: 'sk-counter' + (prompt.length > MAX_PROMPT_CHARS ? ' is-over' : '') },
                  tr('compose.count', { n: prompt.length, max: MAX_PROMPT_CHARS }),
                ),
              ),
              h('textarea', {
                id: 'sk-compose-prompt',
                ref: areaRef,
                className: 'sk-textarea',
                value: prompt,
                rows: 8,
                placeholder: tr('compose.promptPlaceholder'),
                spellCheck: false,
                disabled: busy,
                onChange: function (event) {
                  setPrompt(event.target.value)
                },
              }),
            ),
            h(
              'div',
              { className: 'sk-field' },
              h('label', { htmlFor: 'sk-compose-harness', className: 'sk-section-label' }, tr('compose.harness')),
              h('input', {
                id: 'sk-compose-harness',
                className: 'sk-input',
                type: 'text',
                value: harness,
                list: 'sk-harness-options',
                placeholder: 'dsh',
                spellCheck: false,
                autoComplete: 'off',
                disabled: busy,
                'aria-label': tr('compose.harnessAria'),
                onChange: function (event) {
                  setHarness(event.target.value)
                },
              }),
              h(
                'datalist',
                { id: 'sk-harness-options' },
                harnesses.map(function (entry) {
                  return h('option', { key: entry.id, value: entry.id, label: entry.name || entry.id })
                }),
              ),
              h('p', { className: 'sk-hint' }, tr('compose.harnessHint')),
              props.harnessesFailed
                ? h('p', { className: 'sk-hint sk-hint-warn', role: 'status' }, tr('compose.harnessesError'))
                : null,
            ),
            errorText ? h('div', { className: 'sk-foot-error sk-modal-error', role: 'alert' }, errorText) : null,
          ),
          h(
            'div',
            { className: 'sk-modal-foot' },
            h(
              'button',
              {
                type: 'button',
                className: 'sk-btn',
                onClick: function () {
                  if (!busy) onClose()
                },
                disabled: busy,
              },
              tr('compose.cancel'),
            ),
            h(
              'button',
              { type: 'submit', className: 'sk-btn sk-btn-primary', disabled: busy },
              busy ? h('span', { className: 'sk-spinner', 'aria-hidden': 'true' }) : h(PlayIcon, { size: 12 }),
              h('span', null, busy ? tr('compose.running') : tr('compose.run')),
            ),
          ),
        ),
      )
    }

    function Board() {
      const [data, setData] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [loading, setLoading] = useState(true)
      const [refreshing, setRefreshing] = useState(false)
      const [selectedId, setSelectedId] = useState(null)
      const [query, setQuery] = useState('')
      const [now, setNow] = useState(Date.now())
      const [lastSyncAt, setLastSyncAt] = useState(0)
      const [harnesses, setHarnesses] = useState(DEFAULT_HARNESSES)
      const [harnessesFailed, setHarnessesFailed] = useState(false)
      const [composer, setComposer] = useState(null)
      const seqRef = useRef(0)
      const manualRef = useRef(0)
      const controllersRef = useRef(new Set())
      const aliveRef = useRef(true)

      const fetchBoard = useCallback(async function (manual) {
        const seq = ++seqRef.current
        if (manual) {
          manualRef.current += 1
          setRefreshing(true)
        }
        const controller = new AbortController()
        controllersRef.current.add(controller)
        let timer = null
        let timedOut = false
        try {
          timer = setTimeout(function () {
            timedOut = true
            try {
              controller.abort()
            } catch (error) {
              /* ignore */
            }
          }, 8000)
          const response = await fetch(API_URL, {
            method: 'GET',
            cache: 'no-store',
            headers: { accept: 'application/json' },
            signal: controller.signal,
          })
          if (!response.ok) {
            const failure = new Error('HTTP ' + response.status)
            failure.kind = 'http'
            failure.status = response.status
            throw failure
          }
          let payload
          try {
            payload = await response.json()
          } catch (error) {
            const failure = new Error('invalid-json')
            failure.kind = 'invalid'
            throw failure
          }
          if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
            const failure = new Error('invalid-board')
            failure.kind = 'invalid'
            throw failure
          }
          if (seq === seqRef.current && aliveRef.current) {
            setData(payload)
            setLoadError(null)
            setLastSyncAt(Date.now())
            setNow(Date.now())
          }
        } catch (error) {
          if (seq === seqRef.current && aliveRef.current) {
            const info = describeLoadError(error, timedOut)
            if (info) setLoadError(info)
            warn('board load failed', error)
          }
        } finally {
          if (timer) clearTimeout(timer)
          controllersRef.current.delete(controller)
          if (manual) {
            // Manual requests are counted independently of the poll sequence:
            // a poll started later must never leave Refresh disabled forever.
            manualRef.current = Math.max(0, manualRef.current - 1)
            if (aliveRef.current && manualRef.current === 0) setRefreshing(false)
          }
          if (seq === seqRef.current && aliveRef.current) setLoading(false)
        }
      }, [])

      useEffect(() => {
        aliveRef.current = true
        fetchBoard(false)
        const poll = setInterval(function () {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          fetchBoard(false)
        }, POLL_MS)
        const tick = setInterval(function () {
          setNow(Date.now())
        }, 15000)
        function onVisible() {
          if (typeof document !== 'undefined' && !document.hidden) fetchBoard(false)
        }
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
        return function () {
          aliveRef.current = false
          clearInterval(poll)
          clearInterval(tick)
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
          controllersRef.current.forEach(function (controller) {
            try {
              controller.abort()
            } catch (error) {
              /* ignore */
            }
          })
          controllersRef.current.clear()
        }
      }, [fetchBoard])

      const loadHarnesses = useCallback(function () {
        let controller = null
        try {
          controller = new AbortController()
        } catch (error) {
          controller = null
        }
        let timer = null
        const options = { cache: 'no-store', headers: { accept: 'application/json' } }
        if (controller) options.signal = controller.signal
        timer = setTimeout(function () {
          if (controller) {
            try {
              controller.abort()
            } catch (error) {
              /* ignore */
            }
          }
        }, 30000)
        fetch(HARNESSES_URL, options)
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status)
            return response.json()
          })
          .then(function (payload) {
            if (payload && payload.ok && Array.isArray(payload.harnesses)) {
              const list = payload.harnesses
                .filter(function (entry) {
                  return entry && typeof entry.id === 'string' && entry.id.trim()
                })
                .map(function (entry) {
                  return {
                    id: entry.id.trim(),
                    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : entry.id.trim(),
                    profile: typeof entry.profile === 'string' ? entry.profile : entry.id.trim(),
                  }
                })
              if (list.length) {
                setHarnesses(list)
                setHarnessesFailed(false)
                return
              }
            }
            setHarnessesFailed(true)
          })
          .catch(function (error) {
            warn('harnesses load', error)
            setHarnessesFailed(true)
          })
          .finally(function () {
            if (timer) clearTimeout(timer)
          })
      }, [])

      useEffect(
        function () {
          loadHarnesses()
        },
        [loadHarnesses],
      )

      const openComposer = useCallback(
        function (item) {
          if (item && typeof item === 'object' && item.prompt) {
            setComposer({
              prompt: item.prompt,
              harness: item.channel === 'dsh' ? 'dsh' : item.profile || 'dsh',
            })
            setSelectedId(null)
          } else {
            setComposer({ prompt: '', harness: 'dsh' })
          }
          if (harnessesFailed) loadHarnesses()
        },
        [harnessesFailed, loadHarnesses],
      )

      const closeComposer = useCallback(function () {
        setComposer(null)
      }, [])

      const handleDispatched = useCallback(
        function (result) {
          setComposer(null)
          if (result && result.id) setSelectedId(result.id)
          fetchBoard(false)
        },
        [fetchBoard],
      )

      const openItem = useCallback(function (id) {
        setSelectedId(id)
      }, [])
      const closeDetail = useCallback(function () {
        setSelectedId(null)
      }, [])

      const items = data && Array.isArray(data.items) ? data.items : []
      const trimmedQuery = query.trim()
      const lowerQuery = normalizeText(trimmedQuery)
      const visible = useMemo(
        function () {
          if (!lowerQuery) return items
          return items.filter(function (item) {
            return matchesQuery(item, lowerQuery)
          })
        },
        [items, lowerQuery],
      )

      const grouped = useMemo(
        function () {
          const map = {}
          for (const meta of COLUMNS) map[meta.id] = []
          for (const item of visible) {
            const bucket = map[item.column] || map.untracked
            bucket.push(item)
          }
          for (const meta of COLUMNS) {
            map[meta.id].sort(function (a, b) {
              return sortKey(b) - sortKey(a)
            })
          }
          return map
        },
        [visible],
      )

      const selected = selectedId
        ? items.filter(function (item) {
            return item.id === selectedId
          })[0] || null
        : null

      const total = items.length
      const shown = visible.length
      let summaryText = total === 0 ? tr('summary.empty') : total === 1 ? tr('summary.one') : tr('summary.total', { count: total })
      if (lowerQuery) summaryText = tr('summary.filtered', { shown: shown, total: total })

      const children = []
      children.push(h(Header, {
        key: 'header',
        now: now,
        lastSyncAt: lastSyncAt,
        loadError: loadError,
        refreshing: refreshing,
        onCompose: function () {
          openComposer(null)
        },
        onRefresh: function () {
          fetchBoard(true)
        },
      }))

      if (data) {
        children.push(
          h(
            'div',
            { key: 'toolbar', className: 'sk-toolbar' },
            h(
              'div',
              { className: 'sk-search' },
              h(SearchIcon, { size: 14 }),
              h('input', {
                type: 'search',
                value: query,
                placeholder: tr('search.placeholder'),
                'aria-label': tr('search.aria'),
                spellCheck: false,
                autoComplete: 'off',
                onChange: function (event) {
                  setQuery(event.target.value)
                },
              }),
              query
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'sk-search-clear',
                      onClick: function () {
                        setQuery('')
                      },
                      'aria-label': tr('search.clear'),
                      title: tr('search.clear'),
                    },
                    h(CloseIcon, { size: 12 }),
                  )
                : null,
            ),
            h('div', { className: 'sk-summary', 'aria-live': 'polite' }, summaryText),
          ),
        )
      }

      if (loadError) {
        children.push(
          h(ErrorBanner, {
            key: 'error',
            detail: loadError,
            hasData: Boolean(data),
            refreshing: refreshing,
            onRetry: function () {
              fetchBoard(true)
            },
          }),
        )
      }

      if (!data && loading) {
        children.push(
          h(
            'div',
            { key: 'loading', className: 'sk-loading', role: 'status' },
            h('span', { className: 'sk-spinner', 'aria-hidden': 'true' }),
            h('span', null, tr('loading')),
          ),
        )
      } else if (data && total === 0) {
        children.push(h(EmptyBoard, { key: 'empty', home: data.home }))
      } else if (data && lowerQuery && shown === 0) {
        children.push(
          h(
            'div',
            { key: 'nomatch', className: 'sk-empty' },
            h('p', null, tr('empty.search', { query: trimmedQuery })),
            h(
              'button',
              {
                type: 'button',
                className: 'sk-btn sk-btn-sm',
                onClick: function () {
                  setQuery('')
                },
              },
              tr('empty.searchClear'),
            ),
          ),
        )
      } else if (data) {
        children.push(
          h(
            'div',
            { key: 'board', className: 'sk-board', role: 'region', 'aria-label': tr('board.aria'), tabIndex: 0 },
            COLUMNS.map(function (meta) {
              return h(Column, {
                key: meta.id,
                meta: meta,
                items: grouped[meta.id],
                now: now,
                onOpen: openItem,
              })
            }),
          ),
        )
      }

      if (data && data.home) {
        children.push(
          h(
            'div',
            { key: 'footer', className: 'sk-foot' },
            h('span', null, '◆'),
            h('code', null, tr('footer.source', { path: data.home })),
          ),
        )
      }

      return h(
        'div',
        { className: 'sk-root' },
        h('style', null, CSS),
        h('div', { className: 'sk-page' }, children),
        selected
          ? h(DetailDrawer, { key: selected.id, item: selected, onClose: closeDetail, onRun: openComposer })
          : null,
        composer
          ? h(Composer, {
              key: 'composer',
              initialPrompt: composer.prompt,
              initialHarness: composer.harness,
              harnesses: harnesses,
              harnessesFailed: harnessesFailed,
              onClose: closeComposer,
              onDone: handleDispatched,
            })
          : null,
      )
    }

    class PanelErrorBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }
      static getDerivedStateFromError() {
        return { failed: true }
      }
      componentDidCatch(error) {
        warn('panel crashed', error)
      }
      render() {
        if (this.state.failed) {
          return h(
            'div',
            { className: 'sk-root' },
            h('style', null, CSS),
            h(
              'div',
              { className: 'sk-page' },
              h(
                'div',
                { className: 'sk-fatal', role: 'alert' },
                h('div', { className: 'sk-kicker' }, tr('kicker')),
                h('h1', { className: 'sk-title' }, tr('title')),
                h('p', { className: 'sk-sub' }, tr('error.crashed')),
              ),
            ),
          )
        }
        return this.props.children
      }
    }

    function MainPanel() {
      return h(PanelErrorBoundary, null, h(Board, null))
    }

    function PanelIcon(props) {
      const size = Math.max(12, Number(props && props.size) || 18)
      const active = Boolean(props && props.active)
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: active ? 1.9 : 1.6,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 3 }),
        h('path', { d: 'M9 4.5v15' }),
        h('path', { d: 'M15 4.5v15' }),
        h('path', { d: 'M5.4 8h1.2' }),
        h('path', { d: 'M5.4 11h1.2' }),
        h('path', { d: 'M11 8h2' }),
        h('path', { d: 'M11 11h2' }),
        h('path', { d: 'M11 14h2' }),
        h('path', { d: 'M17 8h1.2' }),
      )
    }

    function SidebarIcon(props) {
      return h(PanelIcon, props)
    }

    const plugin = {
      inject: ['slots', 'layout', 'locale'],
      apply(ctx) {
        installLocale(ctx)

        try {
          ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register(
              {
                name: 'sidebar.panellist',
                id: 'snapit-kanban',
                order: 35,
                label: function () {
                  return tr('panel.label')
                },
              },
              SidebarIcon,
            )
          })
        } catch (error) {
          warn('register sidebar', error)
        }

        try {
          ctx.slots.inject('main', function () {
            return ctx.slots.register({ name: 'main', key: 'snapit-kanban' }, MainPanel)
          })
        } catch (error) {
          warn('register main', error)
        }
      },
    }

    return plugin
  },
})
