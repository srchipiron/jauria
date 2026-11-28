import { notFound } from "next/navigation";
import { leerFichero } from "@/lib/almacen";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, esClub } from "@/lib/tipos";

// Descarga de un documento del club. La base de datos dice si quien lo pide puede verlo (con su sesión); el
// fichero se lee del almacén y se entrega desde aquí, así que no hay enlace público que se pueda pasar.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club } = await exigirSocio(slug);
  // Los documentos son cosa de clubes, no de un grupo de amigos.
  if (!esClub(club.tipo) || !ES_UUID.test(id)) notFound();
  // Primero, con la sesión de quien lo pide: la base de datos decide si puede ver este documento.
  const supabase = await crearCliente();
  const { data } = await supabase.from("documentos").select("id, nombre_fichero, tipo").eq("id", id).eq("club_id", club.id).maybeSingle();
  const doc = data as { id: string; nombre_fichero: string; tipo: string } | null;
  if (!doc) notFound();
  // Dónde está el fichero solo lo lee el servidor: la ruta no sale nunca hacia el móvil (migración 71).
  const servicio = crearClienteDeServicio();
  const { data: guardado } = servicio ? await servicio.from("documentos").select("ruta").eq("id", doc.id).maybeSingle() : { data: null };
  const ruta = (guardado?.ruta as string | undefined) ?? null;
  if (!ruta) notFound();
  const fichero = await leerFichero(ruta);
  if (!fichero?.body) notFound();
  // PDF y fotos se abren en el propio móvil; Word y Excel se descargan. Nunca se interpreta como una página.
  const enLinea = doc.tipo === "application/pdf" || doc.tipo.startsWith("image/");
  return new Response(fichero.body, {
    headers: {
      "Content-Type": doc.tipo,
      "Content-Disposition": `${enLinea ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(doc.nombre_fichero)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
