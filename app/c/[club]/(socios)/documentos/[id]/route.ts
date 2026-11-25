import { notFound } from "next/navigation";
import { leerFichero } from "@/lib/almacen";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, esClub } from "@/lib/tipos";

// Descarga de un documento del club. La base de datos dice si quien lo pide puede verlo (`documento_ruta`); el
// fichero se lee del almacén y se entrega desde aquí, así que no hay enlace público que se pueda pasar.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club } = await exigirSocio(slug);
  // Los documentos son cosa de clubes, no de un grupo de amigos.
  if (!esClub(club.tipo) || !ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("documento_ruta", { p_documento: id }).maybeSingle();
  const doc = data as { ruta: string; nombre_fichero: string; tipo: string } | null;
  if (!doc) notFound();
  const fichero = await leerFichero(doc.ruta);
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
