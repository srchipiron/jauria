import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { HistorialDePuntos } from "@/components/manada-piezas";
import type { Movimiento } from "@/lib/manada";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Tu historial de puntos" };

// Todo lo que te ha dado (o quitado) puntos en La Manada, con su porqué. Suma lo mismo que la clasificación de siempre:
// si algo no cuadra, aquí se ve de dónde sale.
export default async function HistorialDePuntosPagina({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) redirect(`/c/${slug}/ranking`);

  const supabase = await crearCliente();
  const { data } = await supabase.rpc("mis_puntos", { p_club: club.id, p_limite: 1000 });

  return (
    <>
      <Link href={`/c/${slug}/ranking`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        La Manada
      </Link>
      <div>
        <h1 className="titular text-3xl">Tu historial de puntos</h1>
        <p className="mt-1 text-muted-foreground">Cada punto, de dónde sale. Si ves algo que no cuadra, avísanos desde «Perfil» → «Avisar de un problema».</p>
      </div>
      <HistorialDePuntos movimientos={(data ?? []) as Movimiento[]} />
    </>
  );
}
