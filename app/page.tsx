import { redirect } from "next/navigation";
import { Portada } from "@/components/portada";
import { METADATOS_DE_LA_PORTADA } from "@/lib/portada";
import { estadoAdmin, misClubes } from "@/lib/sesion";
import { unValor } from "@/lib/utils";

export const metadata = METADATOS_DE_LA_PORTADA;

// La raíz. Quien ya ha entrado va directo a su club (es la pantalla que abre la app instalada). Quien no tiene sesión
// no llega aquí: el middleware le enseña `app/portada`, que está ya hecha. Queda para buscar un club (`?q=`) y para
// quien tiene cuenta pero no está en ningún club.
export default async function Raiz({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const mios = await misClubes();
  if (mios[0]) redirect(`/c/${mios[0].slug}/inicio`);
  if ((await estadoAdmin()) !== null) redirect("/admin");
  // Lo que se busca, sin signos que puedan romper el filtro.
  const q = unValor((await searchParams).q).replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40);
  return <Portada q={q} />;
}
