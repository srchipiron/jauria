"use client";

import { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

// «medias»: se puede, pero mal o a mano.
export type Valor = "si" | "medias" | "no";
export type FilaFrente = { que: string; wa: Valor; tg: Valor; fb: Valor; fuerte?: boolean };
export type GrupoFrente = { titulo: string; filas: FilaFrente[] };

function Marca3({ v }: { v: Valor }) {
  if (v === "si") return <Check aria-label="Sí" className="mx-auto size-6 text-exito" />;
  if (v === "medias")
    return (
      <span aria-label="A medias" className="text-xl font-black text-amber-400">
        ~
      </span>
    );
  return <X aria-label="No" className="mx-auto size-5 text-destructive/80" />;
}

/**
 * La tabla «Frente a tu grupo de siempre». En el móvil enseña primero las filas fuertes (las que ningún grupo hace) y
 * un botón para ver el resto en la misma pantalla, ya ordenado por apartados. En el ordenador va entera.
 */
export function TablaFrente({ grupos }: { grupos: GrupoFrente[] }) {
  const [entera, setEntera] = useState(false);
  const total = grupos.reduce((n, g) => n + g.filas.length, 0);
  const fuertes = grupos.reduce((n, g) => n + g.filas.filter((f) => f.fuerte).length, 0);
  // Escondido en el móvil mientras no se pida la tabla entera; en el ordenador, siempre a la vista.
  const resto = entera ? "" : "hidden lg:table-row";

  return (
    <>
      <div className="overflow-hidden border-y border-tono/10">
        <table className="w-full text-base lg:text-lg">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-3 pl-1 align-bottom font-bold lg:pl-3">
                <span className="lg:hidden">{entera ? "Qué necesita un grupo" : "Lo que más se nota"}</span>
                <span className="hidden lg:inline">Qué necesita un club o un grupo</span>
              </th>
              {["WhatsApp", "Telegram", "Facebook"].map((app) => (
                <th key={app} className="w-9 px-0 py-2 align-bottom text-sm font-bold sm:w-28 sm:py-3 sm:text-center sm:text-base lg:w-36">
                  {/* En el móvil, de pie: así la primera columna tiene sitio para leerse en dos líneas. */}
                  <span className="mx-auto block rotate-180 [writing-mode:vertical-rl] sm:rotate-0 sm:[writing-mode:horizontal-tb]">{app}</span>
                </th>
              ))}
              <th className="w-11 bg-primary/15 px-0 py-2 align-bottom text-base font-black text-primary sm:w-28 sm:py-3 sm:text-center lg:w-36">
                <span className="mx-auto block rotate-180 [writing-mode:vertical-rl] sm:rotate-0 sm:[writing-mode:horizontal-tb]">Jauría</span>
              </th>
            </tr>
          </thead>
          {grupos.map(({ titulo, filas }) => (
            <tbody key={titulo}>
              <tr className={resto}>
                <th colSpan={5} scope="colgroup" className="rotulo border-t border-tono/10 pt-4 pb-1 pl-1 text-left text-muted-foreground lg:pl-3">
                  {titulo}
                </th>
              </tr>
              {filas.map(({ que, wa, tg, fb, fuerte }) => (
                <tr key={que} className={`border-t border-tono/10 ${fuerte ? "" : resto}`}>
                  <td className="py-2.5 pr-1 pl-1 leading-snug font-semibold lg:py-3 lg:pl-3">{que}</td>
                  {[wa, tg, fb].map((v, i) => (
                    <td key={i} className="py-2.5 text-center lg:py-3">
                      <Marca3 v={v} />
                    </td>
                  ))}
                  <td className="bg-primary/10 py-2.5 text-center lg:py-3">
                    <Marca3 v="si" />
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        <Check className="inline size-4 text-exito" /> sí · <span className="font-bold text-amber-400">~</span> a medias ·{" "}
        <X className="inline size-4 text-destructive" /> no
      </p>
      <button
        type="button"
        onClick={() => setEntera((v) => !v)}
        aria-expanded={entera}
        className="mt-3 flex min-h-12 w-full items-center justify-between border-y border-tono/10 py-2 text-left text-lg font-bold text-primary lg:hidden"
      >
        {entera ? "Ver solo lo que más se nota" : `Ver la tabla entera (${total - fuertes} cosas más)`}
        <ChevronDown className={`size-5 transition-transform ${entera ? "rotate-180" : ""}`} />
      </button>
    </>
  );
}
