import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { fechaLocalAIso, isoAFechaLocal } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Calendario" };

const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const F_MES = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const dos = (n: number) => String(n).padStart(2, "0");
const clave = (anio: number, mes: number) => `${anio}-${dos(mes)}`;
const diaDe = (salida: Salida) => Number(isoAFechaLocal(salida.fecha).slice(8, 10));

/** El mes de al lado, saltando de año si toca. */
function mover(anio: number, mes: number, pasos: number) {
  const fecha = new Date(Date.UTC(anio, mes - 1 + pasos, 1));
  return { anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 };
}

// El calendario del club: un mes entero a la vista, con las salidas de cada día (también las ya celebradas).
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
  const anterior = mover(anio, mes, -1);
  const siguiente = mover(anio, mes, 1);
  const desde = fechaLocalAIso(`${clave(anio, mes)}-01T00:00`)!;
  const hasta = fechaLocalAIso(`${clave(siguiente.anio, siguiente.mes)}-01T00:00`)!;

  const supabase = await crearCliente();
  const [{ data }, { data: mias }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).gte("fecha", desde).lt("fecha", hasta).order("fecha"),
    supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id),
  ]);
  const salidas = (data ?? []) as Salida[];
  const voyA = new Set((mias ?? []).map((a) => a.salida_id as string));

  const porDia = new Map<number, Salida[]>();
  for (const salida of salidas) porDia.set(diaDe(salida), [...(porDia.get(diaDe(salida)) ?? []), salida]);

  const huecos = (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7; // la semana empieza en lunes
  const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const titulo = F_MES.format(new Date(Date.UTC(anio, mes - 1, 1)));
  const esHoy = (dia: number) => hoy === `${clave(anio, mes)}-${dos(dia)}`;

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Próximas salidas
      </Link>

      <h1 className="titular text-3xl">Calendario</h1>

      <section aria-label={`Calendario de ${titulo}`} className="rounded-2xl border bg-card p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/c/${slug}/calendario?mes=${clave(anterior.anio, anterior.mes)}`}
            aria-label="Mes anterior"
            className="flex size-11 items-center justify-center rounded-full border hover:bg-muted"
          >
            <ChevronLeft className="size-5" />
          </Link>
          <h2 className="text-lg font-extrabold first-letter:uppercase">{titulo}</h2>
          <Link
            href={`/c/${slug}/calendario?mes=${clave(siguiente.anio, siguiente.mes)}`}
            aria-label="Mes siguiente"
            className="flex size-11 items-center justify-center rounded-full border hover:bg-muted"
          >
            <ChevronRight className="size-5" />
          </Link>
        </div>

        <ol className="grid grid-cols-7 gap-1 text-center">
          {DIAS.map((dia, i) => (
            <li key={i} aria-hidden="true" className="pb-1 text-xs font-bold text-muted-foreground">
              {dia}
            </li>
          ))}
          {Array.from({ length: huecos }, (_, i) => (
            <li key={`hueco-${i}`} aria-hidden="true" />
          ))}
          {Array.from({ length: diasDelMes }, (_, i) => {
            const dia = i + 1;
            const delDia = porDia.get(dia) ?? [];
            const caja = `flex aspect-square flex-col items-center justify-center rounded-xl text-base ${esHoy(dia) ? "ring-2 ring-foreground/60" : ""}`;
            return (
              <li key={dia}>
                {delDia.length ? (
                  <Link
                    href={delDia.length === 1 ? `/c/${slug}/salidas/${delDia[0]!.id}` : `#dia-${dia}`}
                    aria-label={`Día ${dia}: ${delDia.map((s) => s.titulo).join(", ")}`}
                    className={`${caja} bg-primary font-extrabold text-primary-foreground`}
                  >
                    {dia}
                    <span aria-hidden="true" className="text-xs leading-none font-semibold">
                      {delDia.length === 1 ? "salida" : `${delDia.length} salidas`}
                    </span>
                  </Link>
                ) : (
                  <span className={`${caja} text-foreground/80`}>{dia}</span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="flex flex-col gap-3">
        {salidas.length ? (
          salidas.map((salida) => (
            <div key={salida.id} id={porDia.get(diaDe(salida))![0] === salida ? `dia-${diaDe(salida)}` : undefined} className="scroll-mt-24">
              <TarjetaSalida salida={salida} href={`/c/${slug}/salidas/${salida.id}`} voy={voyA.has(salida.id)} conAmbito />
            </div>
          ))
        ) : (
          <Vacio>Este mes no hay salidas.</Vacio>
        )}
      </div>

      {valido && clave(anio, mes) !== hoy.slice(0, 7) ? (
        <Link href={`/c/${slug}/calendario`} className="self-center text-sm font-semibold text-primary">
          Volver al mes de hoy
        </Link>
      ) : null}
    </>
  );
}
