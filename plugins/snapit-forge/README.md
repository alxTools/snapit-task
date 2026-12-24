# SnapIt Forge

**Radar de stars → fork propio → commit firmado → PENDING → código en VPL8.**

SnapIt Forge es un bundle para DeepSeek Harness (DSH) que convierte las stars de GitHub en una galería operativa con estética cyber-hacker. El panel se llama **Arsenal SnapIt** y vive en la barra lateral de DSH, antes de SnapIt Kanban. No es una página estática ni usa iframes: la galería, la ficha, el plan y los controles se dibujan con React dentro de DSH y hablan con el host local del plugin.

> **Alcance de esta versión.** “vpl4” no existe como alias, máquina ni perfil en este entorno. La única máquina de despliegue disponible es **VPL8**, así que el destino por defecto es root@vpl8.tailbc2747.ts.net y la etiqueta es VPL8. Es configurable: si VPL4 es otra máquina, hay que darle SSH y cambiar sshHost y targetLabel. “Mi ig” se resuelve como las stars de la cuenta autenticada de gh, **@alxTools**, no como una lista privada de Instagram. El escáner no lee Instagram.

![Arsenal SnapIt dentro de DSH a 1440×900](../../docs/img/snapit-forge-arsenal-1440.png)

*Galería real en DSH a 1440×900. [Vista móvil a 390×844](../../docs/img/snapit-forge-arsenal-390.png).*

## Lo que ves

- **Hero Radar:** barrido animado, contador real de stars, fuente, destino, último escaneo y botón ESCANEAR RADAR.
- **Pipeline:** RADAR, FORK, COMMIT, PENDING y el destino. Los contadores salen del estado persistido.
- **Galería:** portada estable por repo (paleta, glifo, clasificación y código de barras), descripción, temas, estrellas, lenguaje y licencia. Incluye búsqueda, filtros, orden y paginación.
- **Estados honestos:** DISCOVERED no tocado; PENDING = fork y commit listos; INSTALADO = código clonado y HEAD comprobado; ATENCIÓN muestra el motivo y permite reintentar.
- **Ficha de campo:** cadena de custodia de cinco pasos, enlaces a upstream, fork y commit, ruta remota y siguiente acción.
- **PLAN integrado:** protocolo visual de cinco pasos, destino activo, actividad reciente y prohibiciones.
- **Actividad local:** escaneos, forks, commits, despliegues y errores.

## Flujo real

1. **Radar.** El host consulta gh api --paginate --slurp user/starred?per_page=100 al arrancar y cada 300 s. Un fallo de GitHub queda visible y no borra nada. Quitar una star conserva el fork o la instalación; solo borra una entrada DISCOVERED nunca tocada.
2. **Fork primero.** FORJAR crea un fork en la cuenta autenticada. Solo reutiliza un repo propio si es un fork del mismo upstream; un homónimo ajeno se detiene con fork-name-conflict. Un repo propio no se puede forkear y queda en ATENCIÓN. Nunca se escribe en upstream.
3. **Overlay + commit + push.** Se clona el fork en work/, se escriben solo **tres archivos** y se versionan en el fork: .snapit/forge.json (procedencia, fork, destino y reglas), .snapit/arsenal-profile.json (identidad visual) y .snapit/OPERATOR.md (ficha operativa). El mensaje es “chore(forge): prepara <repo> para el arsenal”. No hay force push. Si .snapit o un archivo a sobrescribir es un enlace simbólico o un tipo especial, se rechaza antes de escribir.
4. **PENDING.** Solo tras el push correcto se guarda el SHA y el repo entra en la cola. **Pending no es instalado.** Aparece en install-list.json y espera una orden; AUTO-FORGE nunca despliega.
5. **Desplegar en VPL8.** El host abre SSH con BatchMode=yes y comprueba <installRoot>/<owner>--<repo>. Si no existe, clona el fork (**público**) sin tags ni checkout, hace checkout detached del SHA exacto, verifica que HEAD coincide y exige el token FORGE_OK. Si la ruta pertenece a otro origen o el working tree está sucio, se detiene. Se persiste el SHA instalado y la ruta.

