import { notFound, redirect } from "next/navigation";
import { contactosVcf } from "@/lib/radio";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

// Fichero de contactos (vCard) con los teléfonos de quien ha marcado «Tengo BT Talk», para guardarlos de una vez en el
// móvil de quien crea el grupo de BT Talk. Solo para quien pone la radio del club (la base de datos lo vuelve a mirar).
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("socios.gestionar") && !puede("salidas.organizar")) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("radio_bttalk", { p_club: club.id });
  const gente = ((data ?? []) as { nombre: string; mote: string | null; telefono: string | null; bttalk: boolean }[]).filter((g) => g.bttalk);
  const vcf = contactosVcf(gente, club.nombre);
  // Sin nadie con BT Talk y teléfono no hay nada que descargar: un fichero vacío confunde. Se vuelve a la pantalla de la
  // radio, que lo explica («Saldrá aquí cuando alguien marque…»).
  if (!vcf) redirect(`/c/${slug}/junta/radio`);
  return new Response(vcf, {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="bttalk-${club.slug}.vcf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
