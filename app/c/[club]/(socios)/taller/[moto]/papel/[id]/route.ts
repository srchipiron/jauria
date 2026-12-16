import { notFound } from "next/navigation";
import { leerFichero } from "@/lib/almacen";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID } from "@/lib/tipos";

// Abrir un papel de la moto (migración 163). Primero, con la sesión de quien lo pide: la base de datos solo deja verlo a
// su dueño. Después el servidor lee dónde está el fichero y lo entrega desde aquí: no hay enlace público que se pueda pasar.
export async function GET(_peticion: Request, { params }: { params: Promise<{ club: string; moto: string; id: string }> }) {
  const { club: slug, moto, id } = await params;
  await exigirSocio(slug);
  if (!ES_UUID.test(id) || !ES_UUID.test(moto)) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("taller_papeles").select("id, nombre_fichero, tipo").eq("id", id).eq("moto_id", moto).maybeSingle();
  const papel = data as { id: string; nombre_fichero: string; tipo: string } | null;
  if (!papel) notFound();
  const servicio = crearClienteDeServicio();
  const { data: guardado } = servicio ? await servicio.from("taller_papeles").select("ruta").eq("id", papel.id).maybeSingle() : { data: null };
  const ruta = (guardado?.ruta as string | undefined) ?? null;
  if (!ruta) notFound();
  const fichero = await leerFichero(ruta);
  if (!fichero?.body) notFound();
  // PDF y fotos se abren en el propio móvil. Nunca se interpreta como una página.
  return new Response(fichero.body, {
    headers: {
      "Content-Type": papel.tipo,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(papel.nombre_fichero)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
