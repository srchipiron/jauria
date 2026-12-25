import { NextResponse, type NextRequest } from "next/server";
import { pueblosCerca } from "@/lib/localidades";

// Los pueblos alrededor de un sitio, para «Proponme una vuelta»: `?lat=36.8&lon=-2.5&radio=60` → [[nombre, lat, lon, gente]].
// Igual para todos y con el sitio redondeado (la app manda un decimal, unos 10 km): se guarda en la caché un día.
export function GET(peticion: NextRequest) {
  const n = (clave: string) => Number(peticion.nextUrl.searchParams.get(clave) ?? NaN);
  const [lat, lon, radio] = [n("lat"), n("lon"), n("radio")];
  const vale = Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && radio > 0;
  return NextResponse.json(vale ? pueblosCerca(lat, lon, Math.min(radio, 200)) : [], { headers: { "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
}
