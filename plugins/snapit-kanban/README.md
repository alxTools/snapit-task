# snapit-kanban

Bundle de DeepSeek Harness (DSH) que añade **Tareas SnapIt** a la barra lateral y
muestra el flujo kanban de lo que SnapIt está capturando, despachando y ejecutando
en este equipo.

## Qué muestra

| Columna | Contenido |
| --- | --- |
| Borradores | `~/.snapit/drafts/*.json` guardados por SnapIt. |
| En cola | Job con `status.json` en `queued` y menos de 90 s en ese estado. |
| En curso | Job en `running` cuyo `pid` sigue vivo. |
| Hechas | La ejecución inicial terminó con código 0 (`done`). |
| Atención | `error`, `interrupted` (PID muerto sin estado final) o `stalled` (más de 90 s en cola). |
| Sin registro | Jobs sin `status.json`: anteriores al seguimiento de estado (o prompts web sin runner local). |

Panel: búsqueda por texto o perfil, fila de totales, actualización manual, refresco
automático cada 5 s (pausado con la pestaña oculta), y un cajón de detalle con el
prompt completo, perfil, PID, sesión, código de salida, carpeta, lista de archivos,
"Copiar prompt" y "Abrir carpeta" (Explorer).

## Lanzar una petición

El botón **Nueva petición** (cabecera del tablero) abre un compositor con:

- un campo de texto para la petición (máximo 20 000 caracteres),
- un **harness** editable: por defecto `dsh` (DeepSeek Harness, perfil headless) o
  cualquiera de los perfiles de Hermes habilitados en la configuración de SnapIt.
  El selector admite escribir otro id/nombre; el host valida que exista.

Al pulsar **Ejecutar**, el plugin crea un job real de SnapIt con el mismo formato que
los demás (`dispatch.txt`, `meta.json`, `status.json`, `run-dsh-agent.ps1`) y lo
lanza en una ventana de terminal:

- `dsh` → `lib/dsh-runner.mjs` ejecuta el CLI de DeepSeek Harness en modo headless;
  guarda la respuesta en `dsh-output.txt` y los errores en `dsh-error.txt`, y
  escribe `running` / `done` / `error` en `status.json`.
- Hermes → `Start-HermesTextExecutor` con su runner `run-voice-agent.ps1`.

El job nuevo aparece en la columna correspondiente tras el siguiente refresco y se
abre su detalle. El cajón de detalle añade **Ejecutar con…**: reutiliza el prompt del
elemento (si lo tiene) y abre el compositor precargado para elegir otro harness.
Todo el trabajo pesado ocurre en PowerShell/Node del host: la lista de harnesses es
la misma que usa SnapIt (`Get-SnapitHarnesses`), y `dsh` se añade siempre primero.

## Datos

El panel es de solo lectura. Lee, sin escribir nada:

- `~/.snapit/drafts/*.json`
- `~/.snapit/jobs/<yyyyMMdd-HHmmss>/{meta.json, dispatch.txt, web_prompt.txt, run-*.ps1, status.json}`

`status.json` lo escribe SnapIt (no este plugin): `lib/snapit-hermes.ps1` deja
`queued` al crear el job y los runners generados escriben `running` al arrancar
(con `pid`) y `done` / `error` con `exitCode`, `startedAt`, `finishedAt`,
`updatedAt`, `profile` y `sessionId`. Los jobs creados antes de ese cambio no
tienen `status.json` y aparecen en **Sin registro**; no se inventa un estado.

Los jobs de DSH usan el campo `channel: "dsh"` (se muestran con la etiqueta
**DeepSeek Harness**) y su salida final se ve en el detalle del job.

Para cambiar la carpeta observada, edita la fila `snapit-kanban` en
`~/.dsh/profiles/<perfil>/cordis.patch.yml`:

```yaml
snapit-kanban:
  snapitHome: 'D:\datos\snapit'   # vacío = %USERPROFILE%\.snapit
```

## API del host

Todas las rutas están detrás de la autenticación de DSH (la sesión del panel ya la
envía) y bajo `/snapit-kanban/api`:

- `GET /board` — JSON `{ ok, home, homeExists, generatedAt, items, counts, warnings }`.
- `GET /health` — `{ ok: true, plugin: "snapit-kanban" }`.
- `POST /reveal` con `{ "id": "job:..." | "draft:..." }` — abre el Explorador con el
  elemento seleccionado. Solo acepta ids presentes en el tablero y solo en Windows.
- `GET /harnesses` — `{ ok: true, harnesses: [{ id, name, profile, kind }] }` con
  `dsh` primero y luego los perfiles de Hermes de SnapIt.
- `POST /dispatch` con `{ "prompt": "...", "harness": "dsh" }` — crea y lanza el job;
  responde `{ ok, job, harness, profile, state, id }`. Errores: 400
  `empty-request` / `invalid-harness` / `request-too-long` / `invalid-body`, 502 si
  no se puede leer la lista de harnesses.

## Instalación

En este perfil ya está instalado (`plugin_manager install_bundle` con la carpeta de
este plugin como destino). Para otro perfil:

1. `plugin_manager` → `install_bundle` con `target` = `G:\AI_DEV\snapit-task\plugins\snapit-kanban`.
2. El bundle usa su propio `cordis.patch.yml` (inserta la fila `snapit-kanban`); no
   hace falta editar el YAML del perfil.
3. Si la entrada no aparece en la barra lateral, recarga la página de DSH.

## Pruebas

```powershell
node plugins\snapit-kanban\test\board.test.mjs      # lector + handler HTTP
node plugins\snapit-kanban\test\dispatch.test.mjs   # puente de harnesses y validación
node plugins\snapit-kanban\test\i18n.test.mjs       # diccionarios ES/EN completos
pwsh tests\snapit-kanban-status.ps1                   # runners: queued → running → done/error
```

La prueba de PowerShell sustituye Hermes y `Start-Process` por dobles para ejecutar
los runners generados de verdad sin lanzar agentes.

Probado de extremo a extremo: `POST /dispatch` con `harness: "dsh"` creó el job
`20261223-165735` (estado `queued` → `running` → `done`, `exitCode: 0`) y la
respuesta `KANBAN-OK` quedó en `dsh-output.txt` y visible en el tablero.
