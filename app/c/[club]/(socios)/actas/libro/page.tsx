import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BotonImprimir } from "@/components/boton-imprimir";
import { TextoDeActa } from "@/components/texto-de-acta";
import { COLUMNAS_ACTA, type Acta } from "@/lib/actas";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Libro de actas para imprimir" };

// El libro de actas entero (solo las aprobadas, por orden), para imprimir o guardar en PDF.
export default async function LibroParaImprimir({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !(puede("socios.gestionar") || puede("privado.ver"))) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("actas").select(COLUMNAS_ACTA).eq("club_id", club.id).eq("aprobada", true).order("numero");
  const actas = (data ?? []) as Acta[];

  return (
    <div className="imprimible flex flex-col gap-10">
      <div className="no-imprimir flex flex-wrap items-center justify-between gap-2">
        <Link href={`/c/${slug}/actas`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Libro de actas
        </Link>
        <BotonImprimir />
      </div>
      <header>
        <h1 className="titular text-4xl">Libro de actas</h1>
        <p className="mt-1 text-xl font-semibold">{club.nombre}</p>
        <p className="text-muted-foreground">{actas.length === 1 ? "1 acta aprobada" : `${actas.length} actas aprobadas`}</p>
      </header>
      {actas.map((a) => (
        <div key={a.id} className="border-t-2 border-tono/15 pt-6 print:break-before-page">
          <TextoDeActa club={club.nombre} acta={a} />
        </div>
      ))}
    </div>
  );
}
