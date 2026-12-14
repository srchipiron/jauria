// Se conecta por DevTools a la página que abre la app en el emulador (probar.sh hace el `adb forward`) y comprueba,
// desde dentro de la propia página: que es la app a pantalla completa (Android ha verificado assetlinks), que la web
// recibe la ubicación (Chrome se la pide a la app: DelegationService) y que los avisos están permitidos. Sin
// dependencias: CDP a pelo con el WebSocket de Node.
import { writeFileSync } from "node:fs";

const salida = process.argv[2] ?? ".";
const BASE = "http://127.0.0.1:9222";
const SITIO = "https://pruebas.jauria.club";

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function pagina() {
  for (let i = 0; i < 40; i++) {
    try {
      const lista = await (await fetch(`${BASE}/json/list`)).json();
      const p = lista.find((t) => t.type === "page" && t.url.startsWith(SITIO) && t.webSocketDebuggerUrl);
      if (p) return p;
      if (i % 5 === 0) console.log("Páginas abiertas:", lista.map((t) => `${t.type} ${t.url}`).join(" | ") || "ninguna");
    } catch (e) {
      if (i % 5 === 0) console.log("DevTools aún no contesta:", e.message);
    }
    await espera(3000);
  }
  throw new Error(`No aparece ninguna página de ${SITIO} en Chrome: la app no ha abierto Jauría.`);
}

function cdp(url) {
  const ws = new WebSocket(url);
  let n = 0;
  const pendientes = new Map();
  // Si Chrome se cierra (en el emulador pasa si Google Play Services se reinicia), lo pendiente falla con un motivo
  // claro en vez de dejar a Node esperando para siempre.
  ws.onclose = () => {
    for (const [, r] of pendientes) r({ error: { message: "Chrome ha cerrado la página de la app" } });
    pendientes.clear();
  };
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pendientes.has(d.id)) {
      pendientes.get(d.id)(d);
      pendientes.delete(d.id);
    }
  };
  const listo = new Promise((r, f) => {
    ws.onopen = r;
    ws.onerror = () => f(new Error("No se ha podido abrir DevTools de la página."));
  });
  return {
    listo,
    cerrar: () => ws.close(),
    async evaluar(expr) {
      const id = ++n;
      ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true } }));
      const d = await new Promise((r) => pendientes.set(id, r));
      if (d.error) throw new Error(d.error.message);
      if (d.result.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description ?? "error en la página");
      return d.result.result.value;
    },
  };
}

try {
const p = await pagina();
console.log("Página de la app:", p.url);
const c = cdp(p.webSocketDebuggerUrl);
await c.listo;
await c.evaluar(`new Promise((r) => document.readyState === "complete" ? r() : addEventListener("load", () => r()))`);

// Chrome tarda un poco en preguntar a la app qué permisos tiene la primera vez tras instalarla: hasta 20 s.
await c.evaluar(`(async () => { for (let i = 0; i < 20 && Notification.permission !== "granted"; i++) await new Promise((r) => setTimeout(r, 1000)); })()`);
const datos = await c.evaluar(`(async () => ({
  url: location.href,
  referrer: document.referrer,
  pantallaCompleta: matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches,
  modo: ["fullscreen", "standalone", "minimal-ui", "browser"].find((m) => matchMedia("(display-mode: " + m + ")").matches),
  avisos: typeof Notification === "undefined" ? "sin Notification" : Notification.permission,
  permisoUbicacion: (await navigator.permissions.query({ name: "geolocation" })).state,
  navegador: navigator.userAgent,
}))()`);
console.log("Lo que ve la página:", JSON.stringify(datos, null, 2));

let ubicacion = null;
for (let intento = 1; intento <= 3 && !ubicacion?.ok; intento++) {
  ubicacion = await c.evaluar(`new Promise((r) => navigator.geolocation.getCurrentPosition(
    (p) => r({ ok: true, lat: p.coords.latitude, lon: p.coords.longitude, precision: p.coords.accuracy }),
    (e) => r({ ok: false, codigo: e.code, mensaje: e.message }),
    { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 }))`);
  console.log(`Ubicación (intento ${intento}):`, JSON.stringify(ubicacion));
}
c.cerrar();
writeFileSync(`${salida}/pagina.json`, JSON.stringify({ ...datos, ubicacion }, null, 2));

const fallos = [];
if (!datos.pantallaCompleta) fallos.push(`La app no va a pantalla completa (modo «${datos.modo}»): Android no ha verificado la app con assetlinks.json y sale la barra de dirección.`);
// El fallo de la 0.73.0 era el permiso: Chrome lo pasaba a la app y nadie lo atendía (denegado, código 1). Eso es lo que
// pone la prueba en rojo. Si el permiso está concedido pero el GPS del emulador no da posición a tiempo (código 3), es
// el emulador, no la app: pasó en desarrollo el 8/12/2026 y en la ejecución «verde» hubo tres así antes de acertar.
if (datos.permisoUbicacion !== "granted") fallos.push(`La página no tiene permiso de ubicación dentro de la app («${datos.permisoUbicacion}»): como en la 0.73.0, «Estoy aquí» no funcionaría.`);
else if (!ubicacion?.ok && ubicacion?.codigo !== 3) fallos.push(`La web no recibe la ubicación dentro de la app (${ubicacion?.mensaje ?? "sin respuesta"}): como en la 0.73.0, «Estoy aquí» no funcionaría.`);
else if (!ubicacion?.ok) console.log("::warning::El permiso de ubicación llega a la página, pero el GPS del emulador no ha dado posición a tiempo. No es la app; si pasa siempre, mira el emulador.");
else if (Math.abs(ubicacion.lat - 36.8466) > 0.05 || Math.abs(ubicacion.lon + 2.8467) > 0.05) fallos.push(`La ubicación que llega no es la simulada (${ubicacion.lat}, ${ubicacion.lon}).`);
if (datos.avisos !== "granted") fallos.push(`Los avisos no están permitidos en la página («${datos.avisos}») aunque la app tiene el permiso: Chrome no se lo pide bien a la app.`);
for (const f of fallos) console.log(`::error::${f}`);
if (fallos.length) process.exit(1);
console.log(`Bien: pantalla completa, la página tiene permiso de ubicación${ubicacion?.ok ? " y la recibe" : ""} y los avisos están permitidos.`);
} catch (e) {
  console.log(`::error::No se ha podido comprobar la página: ${e.message}`);
  process.exit(1);
}