### Qué significa INSTALADO

En esta versión **INSTALADO significa código entregado y verificado en VPL8**, no una aplicación arrancada. Forge no ejecuta scripts del repo, no instala dependencias, no interpreta el README y no configura servicios, secretos, contenedores ni puertos. La puesta en marcha es una fase supervisada posterior; el panel lo dice. Los forks privados pueden fallar en el clone remoto y quedan en ATENCIÓN. Tampoco hay un adaptador universal que reescriba la UI de un proyecto arbitrario: la personalización versionada hoy es la capa .snapit y la galería Forge; cambios funcionales o de UI de apps concretas necesitan revisión por repo.

## AUTO-FORGE

Por defecto nace **OFF**. ESCANEAR solo lee. Tras el inventario inicial se puede activar ARMADO: las stars **nuevas de escaneos posteriores** se preparan solas, una a una, hasta PENDING. El backlog existente de 183 stars no se forkea en masa. Al pausarlo se desmarca la elegibilidad de las DISCOVERED; no revierte forks, commits ni pendientes. El ajuste persiste.

## Instalación y configuración

El bundle local snapit-forge se instala en el perfil DSH con el gestor de plugins, nunca editando a mano el package.json o el parche del perfil. Tras editar el bundle local hay que habilitarlo de nuevo para recomponer.

| Campo | Default | Uso |
| --- | --- | --- |
| forgeHome | vacío → ~/.snapit/forge | Estado, install-list y workdirs. En este Windows: C:\Users\AlexSerrano\.snapit\forge. |
| scanIntervalSeconds | 300 | Re-scan del radar; mínimo 30 s. |
| autoPrepare | false | Solo aplica a estado nuevo; después manda el interruptor persistido. |
| targetLabel | VPL8 | Nombre visible del destino. |
| sshHost | root@vpl8.tailbc2747.ts.net | Host SSH. El alias vpl8 falla vía cloudflared; la IP Tailscale directa sí funciona. |
| installRoot | /opt/github-apps | Raíz POSIX; cada clone va en <owner>--<repo>. |

El cliente descubre el destino en state.target. Cambiar de máquina exige configurar sshHost y comprobar SSH y permisos git de forma explícita.

## Estado local y API

El host escribe de forma atómica state.json (fuente de verdad) e install-list.json (derivado, ordenado). Prefijo: /snapit-forge/api.

| Ruta | Uso |
| --- | --- |
| GET /state o GET / | Snapshot: stats, entries, activity y live. |
| GET /health | Salud del host; no inicia escaneo. |
| POST /scan | Escaneo manual; no forja el backlog. |
| POST /settings | {autoPrepare: true\|false}. |
| POST /repo | {repo: 'owner/name', action: 'prepare'\|'install'}. Un fallo de cadena responde 409 con error, detail y el snapshot actualizado; éxito 200. |

Los POST exigen content-type: application/json, x-snapit-forge: 1 y un objeto JSON de hasta 16 KB. Las respuestas llevan cache-control: no-store. La ruta está montada en el servidor web de DSH; no hay CORS abierto ni tokens en el estado. Las credenciales locales existentes aportan GitHub, Git y SSH.

## Pruebas y mantenimiento

Node 22, node:test y cero dependencias npm. La suite escribe solo en temporales y no llama a GitHub, git remoto ni SSH reales.

    cd plugins/snapit-forge
    npm test

El script ejecuta node test/run.mjs: store (6), GitHub (10), engine (14), API (7) y bundle (9), 46 pruebas en total. En sandboxes gestionados que rechazan los pipes de node --test, el agregador directo evita spawn EPERM. Las pruebas en vivo y su evidencia están en PLAN.md.

## Verificación real · 24-dic-2026 (horas UTC)

