import { NextResponse } from "next/server";
import { COOKIE_APK } from "@/lib/apk";
import { misClubes } from "@/lib/sesion";

// La app de Android arranca aquí (`/app?apk=<número>`, movil/android): se apunta qué versión de la app tiene este móvil
// (para avisar si hay una más nueva, components/actualizar-app.tsx) y se va derecho al inicio de tu club. Antes pasaba
// por la portada, que volvía a mirar la sesión y redirigía otra vez: un viaje de más en cada arranque.
export async function GET(peticion: Request) {
  const url = new URL(peticion.url);
  const numero = url.searchParams.get("apk") ?? "";
  const mios = await misClubes().catch(() => []);
  const respuesta = NextResponse.redirect(new URL(mios[0] ? `/c/${mios[0].slug}/inicio` : "/", url));
  if (/^\d{1,7}$/.test(numero)) {
    respuesta.cookies.set(COOKIE_APK, numero, { path: "/", maxAge: 365 * 24 * 3600, sameSite: "lax", secure: url.protocol === "https:" });
  }
  return respuesta;
}
