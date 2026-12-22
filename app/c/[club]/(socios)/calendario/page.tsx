import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CalendarioClub } from "@/components/calendario-club";
import { fechaLocalAIso, isoAFechaLocal } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Calendario" };

const dos = (n: number) => String(n).padStart(2, "0");
const clave = (anio: number, mes: number) => `${anio}-${dos(mes)}`;
function mover(anio: number, mes: number, pasos: number) {
  const fecha = new Date(Date.UTC(anio, mes - 1 + pasos, 1));
  return { anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 };
}

// Cuántos meses alrededor se cargan de una vez: entre ellos se pasa sin esperar.
const TRAMO = 24;

// El calendario del club: un mes entero a la vista, con las salidas de cada día (también las ya celebradas). Se cargan
// las salidas de dos años antes y después del mes pedido, y el cambio de mes se hace en el móvil (`CalendarioClub`).
export default async function Calendario({
  params,
  searchParams,
}: {
  params: Promise<{ club: string }>;
  searchParams: Promise<{ mes?: string }>;
}) {
  const { club: slug } = await params;
  const { club, usuario } = await exigirSocio(slug);

  // Todo en hora peninsular: «hoy» y los días de las salidas.
  const hoy = isoAFechaLocal(new Date().toISOString()).slice(0, 10);
  const pedido = (await searchParams).mes ?? "";
  const valido = /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) && Number(pedido.slice(0, 4)) >= 2000 && Number(pedido.slice(0, 4)) <= 2100;
  const [anio, mes] = (valido ? pedido : hoy.slice(0, 7)).split("-").map(Number) as [number, number];
  const primero = mover(anio, mes, -TRAMO);
  const ultimo = mover(anio, mes, TRAMO);
  const tras = mover(ultimo.anio, ultimo.mes, 1);

  const supabase = await crearCliente();
  const [{ data }, { data: mias }] = await Promise.all([
    supabase
      .from("salidas")
      .select(COLUMNAS_SALIDA)
      .eq("club_id", club.id)
      .gte("fecha", fechaLocalAIso(`${clave(primero.anio, primero.mes)}-01T00:00`)!)
      .lt("fecha", fechaLocalAIso(`${clave(tras.anio, tras.mes)}-01T00:00`)!)
      .order("fecha"),
    supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id).not("fue", "is", false),
  ]);

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" />
        Próximas salidas
      </Link>

      <h1 className="titular text-3xl">Calendario</h1>

      {/* `key`: si se llega a otro tramo (meses muy lejanos), empieza de nuevo con el mes pedido. */}
      <CalendarioClub
        key={clave(anio, mes)}
        slug={slug}
        tipo={club.tipo}
        salidas={(data ?? []) as Salida[]}
        voyA={(mias ?? []).map((a) => a.salida_id as string)}
        hoy={hoy}
        inicial={{ anio, mes }}
        desde={clave(primero.anio, primero.mes)}
        hasta={clave(ultimo.anio, ultimo.mes)}
      />
    </>
  );
}
