# Evaluación vGPU para Tesla P4/P40 — VPL2 · 25-dic-2026

## Decisión

**No se aplicó vGPU. La ruta no es viable en la configuración actual de VPL2 sin degradar/rehacer el host.** El workspace SnapIt Arsenal queda operativo con renderizado de software. No se modificó el driver del host ni el P40 de VPL8; tampoco se extendió el despliegue a VPL8 porque la condición previa («vGPU verificado en VPL2») no se cumplió.

## Lo que se observó en VPL2 (solo lectura)

- `pve-manager 9.3.1`, kernel `7.0.14-34-pve`, Tesla P4 `[10de:1bb3]`, driver **580.178.04**.
- La P4 está en uso por `whisper`: PID 1628, `/mnt/anti-ai-backups/whisper-p4/venv/bin/python`, **906 MiB** de VRAM. El total es 7680 MiB. Cargar otro driver obliga a detener ese consumidor y reiniciar.
- `/usr/bin/pve-nvidia-vgpu-helper` versión 0.3.1 ya estaba instalado. Solo instala dependencias/blacklista nouveau; **no incluye el NVIDIA Virtual GPU Manager**.
- Los módulos cargados son los del driver común (`nvidia`, `nvidia_uvm`, `nvidia_drm`, `nvidia_modeset`). No están `nvidia-vgpud`/`nvidia-vgpu-mgr` y `41:00.0` no expone `mdev_supported_types`. Por tanto no existe todavía un vGPU que asignar a Kasm.
- El único instalador en `/root` es el driver común `NVIDIA-Linux-x86_64-580.178.04.run`. La VM Kasm actual no tiene GPU asignada.

## Evidencia de compatibilidad

1. **NVIDIA retiró la P4 y la P40 en vGPU 17.0.** Las notas oficiales de vGPU 17.0 listan Tesla P4, P6, P40, P100 y otros bajo «Feature Support Withdrawn in Release 17.0». Las Pascal solo están contempladas por la rama anterior: [NVIDIA vGPU 17.0 — What’s New](https://archive.docs.nvidia.com/vgpu/17.0/whats-new-vgpu/index.html).
2. **La rama que soporta Pascal es 16.x y ya terminó su soporte.** La matriz oficial [NVIDIA vGPU Software 16 Releases](https://docs.nvidia.com/vgpu/driver-versions/vgpu-16.html) marca: «Branch status: Long-Term Support Branch EOL from July 2026». Su última entrada es **16.14**, host driver Linux **535.309.01**. La ruta Pascal del tutorial de PolloLoco coincide: 16.9 → 535.230.02, con la advertencia «USE THIS IF YOU ARE ON PASCAL OR OLDER» en el [README](https://gitlab.com/polloloco/vgpu-proxmox/-/raw/master/README.md).
3. **La matriz oficial de Proxmox no ofrece esa rama en PVE 9.3.1.** La tabla de [NVIDIA vGPU on Proxmox VE](https://pve.proxmox.com/wiki/NVIDIA_vGPU_on_Proxmox_VE) prueba en `9.3.1` las ramas **19.8, 20.4 y 21.1** con kernels 7.0.14-30/7.3.6-1 y drivers 580.196.09/595.112.08/620.70.04. No incluye 16.x. El propio tutorial de PolloLoco se refiere a PVE 8.3; está orientado a PVE8.x, no a este kernel 7.0.
4. **El gist de FastAPI-DLS aportado no es una receta para Pascal.** Describe vGPU 18.3 / PVE 8.4.1 para RTX A4000/A5000/A6000 y driver 570.158.02. Son GPUs Ampere distintas de las Tesla P4/P40 y esa guía no cubre Pascal. FastAPI-DLS aporta la parte de licenciamiento que pediste para test; no reemplaza el driver anfitrión ni crea dispositivos `mdev`, y no resuelve esta incompatibilidad.

## Consecuencia

P4 y P40 necesitan vGPU 16.x; VPL2 corre PVE 9.3.1 / kernel 7.0 con un driver 580 que no es vGPU Manager. Para intentar vGPU habría que cambiar el driver del anfitrión por una rama antigua sin soporte, comprobar si compila en kernel 7.0 (la matriz oficial no lo valida), probablemente degradar el host y reiniciarlo, y además disponer de una licencia/driver vGPU compatible. Eso interrumpiría `whisper` en la P4. No es un cambio seguro ni justificado para dejar Kasm operativo, que ya funciona con software.

**En VPL8** el P40 sigue en el host de producción con 22383 MiB / 23040 MiB en uso (lectura del 25-dic-2026). No se reinició, no se detuvo ninguna carga ni se tocó su driver. No se extendió nada a VPL8.

## Cuándo reconsiderar

- Revisar solo un nodo de laboratorio aislado con PVE8/kernel soportado y NVIDIA vGPU 16.x con entitlement vigente; idealmente una GPU soportada por una rama actual (19.8+ en PVE9.3.1) y una ventana de mantenimiento aprobada.
- Separar el soporte de vGPU del backlog de SnapIt y no bloquear el uso diario de Kasm: el tablero, TwinDesk y la terminal ya fueron verificados en VPL2.
- Si más adelante se pretende reutilizar el P40 de VPL8, primero debe existir un resultado vGPU verificado en VPL2 y una decisión explícita sobre una ventana de mantenimiento del servicio de producción.