import { NextResponse, type NextRequest } from "next/server";
import { appDelEnlace, dondePreguntar, leerEnlace } from "@/lib/enlace-de-ruta";
import { usuarioActual } from "@/lib/sesion";

// Qué lleva dentro un enlace de Kurviger o de Google Maps: los sitios de una ruta, o un sitio suelto. Los cortos
// (kurv.gr, maps.app.goo.gl) solo dicen a qué dirección larga van y el navegador no puede mirarlo él. Solo con cuenta, y
// solo se pregunta a esos dos por un código, sin seguir la redirección ni abrir la página: todo sale de la dirección.
export async function GET(peticion: NextRequest) {
  if (!(await usuarioActual())) return NextResponse.json({ error: "Entra en tu cuenta para traer la ruta." }, { status: 401 });
  const responder = (cuerpo: object, status = 200) => NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
  let largo = (peticion.nextUrl.searchParams.get("enlace") ?? "").slice(0, 8000);
  const app = URL.canParse(largo) ? appDelEnlace(largo) : null;
  if (!app) return responder({ error: "Ese enlace no es de Kurviger ni de Google Maps. Cópialo otra vez." }, 422);
  const corto = dondePreguntar(largo);
  if (corto) {
    try {
      const r = await fetch(corto, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (r.status === 404) return responder({ error: `${app} dice que ese enlace no existe. Cópialo otra vez.` }, 404);
      largo = r.headers.get("location") ?? "";
    } catch {
      largo = "";
    }
    if (!largo) return responder({ error: `${app} no contesta ahora mismo. Prueba en un rato.` }, 502);
  }
  const leido = leerEnlace(largo);
  if (leido === "muchos") return responder({ error: "Esa ruta lleva demasiados puntos para traerla por enlace. Expórtala como GPX y súbela aquí." }, 422);
  if (!leido) {
    return responder(
      {
        error:
          app === "Kurviger"
            ? "Ese enlace no lleva los puntos de la ruta. En Kurviger, toca «Compartir» y copia el enlace, o expórtala como GPX."
            : "Ese enlace no dice dónde está cada sitio. En Google Maps, abre la ruta con sus paradas, toca «Compartir indicaciones» y copia ese enlace.",
      },
      422,
    );
  }
  return responder(leido);
}
