import { aligerar, kilometros, nombreDeGpx, puntosDeGpx } from "@/lib/gpx";

// Lo que llega al compartir con Jauría desde otra app del móvil (Kurviger, Calimoto, Wikiloc… o el gestor de ficheros):
// `share_target` del manifiesto (app/manifest.ts). Android lo manda aquí como un formulario con el GPX. No hace falta
// sesión: solo se lee el trazado y se le devuelve al móvil, que lo guarda en la pestaña (`sessionStorage`) y abre
// «Crear salida con esta ruta». En el servidor no se guarda nada.

/** Un GPX de un día entero de moto con todos sus puntos no llega ni a 5 MB. */
const TOPE = 8 * 1024 * 1024;

export async function POST(peticion: Request) {
  let datos: FormData;
  try {
    datos = await peticion.formData();
  } catch {
    return abrir({ error: "No ha llegado nada que se pueda leer." });
  }
  const titulo = String(datos.get("titulo") ?? "").trim();
  const texto = String(datos.get("texto") ?? "").trim();
  const enlace = String(datos.get("enlace") ?? "").trim() || /https:\/\/\S+/.exec(texto)?.[0] || "";
  const fichero = datos.getAll("gpx").find((f): f is File => typeof f === "object" && f !== null && "text" in f);

  if (!fichero) {
    // Algunas apps comparten un enlace en vez del fichero: los de Kurviger y Google Maps se dibujan (components/mapa-de-la-salida.tsx) y los
    // demás se guardan como «enlace a la ruta».
    return abrir(enlace ? { enlace: enlace.slice(0, 8000), nombre: titulo.slice(0, 120) || null } : { error: "No ha llegado ningún fichero GPX." });
  }
  if (fichero.size > TOPE) return abrir({ error: "El fichero es demasiado grande para ser una ruta (más de 8 MB)." });
  const xml = await fichero.text();
  const puntos = puntosDeGpx(xml);
  if (puntos.length < 2) return abrir({ error: "Ese fichero no trae una ruta. Exporta la ruta como GPX y vuelve a compartirla." });
  const ruta = aligerar(puntos);
  const nombre = nombreDeGpx(xml) ?? (titulo || fichero.name.replace(/\.gpx$/i, "").replace(/[_-]+/g, " ").trim() || null);
  return abrir({ ruta, nombre: nombre?.slice(0, 120) ?? null, km: kilometros(ruta), enlace: enlace.slice(0, 500) || null });
}

// Si alguien abre la dirección a mano, a la pantalla de crear con ruta.
export function GET(peticion: Request) {
  return Response.redirect(new URL("/compartir-ruta", peticion.url), 303);
}

/** Una página mínima que deja la ruta en la pestaña y abre la pantalla de crear la salida. */
function abrir(contenido: object) {
  // JSON dentro de <script>: cada «<» como < para que nada pueda cerrar la etiqueta.
  const json = JSON.stringify(contenido).replace(/</g, "\\u003c");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Abriendo la ruta…</title><meta name="robots" content="noindex"></head><body style="background:#0c0a09;color:#f5f5f4;font-family:sans-serif;padding:2rem">Abriendo la ruta…<script>try{sessionStorage.setItem("jauria:ruta-compartida",${JSON.stringify(json)})}catch(e){}location.replace("/compartir-ruta")</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
