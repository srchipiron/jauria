"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { datosDeParada, llegadaA, MAXIMO_DE_PARADAS, planDeRuta, TIPOS_DE_PARADA, type Parada, type TipoDeParada } from "@/lib/tiempo-ruta";
import { hora } from "@/lib/formato";
import type { ParadaDeSiempre } from "@/lib/inicio-mapa";

const DURACIONES = [15, 20, 30, 45, 60, 90, 120];
/** Un ejemplo de sitio para cada tipo de parada, para que se entienda qué poner. */
const EJEMPLOS: Record<TipoDeParada, string> = {
  desayuno: "Bar La Parada",
  cafe: "Mirador del puerto",
  repostaje: "Repsol de Berja",
  comida: "Venta El Puerto",
};
const enTexto = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);

/**
 * Las paradas de la salida al editarla: desayuno, café, repostaje o comida, en qué km, dónde y cuánto se tarda. Con
 * ellas, la ficha calcula a qué hora se pasa por cada sitio y qué tiempo hará. Va en el formulario como un campo
 * oculto (`paradas`, en JSON); la base de datos lo vuelve a comprobar.
 * `deSiempre`: los sitios donde el club ya ha parado (se apuntan solos al guardar una salida), los más usados primero.
 * Debajo de cada parada salen los de su tipo para ponerlos con un toque, en vez de escribirlos otra vez.
 */
export function EditarParadas({
  inicial,
  salidaIso,
  km,
  vuelta,
  deSiempre = [],
}: {
  inicial: Parada[];
  salidaIso: string | null;
  km: number | null;
  vuelta: string | null;
  deSiempre?: ParadaDeSiempre[];
}) {
  const [paradas, setParadas] = useState<Parada[]>(inicial);
  const cambiar = (i: number, cambio: Partial<Parada>) => setParadas((ps) => ps.map((p, j) => (j === i ? { ...p, ...cambio } : p)));
  const anadir = (tipo: TipoDeParada) => {
    const ultima = paradas.length ? Math.max(...paradas.map((p) => p.km)) : 0;
    const sugerido = km ? Math.min(Math.round(km), ultima + Math.round(km / 3)) : ultima + 40;
    // Si el club ya tiene un sitio de siempre para este tipo, va puesto (el más usado); se cambia con un toque.
    const habitual = deSiempre.find((d) => d.tipo === tipo)?.sitio ?? null;
    setParadas((ps) => [...ps, { tipo, km: sugerido, minutos: datosDeParada(tipo).minutos, sitio: habitual }]);
  };

  // A qué hora se llega a cada parada (con la hora de vuelta si la hay, o a la media de siempre), para ver si cuadra.
  const validas = paradas.filter((p) => Number.isFinite(p.km) && p.km >= 0);
  const plan = km && salidaIso ? planDeRuta({ total: km, salidaIso, paradas: validas, vuelta, comida: null }) : null;
  const llegada = (p: Parada) => (plan ? hora(new Date(llegadaA(p.km, salidaIso!, plan.velocidad, plan.paradas.filter((x) => !x.estimada))).toISOString()) : null);

  return (
    <fieldset id="paradas" className="flex min-w-0 scroll-mt-24 flex-col gap-3">
      <legend className="mb-1 font-semibold">Paradas (opcional)</legend>
      <p className="-mt-1 text-sm text-muted-foreground">
        Dónde se desayuna, se reposta o se come, en qué km y cuánto se tarda. Con la ruta, la salida calcula a qué hora pasáis por cada sitio y el
        tiempo que hará. Si no pones ninguna, Jauría pone las que tocan por la hora.
      </p>
      <input type="hidden" name="paradas" value={JSON.stringify(validas.map((p) => ({ tipo: p.tipo, km: Math.round(p.km), minutos: p.minutos, sitio: p.sitio?.trim() || null })))} />

      {paradas.map((p, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-xl border border-tono/15 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">
              {datosDeParada(p.tipo).nombre}
              {llegada(p) ? <span className="font-normal text-muted-foreground"> · llegáis sobre las {llegada(p)}</span> : null}
            </p>
            <button
              type="button"
              onClick={() => setParadas((ps) => ps.filter((_, j) => j !== i))}
              aria-label={`Quitar ${datosDeParada(p.tipo).nombre.toLowerCase()}`}
              className="-mr-1 flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-tono/10 hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-[5.5rem_1fr] gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              En el km
              <Input
                inputMode="numeric"
                value={Number.isFinite(p.km) ? String(p.km) : ""}
                onChange={(e) => cambiar(i, { km: e.target.value === "" ? NaN : Math.max(0, Math.min(2000, Number(e.target.value.replace(/\D/g, "")))) })}
                aria-label={`Km de ${datosDeParada(p.tipo).nombre.toLowerCase()}`}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Dónde (opcional)
              <Input value={p.sitio ?? ""} maxLength={120} placeholder={EJEMPLOS[p.tipo]} onChange={(e) => cambiar(i, { sitio: e.target.value })} />
            </label>
          </div>
          {(() => {
            const deEste = deSiempre.filter((d) => d.tipo === p.tipo).slice(0, 4);
            if (!deEste.length) return null;
            const nombre = datosDeParada(p.tipo).nombre.toLowerCase();
            return (
              <div role="group" aria-label={`Sitios de siempre para ${nombre}`}>
                <p className="mb-1.5 text-sm text-muted-foreground">Donde soléis parar:</p>
                <div className="flex flex-wrap gap-2">
                  {deEste.map((d) => {
                    const elegido = (p.sitio ?? "").trim().toLowerCase() === d.sitio.trim().toLowerCase();
                    return (
                      <button
                        key={d.sitio}
                        type="button"
                        aria-pressed={elegido}
                        onClick={() => cambiar(i, { sitio: d.sitio })}
                        className="flex min-h-11 max-w-full items-center rounded-lg border border-tono/15 px-3 text-left text-sm font-semibold hover:bg-tono/5 aria-pressed:border-primary aria-pressed:bg-primary/10"
                      >
                        <span className="truncate">{d.sitio}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          <div role="radiogroup" aria-label={`Cuánto se tarda en ${datosDeParada(p.tipo).nombre.toLowerCase()}`} className="flex flex-wrap gap-2">
            {DURACIONES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={p.minutos === m}
                onClick={() => cambiar(i, { minutos: m })}
                className="h-10 rounded-lg border border-input px-3 text-sm font-semibold aria-checked:border-primary aria-checked:bg-primary/10 aria-checked:text-primary"
              >
                {enTexto(m)}
              </button>
            ))}
          </div>
        </div>
      ))}

      {paradas.length < MAXIMO_DE_PARADAS ? (
        <div className="grid grid-cols-2 gap-2">
          {TIPOS_DE_PARADA.map((t) => (
            <button key={t.tipo} type="button" onClick={() => anadir(t.tipo)} className="h-11 rounded-lg border border-dashed border-tono/25 text-sm font-semibold hover:bg-tono/5">
              + {t.nombre}
            </button>
          ))}
        </div>
      ) : null}
      {km === null ? <p className="text-sm text-muted-foreground">Sube la ruta (GPX) para ver a qué hora llegáis a cada parada.</p> : null}
    </fieldset>
  );
}
