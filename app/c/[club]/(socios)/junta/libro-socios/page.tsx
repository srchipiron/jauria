import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Download } from "lucide-react";
import { BotonImprimir } from "@/components/boton-imprimir";
import { Vacio } from "@/components/tarjetas";
import { COLUMNAS_LIBRO_SOCIOS, type FilaLibroSocios } from "@/lib/actas";
import { fechaConAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { todas } from "@/lib/supabase/todas";
import { esClub, nombresDeRol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Libro de socios" };

const fecha = (d: string) => fechaConAnio(`${d}T12:00:00Z`);

// El libro de socios (migración 119): lo lleva la app sola. La junta lo consulta, lo imprime o lo saca a Excel.
export default async function LibroDeSocios({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !puede("socios.gestionar")) notFound();
  const supabase = await crearCliente();
  const filas = await todas<FilaLibroSocios>((desde, hasta) =>
    supabase.from("libro_socios").select(COLUMNAS_LIBRO_SOCIOS).eq("club_id", club.id).order("numero").range(desde, hasta),
  );
  const roles = nombresDeRol(club.tipo);
  const deAlta = filas.filter((f) => !f.baja).length;

  return (
    <div className="imprimible flex flex-col gap-6">
      <div className="no-imprimir flex flex-wrap items-center justify-between gap-2">
        <Link href={`/c/${slug}/junta`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Panel de la junta
        </Link>
        <div className="flex flex-wrap gap-2">
          <a href={`/c/${slug}/junta/exportar?que=libro-socios`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
            <Download className="size-5" /> Excel
          </a>
          <BotonImprimir />
        </div>
      </div>
      <header>
        <h1 className="titular text-3xl">Libro de socios</h1>
        <p className="mt-1 text-xl font-semibold">{club.nombre}</p>
        <p className="mt-1 text-muted-foreground no-imprimir">
          Lo lleva la app sola: cada alta recibe su número por orden y, si alguien se va, se apunta su baja. Quien borra su cuenta sigue aquí con su nombre y
          sus fechas, como pide la ley. Los aspirantes y simpatizantes no son socios y no salen.
        </p>
        <p className="mt-2 font-semibold">
          {deAlta === 1 ? "1 socio de alta" : `${deAlta} socios de alta`}
          {filas.length > deAlta ? ` · ${filas.length - deAlta} de baja` : ""}
        </p>
      </header>
      {filas.length ? (
        <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-tono/15 text-sm text-muted-foreground">
              <th className="py-2 pr-2 font-semibold">N.º</th>
              <th className="py-2 pr-2 font-semibold">Nombre</th>
              <th className="py-2 pr-2 font-semibold">Alta</th>
              <th className="py-2 pr-2 font-semibold">Baja</th>
              <th className="hidden py-2 font-semibold sm:table-cell print:table-cell">Condición</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id} className={`border-b border-tono/10 align-top ${f.baja ? "text-muted-foreground" : ""}`}>
                <td className="py-2 pr-2 font-bold tabular-nums">{f.numero}</td>
                <td className="py-2 pr-2">{f.nombre}</td>
                <td className="py-2 pr-2 whitespace-nowrap tabular-nums">{fecha(f.alta)}</td>
                <td className="py-2 pr-2 whitespace-nowrap tabular-nums">{f.baja ? fecha(f.baja) : "—"}</td>
                <td className="hidden py-2 sm:table-cell print:table-cell">{roles[f.rol]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      ) : (
        <Vacio>Aún no hay nadie en el libro.</Vacio>
      )}
    </div>
  );
}
