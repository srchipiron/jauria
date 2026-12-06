import { NextResponse } from "next/server";
import { COOKIE_APK } from "@/lib/apk";

// La app de Android arranca aquí (`/app?apk=<número>`, movil/android): se apunta qué versión de la app tiene este móvil
// (para avisar si hay una más nueva, components/actualizar-app.tsx) y se sigue a la portada, que lleva a tu club.
export function GET(peticion: Request) {
  const url = new URL(peticion.url);
  const numero = url.searchParams.get("apk") ?? "";
  const respuesta = NextResponse.redirect(new URL("/", url));
  if (/^\d{1,7}$/.test(numero)) {
    respuesta.cookies.set(COOKIE_APK, numero, { path: "/", maxAge: 365 * 24 * 3600, sameSite: "lax", secure: url.protocol === "https:" });
  }
  return respuesta;
}
