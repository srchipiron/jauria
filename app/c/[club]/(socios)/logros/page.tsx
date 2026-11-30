import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PantallaLogros } from "@/components/pantalla-logros";
import { exigirSocio } from "@/lib/sesion";

export const metadata: Metadata = { title: "Mis logros" };

export default async function MisLogros({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  // Los logros son de la gente del club (el simpatizante no tiene La Manada).
  if (!puede("privado.ver")) redirect(`/c/${slug}/inicio`);
  return <PantallaLogros club={club} slug={slug} usuarioId={usuario.id} soyYo />;
}
