# SnapIt Arsenal · workspace persistente en Kasm (VPL2)

Esta es la segunda mitad del flujo de SnapIt Forge: el repositorio no se queda como un checkout en VPL8, sino que se abre como un **escritorio operativo ciber-hacker dentro de Kasm Workspaces 1.19.0**, con el fork firmado de TwinDesk ya compilado y listo para lanzar. La consola, la galería de herramientas y el runtime viven en el mismo workspace persistente.

## Resultado operativo

- **Servidor:** Kasm Workspaces 1.19.0 en la VM `kasm-vpl2` (VMID 1056) de VPL2, `root@192.168.20.42`. Es una VM dedicada Ubuntu 24.04; no reemplaza ni reinicia el host Proxmox ni FastAPI-DLS.
- **Workspace:** imagen Docker personalizada `snapit-arsenal:1.19.0`, nombre visible **SnapIt Arsenal**, registrada en Kasm con ID `a42568c68b1b4f2793bed0982b8ab027`.
- **Repositorio instalado:** fork `alxTools/TwinDesk`, commit exacto `4798395dd29c244ddacc0d00c7a8ae5a43807d35`. Upstream `InukaAsith/TwinDesk` no se tocó.
- **Perfil persistente:** Kasm monta `/mnt/kasm-profiles/{username}` sobre `/home/kasm-user`. El código de la imagen queda versionado; los archivos del escritorio, ajustes y documentos del usuario sobreviven al reinicio de la sesión.
- **Aislamiento:** acceso de Kasm por HTTPS en la LAN `https://192.168.20.42/` (certificado autofirmado). Las credenciales generadas por Kasm viven solo en `/root/kasm-vpl2-credentials.txt` dentro de VPL2, con permisos restringidos; no están en Git ni en el frontend.

## La experiencia del workspace

1. Al iniciar una sesión Kasm, el hook oficial `/dockerstartup/custom_startup.sh` espera el escritorio y abre a pantalla completa **SnapIt Arsenal**.
2. La portada muestra el origen `alxTools/TwinDesk`, el commit firmado, el radar orbital y la cadena STAR → FORK → COMMIT → PENDING → KASM.
3. **ABRIR TWINDESK / LANZAR APP** ejecuta TwinDesk desde el commit fijado y actualiza el estado visible con el PID real. El botón es idempotente si el proceso sigue vivo.
4. **TERMINAL** abre `xfce4-terminal` en `/opt/snapit/arsenal/forks/TwinDesk`, dentro de la misma sesión de escritorio.
5. **VER FORK**, **COMMIT**, **ABRIR REPO** abren el fork, el commit y la carpeta local mediante el shell del escritorio.

El tablero es una app Electron local y pequeña (`main.cjs`, `preload.cjs`, `ui/`). El renderer no recibe Node ni Electron: usa un API estrecho expuesto con `contextBridge`. La estética usa la misma paleta ácido/negro, tipografía mono, radar y grilla del panel Forge de DSH, pero aquí el fondo es una sesión real de Kasm, no un iframe.

## Archivos

| Archivo | Función |
| --- | --- |
| `Dockerfile` | Instala dependencias del desktop, fija el commit del fork, compila los helpers nativos y empaqueta el tablero. |
| `manifest.json` | Metadatos exhibidos por la UI. El commit y la versión 3.4.1 son datos reales del fork. |
| `main.cjs` / `preload.cjs` | Proceso principal Electron + puente IPC restringido (lanzar TwinDesk, abrir terminal, enlaces y carpeta). |
| `ui/index.html`, `ui/style.css`, `ui/app.js` | Tablero SnapIt Arsenal; sin dependencias externas ni peticiones de red. |
| `scripts/kasm-custom-startup.sh` | Copiado a `/dockerstartup/custom_startup.sh`; arranca el tablero tras `desktop_ready`. |
| `scripts/snapit-arsenal` | Lanzador del tablero; usa el binario Electron ya instalado por TwinDesk. |
| `scripts/launch-twindesk.sh` | Arranca TwinDesk real desde `/opt/snapit/arsenal/forks/TwinDesk/linux`. |
| `scripts/operator-shell.sh` | Wrapper ejecutable de `TERMINAL`: imprime el banner SnapIt y el path del fork, y abre `bash -i` interactivo. |
| `brand/` | Icono, wallpaper SVG y lanzador `.desktop`. |
| `test/arsenal.test.mjs` | Comprobaciones de pin de commit, bridge seguro, assets y Dockerfile. |

## Construcción y despliegue

La imagen se construye en la VM Kasm, no en el host VPL2 ni en DSH. Desde el repo local, subir el contexto (el `scp` directo de este host falló; se usó un tar.gz en base64 vía `vmExec`):

