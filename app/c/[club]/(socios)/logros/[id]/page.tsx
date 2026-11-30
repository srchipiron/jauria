import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PantallaLogros } from "@/components/pantalla-logros";
import { exigirSocio } from "@/lib/sesion";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Logros" };

export default async function SusLogros({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) redirect(`/c/${slug}/inicio`);
  if (!ES_UUID.test(id)) notFound();
  if (id === usuario.id) redirect(`/c/${slug}/logros`);
  return <PantallaLogros club={club} slug={slug} usuarioId={id} soyYo={false} />;
}
