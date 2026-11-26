// La radio del grupo en otra app: qué enlaces valen (lo mismo que comprueba la base de datos, migración 52) y de qué app es.

export const ES_ENLACE_DE_RADIO =
  /^https:\/\/(call\.whatsapp\.com|zello\.com|[a-z0-9-]+\.zello\.com|t\.me|telegram\.me|discord\.gg|discord\.com|meet\.google\.com)\/\S+$/;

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
