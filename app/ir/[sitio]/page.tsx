import { redirect } from "next/navigation";
import { misClubes } from "@/lib/sesion";

// Los atajos de la app de Android (mantener pulsado el icono: Salidas, Chat, Peligros) no saben de qué club eres: abren
// `/ir/<sitio>` y aquí se sigue a ese sitio de tu club (el primero, como la portada). Sin sesión, a la portada.
const SITIOS = new Set(["salidas", "chat", "peligros"]);

export default async function Ir({ params }: { params: Promise<{ sitio: string }> }) {
  const { sitio } = await params;
  const mios = await misClubes();
  if (!mios[0]) redirect("/");
  redirect(`/c/${mios[0].slug}/${SITIOS.has(sitio) ? sitio : "inicio"}`);
}