```powershell
tar -czf $env:TEMP\kasm-arsenal-build.tgz -C G:\AI_DEV\snapit-task\deploy kasm-arsenal
# transferir/descomprimir en /root/kasm-arsenal-build de root@192.168.20.42
```

```sh
cd /root/kasm-arsenal-build
DOCKER_BUILDKIT=0 docker build -t snapit-arsenal:1.19.0 .
```

El Dockerfile falla si el checkout no es el commit o fork exactos, si Electron no está presente o si alguno de los cinco binarios nativos no quedó ejecutable. Si Kasm limpia imágenes base sin registrar, el build las vuelve a traer; la imagen final está asociada a `snapit-arsenal:1.19.0` en la base de Kasm.

## Registro y sesión

El registro se creó con Admin API (`/api/admin/create_image`) sobre la base del Kasm instalado. El nombre de imagen debe coincidir con el tag Docker. Para cambiar resolución/memoria se usa `update_image` y luego se lanza una sesión por el Client API. No se guardan cookies ni contraseñas en este repositorio.

## Verificación real · 25-dic-2026 (UTC)

La imagen final construida y probada es `snapit-arsenal:1.19.0`, ID `sha256:91b4b72e8146195d5870efe59dfaee54a6559b69636c31264cbf72f1455d3702`. La sesión se pidió por Client API con `persistent_profile_mode: "Enabled"` y confirmó `operational_status: "running"`, `is_persistent_profile: true`. No fue una demo estática: el escritorio, el tablero y las acciones se comprobaron dentro de la sesión real de Kasm.

- **Resolución automática:** con el script de arranque final, `xrandr` reportó `current 1680 x 1050` y `VNC-0 connected 1680x1050+0+0` sin ejecutar `xrandr` a mano. La galería completa, los controles y el footer quedaron dentro del viewport.
- **Perfil persistente:** se creó `/home/kasm-user/snapit-persistence-proof.txt` con `snapit-persist-2026-12-25-v1`; se destruyó la sesión, se pidió otra y el archivo seguía en el perfil montado `/home/kasm-profiles/admin@kasm.local`. La imagen final volvió a mostrar el marcador y el mismo estado del proyecto.
- **TwinDesk real:** al pulsar **ABRIR TWINDESK** en la imagen final arrancaron el renderer Electron del fork y `macshare-linuxhelper`; la ventana real de bienvenida de TwinDesk quedó visible y el tablero pasó a **EN EJECUCIÓN · PID 693**. La versión mostrada por el fork es 3.4.1; no se modificó upstream.
- **TERMINAL:** la primera prueba viva detectó un bug de quoting en `xfce4-terminal --command`; se corrigió con `scripts/operator-shell.sh` y se reconstruyó la imagen. En la prueba final se abrió `xfce4-terminal` con `bash -i`, banner **SNAPIT // OPERADOR TERMINAL** y prompt dentro de `/opt/snapit/arsenal/forks/TwinDesk`.
- **Suite:** `npm test --prefix deploy/kasm-arsenal` → **7 pruebas aprobadas**. Las capturas de abajo son de la sesión final en VPL2; no se aplicaron cambios de GPU ni de VPL8.

![SnapIt Arsenal abierto en Kasm tras lanzar TwinDesk, con estado EN EJECUCIÓN](docs/kasm-arsenal-live.png)

![Ventana real de TwinDesk ejecutándose dentro del workspace Kasm](docs/kasm-twindesk-running.png)

![Terminal del operador abierta desde el tablero con banner SnapIt y prompt del fork](docs/kasm-operator-terminal.png)

## Límites y seguridad

- Este corte materializa un workspace real para **TwinDesk**, el fork ya desplegado por el Forge. La conversión automática de cualquier otro repo en su propio workspace Kasm aún requiere una receta de build por app; no se afirma que cualquier instalación arbitraria ya sea mágicamente compatible.
- TwinDesk es una app Electron de escritorio. Se ejecuta dentro de la VM con Xvfb/KasmVNC; no se probó conectividad de escritorio remoto WiFi/pantalla ni se tocaron los drivers de GPU del host.
- La evaluación de vGPU está documentada en [VGPU-EVALUATION.md](VGPU-EVALUATION.md): NVIDIA retiró P4/P40 en vGPU 17.0, la rama 16.x (única para Pascal) está EOL y PVE 9.3.1 no la soporta; el P4 además usa este driver para `whisper`. No se aplicaron patches ni drivers modificados, no se interrumpió la P4 y no se tocó el P40 de VPL8. Kasm sigue con renderizado software.
- Los botones de enlace externo dependen de que el navegador predeterminado del escritorio Kasm esté instalado. Los botones Terminal y TwinDesk no dependen de eso.
- La primera prueba corresponde a VPL2. Pasar el servicio a VPL8 es un despliegue adicional que solo debe hacerse tras verificar esta base; no se cambió VPL8 en este bloque.