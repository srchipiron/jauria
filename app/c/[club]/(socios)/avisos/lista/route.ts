import { clubPorSlug, misAvisos, usuarioActual } from "@/lib/sesion";

// De aquí pide cada pantalla del socio, cada poco, lo que hay sin ver (para la campana y los números del menú).
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [club, usuario] = await Promise.all([clubPorSlug(slug), usuarioActual()]);
  if (!club || !usuario) return Response.json({ avisos: [], icono: false, pantalla: false });
  const { avisos, preferencias } = await misAvisos(club.id);
  return Response.json(
    { avisos, icono: preferencias.en_el_icono, pantalla: preferencias.en_pantalla },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
