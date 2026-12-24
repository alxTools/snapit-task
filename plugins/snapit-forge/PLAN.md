# Plan de operación · SnapIt Forge

## Intención

Cada star de GitHub se convierte en una herramienta del arsenal: vigilada siempre, nunca modificada en upstream, preparada en un fork propio con commit, en PENDING y desplegada solo por orden explícita. La experiencia es una galería de tools de un cuartel ciber-hacker, no un formulario de instalación.

### Decisiones de alcance

- **Fuente:** stars de la cuenta autenticada de gh. Esta máquina usa @alxTools. El escaneo inicial vio 183 stars. “ig” no identifica una fuente disponible; no se inventó una integración con Instagram.
- **Destino:** “vpl4” no resuelve a máquina, alias ni perfil en este entorno. Se usa **VPL8**, el único destino instalado y accesible, con SSH directo a root@vpl8.tailbc2747.ts.net. Etiqueta y host son configurables; no se afirma que VPL4 y VPL8 sean la misma máquina.
- **Personalización universal:** capa .snapit versionada en cada fork + galería con portada derivada de metadatos reales. No se afirma reescribir la interfaz de un proyecto arbitrario: sería una adaptación específica y riesgosa por repo.
- **Despliegue honesto:** Forge entrega y valida el SHA del código del fork, pero no lanza procesos, no instala dependencias ni abre puertos. INSTALADO significa código entregado. La puesta en marcha queda fuera y la UI lo declara.
- **Seguridad primero:** fallo de fork, push o SSH no produce pending/instalado. Nunca hay force push, ejecución de scripts del repo o borrado de trabajo confirmado al quitar una star.

## Experiencia

1. Abrir **Arsenal SnapIt** en la barra lateral. El hero muestra señales, fuente, destino y último escaneo; el radar transmite vigilancia activa.
2. **ESCANEAR RADAR** refresca o se espera el ciclo automático. Las tarjetas muestran color, glifo e índice; DISCOVERED no está tocado.
3. **FORJAR** crea/reutiliza el fork, añade identidad y hace commit + push. La ficha muestra cada eslabón; un fallo tiene motivo y reintento.
4. En **PENDING** el repo está en la cola y en install-list. El botón cambia a **DESPLEGAR EN VPL8**. Solo ese clic mueve el código.
5. **PLAN** abre el protocolo, destino activo, actividad y prohibiciones. AUTO-FORGE vigila stars futuras; nunca despliega.

### Identidad visual

Tema oscuro con verde ácido, cian y rosa de alerta; tipografías monoespaciadas y contraste; retícula y scanlines sutiles; radar CSS con barrido; pipeline luminoso; tarjetas tipo ficha de arsenal con clasificación, paleta, glifo, código de barras e índice; cajón de cadena de custodia y modal de plan. Se respeta prefers-reduced-motion. El CSS está aislado bajo .sf-*; overlays y scroll pertenecen al panel DSH. Las container queries responden al ancho real del panel, no al viewport de la ventana.

## Arquitectura entregada

