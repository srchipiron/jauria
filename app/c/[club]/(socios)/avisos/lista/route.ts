import { clubPorSlug, misAvisos, usuarioActual } from "@/lib/sesion";
import { ES_UUID } from "@/lib/tipos";

// De aquí pide cada pantalla del socio, cada poco, lo que hay sin ver (para la campana y los números del menú).
// La pantalla manda el id del club (`?club=`) para ahorrarse buscarlo por su dirección en cada vuelta; qué avisos
// salen lo decide la base de datos (solo los de los clubes de uno).
export async function GET(peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const pedido = new URL(peticion.url).searchParams.get("club") ?? "";
  const [clubId, usuario] = await Promise.all([
    ES_UUID.test(pedido) ? pedido : clubPorSlug(slug).then((c) => c?.id ?? null),
    usuarioActual(),
  ]);
  if (!clubId || !usuario) return Response.json({ avisos: [], icono: false, pantalla: false });
  const { avisos, preferencias } = await misAvisos(clubId);
  return Response.json(
    { avisos, icono: preferencias.en_el_icono, pantalla: preferencias.en_pantalla },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
