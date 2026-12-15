// La radio del grupo en otra app: qué enlaces valen (lo mismo que comprueba la base de datos, migración 52) y de qué app
// es. Desde la migración 61 también puede ser un grupo de BT Talk (Midland), que no tiene enlace: se guarda el nombre del
// grupo y una nota, y en la salida sale un botón que abre la app.

export const ES_ENLACE_DE_RADIO =
  /^https:\/\/(call\.whatsapp\.com|zello\.com|[a-z0-9-]+\.zello\.com|t\.me|telegram\.me|discord\.gg|discord\.com|meet\.google\.com)\/\S+$/;

export type Radio =
  | { app: "enlace"; enlace: string; grupo: null; nota: null }
  | { app: "bttalk"; enlace: null; grupo: string; nota: string | null }
  // Migración 155: hablan con sus intercomunicadores emparejados entre sí; no hace falta nada y en las salidas no sale.
  | { app: "intercom"; enlace: null; grupo: null; nota: null };

export const COLUMNAS_RADIO = "app, enlace, grupo, nota";

/** Lo que devuelve la base de datos, ya comprobado; null si no hay radio o no cuadra. */
export function leerRadio(fila: unknown): Radio | null {
  const f = fila as { app?: string; enlace?: string | null; grupo?: string | null; nota?: string | null } | null;
  if (!f) return null;
  if (f.app === "intercom") return { app: "intercom", enlace: null, grupo: null, nota: null };
  if (f.app === "bttalk" && f.grupo) return { app: "bttalk", enlace: null, grupo: f.grupo, nota: f.nota ?? null };
  if (f.enlace) return { app: "enlace", enlace: f.enlace, grupo: null, nota: null };
  return null;
}

// BT Talk de Midland: en Android se abre la app (y si no la tiene, Google Play). En iPhone no hay forma segura de
// abrirla desde una web: se dice que la abran ellos.
export const BTTALK_ANDROID = "com.midlandeurope.bttalk";
export const BTTALK_PLAY = `https://play.google.com/store/apps/details?id=${BTTALK_ANDROID}`;
export const BTTALK_ABRIR_ANDROID = `intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${BTTALK_ANDROID};S.browser_fallback_url=${encodeURIComponent(BTTALK_PLAY)};end`;

export function nombreDeLaRadio(radio: Radio): string {
  if (radio.app === "intercom") return "vuestros intercomunicadores";
  return radio.app === "bttalk" ? "BT Talk" : nombreDeLaApp(radio.enlace);
}

export function nombreDeLaApp(enlace: string): string {
  const host = (() => {
    try {
      return new URL(enlace).hostname;
    } catch {
      return "";
    }
  })();
  if (host === "call.whatsapp.com") return "WhatsApp";
  if (host.endsWith("zello.com")) return "Zello";
  if (host === "t.me" || host === "telegram.me") return "Telegram";
  if (host.startsWith("discord")) return "Discord";
  if (host === "meet.google.com") return "Google Meet";
  return "la otra app";
}

// Fichero de contactos (vCard) con quien tiene BT Talk, para guardarlos de una vez en el móvil de quien crea el grupo:
// BT Talk solo deja elegir miembros entre los contactos del móvil que ya tienen la app.
const vcfTexto = (t: string) => t.replace(/[\r\n]+/g, " ").replace(/([\\,;])/g, "\\$1").trim();
export function contactosVcf(gente: { nombre: string; mote: string | null; telefono: string | null }[], club: string): string {
  return gente
    .filter((g) => (g.telefono ?? "").replace(/\D/g, "").length >= 9)
    .map((g) => {
      const cifras = g.telefono!.replace(/[^\d+]/g, "");
      const tel = cifras.startsWith("+") ? cifras : cifras.length === 9 ? `+34${cifras}` : `+${cifras}`;
      const nombre = vcfTexto(g.mote ? `${g.nombre} (${g.mote})` : g.nombre);
      return ["BEGIN:VCARD", "VERSION:3.0", `FN:${nombre}`, `N:;${nombre};;;`, `ORG:${vcfTexto(club)}`, `TEL;TYPE=CELL:${tel}`, "END:VCARD"].join("\r\n");
    })
    .join("\r\n");
}

/** Mensaje para el WhatsApp del club o grupo: qué hacer para entrar en la radio de BT Talk. */
export function mensajeInstalarBtTalk(club: string, sitio: string, slug: string): string {
  return [
    `Radio de ${club} en ruta: usamos BT Talk (de Midland), que suena por el casco y sigue con el móvil bloqueado.`,
    "",
    "1. Instala BT Talk: Android https://play.google.com/store/apps/details?id=com.midlandeurope.bttalk · iPhone: búscala en la App Store como «BT Talk».",
    "2. Regístrate con tu email y tu teléfono, y acepta los permisos de micrófono, contactos y notificaciones.",
    `3. En Jauría, en tu Perfil, marca «Tengo BT Talk» (y comprueba que tu teléfono está bien): ${sitio}/c/${slug}/perfil`,
    "4. Te llegará un aviso de BT Talk para entrar en el grupo: acéptalo.",
  ].join("\n");
}
