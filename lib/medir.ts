// Métricas de uso propias (sin servicios de fuera): qué pantallas se abren y cuánto tardan, errores y cuánto se usan
// la radio y la ubicación. Nunca mensajes, fotos ni posiciones. Se puede usar desde cualquier componente de pantalla:
// en el servidor no hace nada.
//
// Los eventos se juntan aquí y `components/medidor.tsx` los manda cada ~10 s (y al esconder la app) a `/api/metricas`.

export type TipoMetrica = "vista" | "accion" | "error" | "rendimiento";

export type EventoMetrica = {
  tipo: TipoMetrica;
  nombre: string;
  duracion_ms?: number;
  detalle?: string;
  /** Dirección del club (`demo`): la base de datos la convierte en su id si existe. */
  club?: string;
  version?: string;
  dispositivo?: string;
};

/** Si vale «1», este móvil no manda nada (el interruptor «Ayudar a mejorar Jauría» de Perfil). */
export const CLAVE_SIN_MEDIR = "jauria:sin-medir";
/** En el ordenador de desarrollo no se manda nada salvo que esto valga «1» (lo usan las pruebas). */
export const CLAVE_MEDIR_EN_LOCAL = "jauria:medir-en-local";

const TOPE_COLA = 200;
const POR_ENVIO = 20;

const cola: EventoMetrica[] = [];
const ajustes = { version: "", local: false, dispositivo: "" };

function leer(clave: string) {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}

/** Lo llama el medidor al arrancar con la versión de la app y si se está en el ordenador de desarrollo. */
export function configurarMedidor(opciones: { version: string; local: boolean }) {
  ajustes.version = opciones.version;
  ajustes.local = opciones.local;
  ajustes.dispositivo = dispositivo();
}

/** ¿Se puede medir en este móvil? (no lo ha apagado y no es el ordenador de desarrollo, salvo para las pruebas). */
export function medirActivo() {
  if (typeof window === "undefined") return false;
  if (leer(CLAVE_SIN_MEDIR) === "1") return false;
  if (ajustes.local && leer(CLAVE_MEDIR_EN_LOCAL) !== "1") return false;
  return true;
}

/** `movil-android`, `movil-ios` u `ordenador`, con `-instalada` si se usa como app instalada. */
export function dispositivo() {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  let tipo = "ordenador";
  if (/Android/i.test(ua)) tipo = "movil-android";
  else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) tipo = "movil-ios";
  const instalada =
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return instalada ? `${tipo}-instalada` : tipo;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un trozo de dirección que es un id, un número o un enlace secreto. */
function esId(trozo: string) {
  return (
    UUID.test(trozo) ||
    /^\d+$/.test(trozo) ||
    /^[0-9a-f]{16,}$/i.test(trozo) ||
    (trozo.length >= 20 && /\d/.test(trozo) && /^[A-Za-z0-9_-]+$/.test(trozo))
  );
}

/**
 * La dirección sin ids ni enlaces secretos: `/c/demo/salidas/3f…` → `/c/:club/salidas/:id`. La dirección del club
 * va aparte (`club`), para saber de qué club es sin mezclarla en el nombre de la pantalla.
 */
export function normalizarRuta(ruta: string): { ruta: string; club?: string } {
  const trozos = ruta.split("?")[0]!.split("#")[0]!.split("/").filter(Boolean);
  let club: string | undefined;
  const limpios = trozos.map((t, i) => {
    if (i === 1 && trozos[0] === "c") {
      club = t;
      return ":club";
    }
    return esId(t) ? ":id" : t;
  });
  return { ruta: `/${limpios.join("/")}`.slice(0, 120), club };
}

/** Un texto de error sin direcciones ni cosas que parezcan claves. */
export function limpiarTexto(texto: string, largo = 300) {
  return texto
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .replace(/[A-Za-z0-9_-]{32,}/g, ":id")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .slice(0, largo);
}

/** Pone un evento en la cola (con la versión, el dispositivo y el club de la pantalla en que se está). */
export function anotar(evento: EventoMetrica) {
  if (typeof window === "undefined" || !medirActivo()) return;
  if (cola.length >= TOPE_COLA) return;
  const club = evento.club ?? normalizarRuta(window.location.pathname).club;
  cola.push({
    ...evento,
    nombre: evento.nombre.slice(0, 120),
    detalle: evento.detalle?.slice(0, 500),
    club,
    version: ajustes.version || undefined,
    dispositivo: ajustes.dispositivo || dispositivo() || undefined,
  });
}

/** Apunta que se ha usado algo (`radio_hablar`, `ubicacion_compartir`…). El detalle nunca lleva datos personales. */
export function medir(nombre: string, detalle?: string) {
  anotar({ tipo: "accion", nombre, detalle: detalle ? limpiarTexto(detalle, 500) : undefined });
}

/** Manda lo que haya en la cola. Con `sendBeacon` si se puede (sobrevive a cerrar la app). */
export function vaciarCola() {
  if (typeof window === "undefined" || !cola.length) return;
  if (!medirActivo()) {
    cola.length = 0;
    return;
  }
  while (cola.length) {
    const tanda = cola.splice(0, POR_ENVIO);
    const cuerpo = JSON.stringify({ eventos: tanda });
    try {
      const enviado =
        typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/metricas", new Blob([cuerpo], { type: "application/json" }));
      if (!enviado) {
        void fetch("/api/metricas", { method: "POST", body: cuerpo, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(
          () => undefined,
        );
      }
    } catch {
      // Las métricas nunca rompen la app.
    }
  }
}