| Pieza | Archivo | Responsabilidad |
| --- | --- | --- |
| Host y API | index.js | Registra /snapit-forge/api en el webServer DSH, arranca/detiene el motor y valida método/header/tamaño. |
| Motor | lib/engine.js | Cola serializada, escaneos, AUTO-FORGE, fork → overlay → commit → push → pending → deploy SSH, reintentos y actividad. |
| Estado | lib/store.js | Normaliza, persiste atómicamente y deriva install-list.json, stats y snapshot. |
| GitHub | lib/github.js | Normaliza stars, valida owner/name, viewer, paginación y forks seguros. Usa gh, no una librería de GitHub. |
| Procesos | lib/process.js | spawn sin shell, argumentos separados, límites de salida y timeout. |
| Cliente | client.js | Radar, pipeline, galería, ficha, plan, polling, acciones y errores visibles. |
| Bundle | package.json, cordis.patch.yml, locale/*.json, icon.svg | Declaración DSH, ruta web, etiquetas y arte local. |

### Modelo de una entrada

discovered → preparing → pending → installing → installed. attention es una pausa observable y reintentable. Se persiste antes de cada efecto externo; las transiciones no dependen de que el proceso siga vivo. La UI usa pending, fork, commit, install, lastError, lastErrorCode y fechas. Push e instalación se verifican con el SHA antes de declarar éxito.

### Entorno

Workspace Windows: G:\AI_DEV\snapit-task. Estado real: C:\Users\AlexSerrano\.snapit\forge. Bundle: plugins/snapit-forge. Destino: /opt/github-apps/<owner>--<repo> en VPL8. El alias ssh vpl8 vía cloudflared no funciona en este host; se usa root@vpl8.tailbc2747.ts.net.

## Evidencia de la prueba viva · 24-dic-2026 (UTC)

- **Carga:** plugin_manager instaló snapit-forge 1.0.0; list_plugins mostró enabled: true, fiberPhase: active. La barra lateral y el panel Arsenal SnapIt se abrieron en la GUI real http://100.65.18.26:18080/.
- **Escaneo:** 183 stars de @alxTools; último scan 04:35:51. state.json (aprox. 311 KB) e install-list.json (aprox. 89 KB) existen en C:\Users\AlexSerrano\.snapit\forge. AUTO-FORGE se activó desde la UI a las 04:38:13; autoPrepare: true persistió y el timer completó otro scan a las 04:40:56.
- **Fork + commit real:** mondweep/youtube-music-mcp-server → fork alxTools/youtube-music-mcp-server → commit 027266d3f2a8b82c0423e429a516b0f183792381 → PENDING a las 04:40:48. gh api muestra fork: true, parent: mondweep/youtube-music-mcp-server; el commit tiene padre 9db8cd7722aacf9020cbbd12bbfb2af3a6ecd6b8 y añade .snapit/OPERATOR.md, .snapit/arsenal-profile.json y .snapit/forge.json. git ls-remote confirma refs/heads/main del fork en el SHA publicado.
- **Deploy real:** clic en DESPLEGAR EN VPL8 a las 04:41:32 → /opt/github-apps/mondweep--youtube-music-mcp-server. La consulta SSH independiente devuelve HEAD 027266d3f2a8b82c0423e429a516b0f183792381, rama detached limpia (## HEAD (no branch)), origin https://github.com/alxTools/youtube-music-mcp-server.git y los tres archivos .snapit. La UI muestra EN VPL8 y stats instalado: 1.
- **Regresión atrapada en vivo:** el primer botón FORJAR recibió 405 porque el callback de UI usaba la palabra de acción como ruta. Se corrigió runRepoAction(key, action) → POST /repo {repo, action} en client.js, se añadió un caso en bundle.test.mjs, se recargó el bundle y el reintento real completó la cadena. Las pruebas con mocks no habían cubierto esta costura.
- **Qué queda explícitamente fuera:** el proceso MCP de ejemplo no fue instalado con dependencias, configurado ni arrancado. Forge no convierte por sí solo la UI de apps de terceros; el perfil .snapit y la portada de la galería son la personalización versionada. Ambas limitaciones se muestran en la ficha y el modal.

## Revisión UX independiente y verificación final

La revisión independiente en la GUI viva encontró cuatro bloqueos: galería fuera del primer viewport, overlays sin trampa/restauración de foco, pipeline cortado y texto/estructura mejorables. Se corrigieron antes de la entrega y se recargó el bundle.

- **Encaje real:** container queries sobre el ancho del panel. A 1024×648 con root de 744×648, topbar 58 px, hero 244, pipeline 45, cabecera 48, toolbar 71 y grid y=499 (wc332). Los seis filtros quedan en una fila; las portadas de la primera fila aparecen sin scroll. A 1440×900: root 1160, cuatro columnas de 262 px, grid y≈580. A 390×844: barra DSH colapsada, radar oculto, cinco nodos del pipeline rotulados, todos los botones medidos de 44 px de alto y primera tarjeta y≈738. Overflow horizontal 0 en los tres anchos.
- **Teclado y overlays:** plan inicia en Cerrar plan, Shift+Tab → ENTENDIDO, Tab → Cerrar plan; ficha cicla entre sus cinco controles/enlaces. Hermanos inert, scroll de fondo bloqueado, Escape cierra y restaura el botón que abrió (plan o portada de ficha).
- **Verificación:** npm test 46/46; 6 store, 10 GitHub, 14 engine, 7 API, 9 bundle (incluye regresión de cableado, container queries y accesibilidad de overlays). Capturas finales: docs/img/snapit-forge-arsenal-1440.png y docs/img/snapit-forge-arsenal-390.png. Estado real intacto: 183 entradas, 1 fork/commit, 0 pendientes, 1 instalación verificada.

## Entrega y criterios de aceptación

| Fase | Criterio | Estado |
| --- | --- | --- |
| 1. Motor y estado | Escaneo resiliente, reinicio, install-list, auto solo nuevo, reintentos y seguridad de rutas en pruebas. | **Hecho — 46 pruebas verdes** |
| 2. Experiencia | Bundle DSH con galería, plan, filtros, responsive, tema cyber y errores. | **Hecho — revisión UX independiente aplicada y verificada en la GUI viva** |
| 3. Instalación DSH | Bundle instalado por el gestor, habilitado y visible en la GUI actual. | **Hecho — entry active, Arsenal SnapIt visible en DSH** |
| 4. Radar real | Primer escaneo de stars autenticadas y escritura de estado/install-list. | **Hecho — 183 stars y archivos persistidos** |
| 5. Cadena real | Repo pequeño: fork, overlay, commit, push, PENDING y deploy explícito con HEAD remoto verificado. | **Hecho — mondweep/youtube-music-mcp-server** |
| 6. Operación continua | AUTO-FORGE para futuras stars; backlog no forzado; reinicio del host con plugin. | **ARMADO persistido y timer verificado; la star nueva automática está cubierta por test, no se añadió una star real a la cuenta** |
| 7. Entrega | Suite verde, README/PLAN, commit/push del proyecto, revisión UX y estado real. | **Hecho — suite 46/46, documentación y capturas; commit de entrega** |
| 8. Puesta en marcha | Dependencias, ejecución, servicio, dominio/puertos y adaptadores de UI específicos. | **Fuera de este corte; siguiente fase** |

### Definition of Done de este corte

- Suite verde sin red ni GitHub real.
- Plugin cargado en el DSH actual y galería usable desde la barra lateral.
- Estado real con stars; un error de red se ve como error, no pending.
- Fork real con overlay en commit visible y verificado; PENDING implica push correcto.
- Deploy real en VPL8 comprobado con git rev-parse HEAD, no solo con la respuesta del botón.
- Documentación que diferencia VPL4/VPL8, ig/stars, pending/instalado y código desplegado/app encendida.
- El siguiente corte comienza por la puesta en marcha supervisada de una herramienta concreta, no por prometer que todas arrancan solas.
