import { notFound } from "next/navigation";
import { leerFichero } from "@/lib/almacen";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, esClub } from "@/lib/tipos";

// El justificante de un apunte de las cuentas. Como los documentos: la base de datos dice si quien lo pide puede verlo
// (con su sesión) y el fichero se entrega desde aquí, sin enlace público.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("movimientos").select("id, fecha, justificante_tipo").eq("id", id).eq("club_id", club.id).maybeSingle();
  const apunte = data as { id: string; fecha: string; justificante_tipo: string | null } | null;
  if (!apunte?.justificante_tipo) notFound();
  const servicio = crearClienteDeServicio();
  const { data: guardado } = servicio ? await servicio.from("movimientos").select("justificante_ruta").eq("id", apunte.id).maybeSingle() : { data: null };
  const ruta = (guardado?.justificante_ruta as string | undefined) ?? null;
  if (!ruta) notFound();
  // Una ruta rara (no debería haberla desde la migración 120) no es un error del servidor: no se encuentra.
  const fichero = await leerFichero(ruta).catch(() => null);
  if (!fichero?.body) notFound();
  const extension = apunte.justificante_tipo === "application/pdf" ? "pdf" : apunte.justificante_tipo === "image/png" ? "png" : "jpg";
  return new Response(fichero.body, {
    headers: {
      "Content-Type": apunte.justificante_tipo,
      "Content-Disposition": `inline; filename="justificante-${apunte.fecha}.${extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
