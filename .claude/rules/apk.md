---
paths:
  - "movil/**"
  - "lib/apk.ts"
  - "public/descargas/**"
  - ".github/workflows/apk.yml"
---

# Al tocar la app de Android

Todo está en `docs/APK.md`: leer su apartado antes de cambiar nada.

- La montan las máquinas de GitHub (`apk.yml`) al cambiar `movil/android`, y suben ellas las APK a la rama. No se montan a
  mano ni se editan `public/descargas` y `assetlinks.json`. Después, `git pull` antes de seguir.
- No se da por buena sin el paso del emulador en verde (`movil/android/prueba/probar.sh`).
- Permiso que declare la APK y que la web también pida (ubicación, avisos, cámara, micro): su manejador en
  `DelegationService` y su comprobación en `probar.sh`. La 0.73.0 salió con «Estoy aquí» roto por esto.
- La firma no cambia nunca: no borrar `apk_almacen` ni `apk_clave` de la caja fuerte de pruebas.
