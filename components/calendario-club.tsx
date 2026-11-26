"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { isoAFechaLocal } from "@/lib/formato";
import type { Salida, TipoClub } from "@/lib/tipos";

const DIAS = ["L", "M", "X", "J", "V", "S", "D"];
const F_MES = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const dos = (n: number) => String(n).padStart(2, "0");
const clave = (anio: number, mes: number) => `${anio}-${dos(mes)}`;

/** El mes de al lado, saltando de año si toca. */
function mover(anio: number, mes: number, pasos: number) {
  const fecha = new Date(Date.UTC(anio, mes - 1 + pasos, 1));
  return { anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 };
}

/**
 * El calendario del club: un mes a la vista con las salidas de cada día. Las salidas de varios meses llegan de una vez
 * (`desde`-`hasta`, «AAAA-MM») y se pasa de un mes a otro aquí mismo, al momento. Fuera de ese tramo, se piden.
 */
export function CalendarioClub({
  slug,
  salidas,
  voyA,
  hoy,
  inicial,
  desde,
  hasta,
  tipo,
}: {
  slug: string;
  /** Club o grupo de amigos (para decir «Solo socios» o «Solo miembros»). */
  tipo?: TipoClub;
  salidas: Salida[];
  voyA: string[];
  /** «AAAA-MM-DD» en hora peninsular. */
  hoy: string;
  inicial: { anio: number; mes: number };
  desde: string;
  hasta: string;
}) {
  const router = useRouter();
  const [{ anio, mes }, setMes] = useState(inicial);
  const voy = new Set(voyA);

  function ir(pasos: number) {
    const otro = mover(anio, mes, pasos);
    const k = clave(otro.anio, otro.mes);
    if (k < desde || k > hasta) return router.push(`/c/${slug}/calendario?mes=${k}`);
    setMes(otro);
    window.history.replaceState(null, "", k === hoy.slice(0, 7) ? `/c/${slug}/calendario` : `/c/${slug}/calendario?mes=${k}`);
  }

  const delMes = salidas.filter((s) => isoAFechaLocal(s.fecha).slice(0, 7) === clave(anio, mes));
  const diaDe = (s: Salida) => Number(isoAFechaLocal(s.fecha).slice(8, 10));
  const porDia = new Map<number, Salida[]>();
  for (const s of delMes) porDia.set(diaDe(s), [...(porDia.get(diaDe(s)) ?? []), s]);

  const huecos = (new Date(Date.UTC(anio, mes - 1, 1)).getUTCDay() + 6) % 7; // la semana empieza en lunes
  const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const titulo = F_MES.format(new Date(Date.UTC(anio, mes - 1, 1)));
  const esHoy = (dia: number) => hoy === `${clave(anio, mes)}-${dos(dia)}`;
  const esteMes = clave(anio, mes) === hoy.slice(0, 7);

  return (
    <>
      <section aria-label={`Calendario de ${titulo}`} className="rounded-2xl border bg-card p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => ir(-1)} aria-label="Mes anterior" className="flex size-12 items-center justify-center rounded-full border hover:bg-muted">
            <ChevronLeft className="size-6" />
          </button>
          <h2 aria-live="polite" className="text-xl font-extrabold first-letter:uppercase">
            {titulo}
          </h2>
          <button type="button" onClick={() => ir(1)} aria-label="Mes siguiente" className="flex size-12 items-center justify-center rounded-full border hover:bg-muted">
            <ChevronRight className="size-6" />
          </button>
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
                    className={`${caja} brillo bg-primary font-extrabold text-primary-foreground`}
                  >
                    <span className="leading-none">{dia}</span>
                    {/* Un punto por salida (hasta 3): la palabra «salida» no cabía en la casilla de un móvil. */}
                    <span aria-hidden="true" className="mt-1 flex gap-0.5">
                      {delDia.slice(0, 3).map((s) => (
                        <span key={s.id} className="size-1.5 rounded-full bg-primary-foreground" />
                      ))}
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
        {delMes.length ? (
          delMes.map((salida) => (
            <div key={salida.id} id={porDia.get(diaDe(salida))![0] === salida ? `dia-${diaDe(salida)}` : undefined} className="scroll-mt-24">
              <TarjetaSalida salida={salida} href={`/c/${slug}/salidas/${salida.id}`} voy={voy.has(salida.id)} conAmbito tipo={tipo} />
            </div>
          ))
        ) : (
          <Vacio>Este mes no hay salidas.</Vacio>
        )}
      </div>

      {!esteMes ? (
        <button
          type="button"
          onClick={() => {
            const [a, m] = hoy.split("-").map(Number) as [number, number];
            ir((a - anio) * 12 + (m - mes));
          }}
          className="self-center font-semibold text-primary"
        >
          Volver al mes de hoy
        </button>
      ) : null}
    </>
  );
}
