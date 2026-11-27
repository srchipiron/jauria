// La radio del grupo en otra app: qué enlaces valen (lo mismo que comprueba la base de datos, migración 52) y de qué app
// es. Desde la migración 61 también puede ser un grupo de BT Talk (Midland), que no tiene enlace: se guarda el nombre del
// grupo y una nota, y en la salida sale un botón que abre la app.

export const ES_ENLACE_DE_RADIO =
  /^https:\/\/(call\.whatsapp\.com|zello\.com|[a-z0-9-]+\.zello\.com|t\.me|telegram\.me|discord\.gg|discord\.com|meet\.google\.com)\/\S+$/;

export type Radio =
  | { app: "enlace"; enlace: string; grupo: null; nota: null }
  | { app: "bttalk"; enlace: null; grupo: string; nota: string | null };

export const COLUMNAS_RADIO = "app, enlace, grupo, nota";

/** Lo que devuelve la base de datos, ya comprobado; null si no hay radio o no cuadra. */
export function leerRadio(fila: unknown): Radio | null {
  const f = fila as { app?: string; enlace?: string | null; grupo?: string | null; nota?: string | null } | null;
  if (!f) return null;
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
