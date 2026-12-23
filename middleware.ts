import { NextResponse, type NextRequest } from "next/server";
import { actualizarSesion } from "@/lib/supabase/middleware";
import { vieneDeOtraWeb } from "@/lib/otra-web";

// Mientras no exista el sitio real, quien entra en jauria.club ve «Muy pronto» (con el botón para probarla en el sitio
// de pruebas). El mapa del sitio y robots.txt se sirven también aquí (Search Console no sigue un mapa que salta a
// otra web). Cualquier otra dirección de jauria.club lleva a la misma en pruebas, para que un enlace compartido no
// se pierda. En el sitio real (`NEXT_PUBLIC_ENTORNO=real`) no se aplica: allí jauria.club es la app.
const DIRECCIONES_EN_ESPERA = new Set(["jauria.club", "www.jauria.club"]);
const ABIERTO_EN_ESPERA = /^\/(muy-pronto|opengraph-image|robots\.txt|sitemap\.xml)/;
const PRUEBAS = "https://pruebas.jauria.club";

export async function middleware(peticion: NextRequest) {
  const anfitrionConPuerto = peticion.headers.get("x-forwarded-host") ?? peticion.headers.get("host") ?? "";
  if (vieneDeOtraWeb(peticion.method, peticion.headers.get("origin"), anfitrionConPuerto, peticion.nextUrl.pathname)) {
    return new NextResponse("Petición de otra web: no se acepta.", { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const anfitrion = (peticion.headers.get("host") ?? "").split(":")[0]!.toLowerCase();
  if (process.env.NEXT_PUBLIC_ENTORNO !== "real" && DIRECCIONES_EN_ESPERA.has(anfitrion)) {
    const { pathname, search } = peticion.nextUrl;
    if (pathname === "/") return NextResponse.rewrite(new URL("/muy-pronto", peticion.url));
    if (ABIERTO_EN_ESPERA.test(pathname)) return NextResponse.next();
    return NextResponse.redirect(`${PRUEBAS}${pathname}${search}`, 307);
  }
  // La portada guardada solo se enseña en la raíz: con su propia dirección saldría repetida en los buscadores.
  if (peticion.nextUrl.pathname === "/portada") return NextResponse.redirect(new URL("/", peticion.url), 308);
  // Para que, si hace falta entrar, después se vuelva a donde se iba (lo lee `exigirSocio`). Se pisa siempre: no vale
  // lo que mande el navegador.
  peticion.headers.set("x-jauria-ruta", peticion.nextUrl.pathname + peticion.nextUrl.search);
  return actualizarSesion(peticion);
}

export const config = {
  // Fuera: estáticos, iconos y el manifest.
  // Fuera también el ayudante del navegador (`sw.js`): se sirve tal cual.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|iconos/|descargas/|\\.well-known/|.*\\.(?:svg|png|jpg|ico|webp)$).*)"],
};
