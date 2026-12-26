import { NextResponse, type NextRequest } from "next/server";
import { codigoCorto, leerEnlaceDeKurviger } from "@/lib/enlace-de-kurviger";
import { usuarioActual } from "@/lib/sesion";

// A dónde lleva un enlace corto de Kurviger (kurv.gr/…): el navegador no puede mirarlo él. Solo con cuenta, y solo se
// pregunta a kurv.gr por un código, sin seguir la redirección: de la dirección larga salen los puntos.
export async function GET(peticion: NextRequest) {
  if (!(await usuarioActual())) return NextResponse.json({ error: "Entra en tu cuenta para traer la ruta." }, { status: 401 });
  const responder = (cuerpo: object, status = 200) => NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
  let largo = (peticion.nextUrl.searchParams.get("enlace") ?? "").slice(0, 8000);
  if (!URL.canParse(largo)) return responder({ error: "Eso no es un enlace. Cópialo otra vez de Kurviger." }, 422);
  try {
    const codigo = codigoCorto(new URL(largo));
    if (codigo) {
      const r = await fetch(`https://kurv.gr/${codigo}`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (r.status === 404) return responder({ error: "Kurviger dice que ese enlace no existe. Cópialo otra vez." }, 404);
      largo = r.headers.get("location") ?? "";
      if (!largo) return responder({ error: "Kurviger no contesta ahora mismo. Prueba en un rato." }, 502);
    }
  } catch {
    return responder({ error: "Kurviger no contesta ahora mismo. Prueba en un rato." }, 502);
  }
  const ruta = leerEnlaceDeKurviger(largo);
  if (ruta === "muchos") return responder({ error: "Esa ruta lleva demasiados puntos para traerla por enlace. Expórtala como GPX y súbela aquí." }, 422);
  if (!ruta) return responder({ error: "Ese enlace no lleva los puntos de la ruta. En Kurviger, toca «Compartir» y copia el enlace, o expórtala como GPX." }, 422);
  return responder(ruta);
}