- **DSH:** bundle snapit-forge 1.0.0 instalado por el gestor, entry activo y **Arsenal SnapIt** visible y usable en la GUI actual. El primer escaneo terminó 04:35:51 con **183 stars de @alxTools**; state.json e install-list.json quedaron escritos en C:\Users\AlexSerrano\.snapit\forge.
- **Vigilancia:** AUTO-FORGE se activó desde la interfaz a las 04:38:13 y autoPrepare: true persistió. El siguiente ciclo automático terminó 04:40:56 (lastScanAt avanzó solo, intervalo configurado 300 s). No forjó en masa las 183 stars del backlog.
- **Cadena real:** clic en FORJAR sobre mondweep/youtube-music-mcp-server (MIT, 4 KB, una de las stars). Creó el fork alxTools/youtube-music-mcp-server, añadió los tres archivos .snapit y publicó 027266d3f2a8b82c0423e429a516b0f183792381. GitHub API y git ls-remote confirman que refs/heads/main del fork apunta a ese SHA; el upstream y su padre no se tocaron.
- **PENDING → VPL8:** con la tarjeta en PENDING, clic en DESPLEGAR EN VPL8. El 04:41:32 quedó instalado en /opt/github-apps/mondweep--youtube-music-mcp-server. La comprobación SSH independiente muestra HEAD 027266d3f2a8b82c0423e429a516b0f183792381, ## HEAD (no branch), origin del fork y los tres archivos .snapit. La UI pasó a EN VPL8. Como se explica arriba, es código desplegado y verificado, no un servidor arrancado.
- **Hallazgo corregido:** el primer clic FORJAR de la UI viva devolvió 405 porque el botón pasaba la acción como si fuera una ruta. Se corrigió con un adaptador (runAction → POST /repo con {repo, action}), se añadió una regresión y se recargó el bundle. La cadena anterior se ejecutó íntegramente después del arreglo.

### Revisión UX y verificación final

- **Revisión independiente:** un revisor UX separado inspeccionó la GUI viva y señaló cuatro bloqueos: galería fuera del primer viewport, overlays sin foco atrapado/restauración, pipeline cortado y texto/estructura mejorables. Todos se corrigieron en client.js y se volvieron a probar tras recargar el bundle.
- **Layout propio del panel:** el Arsenal usa container queries sobre su ancho real (no el viewport global). A 1024×648 dentro de DSH (panel de 744 px), topbar mide 58 px, hero 244 px, pipeline 45 px, cabecera de galería 48 px, filtros 71 px y la primera fila de tarjetas empieza en y=499. Los seis filtros caben en una fila; se ve la portada de las tarjetas sin hacer scroll.
- **Ancho y móvil:** a 1440×900 el panel de 1160 px muestra cuatro columnas de 262 px. A 390×844 DSH colapsa la barra, el radar se oculta, los cinco nodos del pipeline conservan su etiqueta y los controles miden 44 px de alto. Sin overflow horizontal en 1024, 1440 o 390.
- **Modal y ficha:** al abrir el plan el foco pasa a Cerrar plan; Shift+Tab va a ENTENDIDO y Tab vuelve al cierre. La ficha rota el foco únicamente entre sus cinco controles/enlaces. Los hermanos quedan inert, el scroll de fondo queda bloqueado, Escape cierra y devuelve el foco al botón que abrió el overlay.
- **Suite final:** 46/46 pruebas verdes, bundle recargado y capturas guardadas en docs/img. Los datos reales de VPL8 no cambiaron durante la revisión visual.

## Límites conocidos

- GitHub decide el nombre del fork (<login>/<repo>). Dos upstreams con el mismo nombre pueden chocar con un fork previo; se marca ATENCIÓN en vez de reutilizar el equivocado.
- Solo se reutiliza un fork propio del mismo upstream. Un fork privado o una rama por defecto no clonable puede fallar; no se salta la seguridad.
- VPL8 necesita SSH sin contraseña para el usuario del host y git/gh autenticados. Una caída queda visible y nunca se presenta como éxito.
- El estado local no está cifrado y no guarda tokens. No compartas state.json.
- El plan y la pantalla están en español; es.json/en.json traducen título y etiqueta de barra lateral.
- No hay integración con Instagram ni otra lista de GitHub más allá de las stars autenticadas.
