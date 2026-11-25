import { clienteAnonimo, TAMANO_VISTA_PREVIA, tarjetaVistaPrevia } from "@/lib/vista-previa";

// La imagen que sale al compartir la web de un club (o cualquier pantalla suya que no tenga la suya propia).
export const size = TAMANO_VISTA_PREVIA;
export const contentType = "image/png";
export const alt = "Club o grupo en Jauría";

export default async function Imagen({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { data: club } = await clienteAnonimo().from("clubes").select("nombre, color, lema, localidad, provincia, tipo").eq("slug", slug).maybeSingle();
  if (!club) return tarjetaVistaPrevia({ arriba: "Jauría", titulo: "La app para rodar en grupo", lineas: [], sello: "Jauría" });
  return tarjetaVistaPrevia({
    color: club.color as string,
    arriba: [club.localidad, club.provincia].filter(Boolean).join(", ") || "Jauría",
    titulo: club.nombre as string,
    lineas: [(club.lema as string | null) ?? "Salidas, noticias y buen rollo sobre dos ruedas.", "Únete: puedes venir a las salidas abiertas"],
    sello: club.tipo === "grupo" ? "Grupo motero" : "Motoclub",
  });
}
