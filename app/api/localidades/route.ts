import { NextResponse, type NextRequest } from "next/server";
import { buscarLocalidades } from "@/lib/localidades";

// El buscador de pueblos y ciudades de «Crea tu club o grupo»: `?q=garr` → [{ nombre, provincia, lat, lon }].
// Es igual para todos: se guarda en la caché un día.
export function GET(peticion: NextRequest) {
  const q = (peticion.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  return NextResponse.json(buscarLocalidades(q), { headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
}
