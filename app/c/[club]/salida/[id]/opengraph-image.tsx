import { fechaLarga, hora } from "@/lib/formato";
import { ES_UUID } from "@/lib/tipos";
import { clienteAnonimo, TAMANO_VISTA_PREVIA, tarjetaVistaPrevia } from "@/lib/vista-previa";

// La imagen que sale al compartir una salida abierta en Facebook o WhatsApp.
export const size = TAMANO_VISTA_PREVIA;
export const contentType = "image/png";
export const alt = "Salida abierta en Jauría";

export default async function Imagen({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const supabase = clienteAnonimo();
  const [{ data: club }, { data: salida }] = await Promise.all([
    supabase.from("clubes").select("id, nombre, color").eq("slug", slug).maybeSingle(),
    ES_UUID.test(id)
      ? supabase.from("salidas").select("club_id, titulo, fecha, punto_encuentro, ruta_km, estado, oficial").eq("id", id).eq("abierta", true).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!club || !salida || salida.club_id !== club.id) {
    return tarjetaVistaPrevia({ color: club?.color, arriba: club?.nombre ?? "Jauría", titulo: "Salidas en moto", lineas: [], sello: "Jauría" });
  }
  const fecha = fechaLarga(salida.fecha as string);
  return tarjetaVistaPrevia({
    color: club.color as string,
    arriba: club.nombre as string,
    titulo: salida.titulo as string,
    lineas: [
      `${fecha.charAt(0).toUpperCase()}${fecha.slice(1)} · ${hora(salida.fecha as string)} h`,
      `Salida desde ${salida.punto_encuentro as string}`,
      salida.ruta_km ? `${Number(salida.ruta_km).toLocaleString("es-ES")} km de ruta` : "",
    ].filter(Boolean),
    sello: salida.estado === "cancelada" ? "Cancelada" : salida.oficial === false ? "Ruta libre · no oficial" : "Salida abierta · ¡vente!",
  });
}
