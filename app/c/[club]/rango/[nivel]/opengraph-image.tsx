import { leerAjustes } from "@/lib/ajustes-manada";
import { clienteAnonimo, TAMANO_VISTA_PREVIA, tarjetaVistaPrevia } from "@/lib/vista-previa";

// La imagen que sale al compartir un rango en WhatsApp o Facebook: el rango, su lema y el club. Sin nombres de nadie.
export const size = TAMANO_VISTA_PREVIA;
export const contentType = "image/png";
export const alt = "Rango en la manada, en Jauría";

export default async function Imagen({ params }: { params: Promise<{ club: string; nivel: string }> }) {
  const { club: slug, nivel } = await params;
  const supabase = clienteAnonimo();
  const [{ data: club }, { data: ajustes }] = await Promise.all([
    supabase.from("clubes").select("nombre, color").eq("slug", slug).maybeSingle(),
    supabase.from("ajustes_manada").select("rangos, puntos").eq("id", 1).maybeSingle(),
  ]);
  const { rangos } = leerAjustes(ajustes);
  const rango = rangos.find((r) => String(r.nivel) === nivel) ?? rangos[0]!;
  return tarjetaVistaPrevia({
    color: rango.color,
    arriba: (club?.nombre as string | undefined) ?? "Jauría",
    titulo: `¡Ya soy ${rango.nombre}!`,
    lineas: [`${rango.lema}.`, `Rango ${rango.nivel} de ${rangos.length} en la manada`],
    sello: "Subo de rango",
  });
}
