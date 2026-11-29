import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BotonImprimir } from "@/components/boton-imprimir";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_APUNTE, diaCorto, hoyPeninsular, kmDeLaMoto, NOMBRE_DE_CLASE, type Apunte } from "@/lib/taller";
import { COLUMNAS_MOTO, ES_UUID, NOMBRE_TIPO_MOTO, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Cuaderno de la moto" };

// El cuaderno de mantenimiento de una moto, limpio para imprimir o guardar en PDF (por ejemplo, para venderla).
// Sin lo que costó cada cosa ni los apuntes de solo kilómetros: lo que interesa a quien la compra es qué se le hizo.
export default async function CuadernoParaImprimir({ params }: { params: Promise<{ club: string; moto: string }> }) {
  const { club: slug, moto: motoId } = await params;
  const { usuario } = await exigirSocio(slug);
  if (!ES_UUID.test(motoId)) notFound();
  const supabase = await crearCliente();
  const [{ data: m }, { data: a }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("id", motoId).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("taller_apuntes").select(COLUMNAS_APUNTE).eq("moto_id", motoId).order("fecha", { ascending: false }).order("creado_en", { ascending: false }),
  ]);
  if (!m) notFound();
  const moto = m as Moto;
  const todos = (a ?? []) as Apunte[];
  const apuntes = todos.filter((x) => x.clase !== "km");
  const km = kmDeLaMoto(todos);

  return (
    <div className="imprimible flex flex-col gap-6">
      <div className="no-imprimir flex flex-wrap items-center justify-between gap-2">
        <Link href={`/c/${slug}/taller/${moto.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Volver al taller
        </Link>
        <BotonImprimir />
      </div>

      <header>
        <h1 className="titular text-3xl">Cuaderno de mantenimiento</h1>
        <p className="mt-1 text-xl font-semibold">
          {moto.nombre ?? "Moto"}
          {moto.tipo ? ` · ${NOMBRE_TIPO_MOTO[moto.tipo]}` : ""}
        </p>
        <p className="text-sm text-muted-foreground">
          {km !== null ? `${km.toLocaleString("es-ES")} km apuntados · ` : ""}
          {apuntes.length === 1 ? "1 apunte" : `${apuntes.length} apuntes`} · a {diaCorto(hoyPeninsular())}
        </p>
      </header>

      {apuntes.length ? (
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-3 font-semibold">Día</th>
              <th className="py-2 pr-3 font-semibold">Qué se hizo</th>
              <th className="py-2 pr-3 text-right font-semibold">Km</th>
            </tr>
          </thead>
          <tbody>
            {apuntes.map((x) => (
              <tr key={x.id} className="border-b align-top">
                <td className="py-2 pr-3 whitespace-nowrap">{diaCorto(x.fecha)}</td>
                <td className="py-2 pr-3">
                  <span className="font-semibold">{x.que}</span>
                  <span className="text-muted-foreground"> · {NOMBRE_DE_CLASE[x.clase]}</span>
                  {x.taller ? <span className="block text-muted-foreground">En {x.taller}</span> : null}
                  {x.nota ? <span className="block whitespace-pre-line">{x.nota}</span> : null}
                </td>
                <td className="py-2 pr-3 text-right whitespace-nowrap">{x.km !== null ? x.km.toLocaleString("es-ES") : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-muted-foreground">Todavía no hay nada apuntado en el cuaderno de esta moto.</p>
      )}

      <p className="text-xs text-muted-foreground">Hecho con Jauría · jauria.club</p>
    </div>
  );
}
