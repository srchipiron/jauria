#!/usr/bin/env bash
# Prueba la APK de pruebas en un emulador de Android (lo lanza .github/workflows/apk.yml, dentro de
# android-emulator-runner). Instala la app, le da los permisos, pone una ubicación simulada, la abre y comprueba desde
# la propia página de la app (por DevTools) que la web recibe la ubicación y los avisos, y que nada se cuelga.
# Lo que deja (capturas y registros) va a $SALIDA_PRUEBA. Sale con error y una línea clara si algo falla.
# Uso: probar.sh <ruta de jauria.apk>
set -uo pipefail
APK="$1"
ID="club.jauria.pruebas"
SALIDA="${SALIDA_PRUEBA:-$PWD/prueba-apk}"
mkdir -p "$SALIDA"
AQUI="$(cd "$(dirname "$0")" && pwd)"

captura() { adb exec-out screencap -p > "$SALIDA/$1.png" 2>/dev/null || true; }
fallo() {
  echo "::error::$1"
  captura "fallo"
  adb logcat -d > "$SALIDA/logcat.txt" 2>/dev/null || true
  adb logcat -b crash -d > "$SALIDA/cuelgues.txt" 2>/dev/null || true
  exit 1
}
# Ubicación simulada: Berja (Almería), para reconocerla al leerla. Varias veces: el GPS del emulador tarda en tomarla.
simular() { for i in 1 2 3; do adb emu geo fix -2.8467 36.8466 100 > /dev/null; sleep 1; done; }
# Mientras la página pide la ubicación, el GPS falso tiene que seguir mandando posiciones: con `maximumAge: 0` la app
# espera una nueva, y si el emulador solo la recibió antes, la petición se agota («Timeout expired», código 3). Así falló
# en desarrollo el 8/12/2026 (run 47978441079) aunque la APK estaba bien; en las ejecuciones verdes llegó de chiripa.
GPS=""
gps_sin_parar() { ( while true; do adb emu geo fix -2.8467 36.8466 100 > /dev/null 2>&1; sleep 2; done ) & GPS=$!; }
parar_gps() { [ -n "$GPS" ] && kill "$GPS" 2> /dev/null; GPS=""; }
trap parar_gps EXIT

adb wait-for-device
echo "Android $(adb shell getprop ro.build.version.release)"
adb shell pm list packages | grep -q "com.android.chrome" || fallo "El emulador no trae Chrome: la app necesita Chrome para abrir Jauría."
echo "Chrome: $(adb shell dumpsys package com.android.chrome | grep -m1 versionName | tr -d ' ')"

# Sin la bienvenida de Chrome (lee este fichero porque es la «app de depuración»).
adb shell am set-debug-app --persistent com.android.chrome
adb shell "echo '_ --disable-fre --no-default-browser-check --no-first-run --disable-signin-promo' > /data/local/tmp/chrome-command-line"
adb shell am force-stop com.android.chrome
# Navegación con tres botones (no con gestos): así la barra de abajo se ve entera y barras.mjs mira su color de verdad.
adb shell cmd overlay enable com.android.internal.systemui.navbar.threebutton || true
# Que Google Play no se ponga a actualizar cosas durante la prueba (reinicia Play Services y con él a Chrome).
adb shell pm disable-user --user 0 com.android.vending > /dev/null 2>&1 || true

adb install -r "$APK" || fallo "No se ha podido instalar la APK."
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do
  adb shell pm grant "$ID" "android.permission.$p" || fallo "No se ha podido dar el permiso $p a la app."
done
simular
adb logcat -c

adb shell am start -W -n "$ID/com.google.androidbrowserhelper.trusted.LauncherActivity" || fallo "La app no arranca."
sleep 20
simular
captura "1-abierta"

adb forward tcp:9222 localabstract:chrome_devtools_remote > /dev/null || fallo "No se llega a Chrome por DevTools."
gps_sin_parar
# Dos intentos: en el emulador, Google Play Services a veces se reinicia en los primeros minutos y se lleva a Chrome
# por delante. Si el primero falla, se cierra la app, se abre otra vez y se comprueba todo de nuevo (no se salta nada).
if ! node "$AQUI/probar.mjs" "$SALIDA"; then
  captura "2-primer-intento"
  echo "::warning::El primer intento no ha pasado; se abre la app otra vez y se repite la comprobación entera."
  adb shell am force-stop "$ID"
  adb shell am force-stop com.android.chrome
  sleep 10
  simular
  adb shell am start -W -n "$ID/com.google.androidbrowserhelper.trusted.LauncherActivity" > /dev/null || fallo "La app no arranca."
  sleep 20
  simular
  adb forward tcp:9222 localabstract:chrome_devtools_remote > /dev/null || fallo "No se llega a Chrome por DevTools."
  if ! node "$AQUI/probar.mjs" "$SALIDA"; then
    captura "2-comprobacion"
    fallo "La página de la app no ha pasado la comprobación (mira arriba qué)."
  fi
fi
captura "2-comprobada"

# El enlace que abre «Compartir con el móvil bloqueado», con un pase falso: no debe colgarse.
adb shell am start -W -a android.intent.action.VIEW -d "$ID://ubicacion?pase=prueba-falsa" > /dev/null || fallo "El enlace de la ubicación no abre la app."
sleep 8
captura "3-pase-falso"
# Las barras de Android (arriba y abajo) en claro y en oscuro: se abre la app de nuevo con cada tema y se captura.
# Sin barra de navegación en el emulador, el color de abajo sería el de la página y no probaría nada.
adb shell dumpsys window windows | grep -q "NavigationBar0" || fallo "El emulador no enseña la barra de navegación de abajo: la prueba de colores no valdría (mira qemu.hw.mainkeys en apk.yml)."
for modo in no yes; do
  adb shell cmd uimode night "$modo" > /dev/null
  adb shell am force-stop "$ID"
  adb shell am start -W -n "$ID/com.google.androidbrowserhelper.trusted.LauncherActivity" > /dev/null || fallo "La app no arranca con el tema cambiado."
  sleep 15
  if [ "$modo" = no ]; then nombre="4-tema-claro"; color="#F4F0EA"; else nombre="5-tema-oscuro"; color="#0B0908"; fi
  captura "$nombre"
  node "$AQUI/barras.mjs" "$SALIDA/$nombre.png" "$color" || fallo "Las barras de Android no van del color de la página en $nombre (mira la captura)."
done

adb logcat -d > "$SALIDA/logcat.txt"
adb logcat -b crash -d > "$SALIDA/cuelgues.txt"
if grep -q "club.jauria" "$SALIDA/cuelgues.txt"; then
  cat "$SALIDA/cuelgues.txt"
  fallo "La app se ha colgado durante la prueba (ver cuelgues.txt)."
fi
echo "La APK pasa la prueba en el emulador."
