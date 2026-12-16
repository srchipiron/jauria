import { enlacesParaLlegar } from "@/lib/gpx";
import type { GasolinerasEnLaRuta as Datos } from "@/lib/gasolineras";
import { cuantos } from "@/lib/formato";

const euros = (precio: number) => `${precio.toLocaleString("es-ES", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} €`;

/**
 * En la ficha de una salida con trazado: las gasolineras que hay a menos de 1 km de la ruta con el precio de hoy (la
 * más barata de cada trozo, en el orden de la ruta) y, arriba, los tramos largos sin ninguna. Los datos son del
 * Ministerio: los precios cambian cada día, así que en una salida lejana son orientativos.
 */
export function GasolinerasEnLaRuta({ datos, lejana }: { datos: Datos; lejana: boolean }) {
  const { total, lista, masBarata, sinGasolinera, kmTotales } = datos;
  return (
    <section aria-labelledby="gasolineras" className="flex flex-col gap-3">
      <h2 id="gasolineras" className="text-lg font-bold">
        Gasolineras en la ruta
      </h2>

      {total === 0 ? (
        <p className="border-l-4 border-amber-400 py-0.5 pl-3 font-semibold [:root[data-claro]_&]:border-amber-700">
          No hay ninguna gasolinera a menos de 1 km de la ruta en sus {kmTotales} km. Salid con el depósito lleno.
        </p>
      ) : (
        <>
          {sinGasolinera.length ? (
            <ul className="flex flex-col gap-2" aria-label="Tramos sin gasolinera">
              {sinGasolinera.map((t) => (
                <li key={t.desde} className="border-l-4 border-amber-400 py-0.5 pl-3 font-semibold [:root[data-claro]_&]:border-amber-700">
                  {t.desde === 0 ? `Los primeros ${t.hasta} km` : `Del km ${t.desde} al ${t.hasta}`} no hay ninguna gasolinera cerca
                  ({t.hasta - t.desde} km). {t.desde === 0 ? "Llegad con el depósito lleno." : "Repostad antes."}
                </li>
              ))}
            </ul>
          ) : null}

          <p className="text-foreground/90">
            Hay {cuantos(total, "gasolinera", "gasolineras")} a menos de 1 km de la ruta.
            {total > lista.length ? " Estas son las más baratas de cada tramo:" : ""}
          </p>

          <ol className="flex flex-col divide-y divide-tono/10" aria-label="Gasolineras a lo largo de la ruta">
            {lista.map((g) => {
              const barata = g.id === masBarata && total > 1;
              return (
                <li key={g.id} className="grid grid-cols-[3.5rem_1fr_auto] items-start gap-x-3 py-2.5">
                  <span className="pt-0.5 font-bold tabular-nums">km {g.km}</span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{g.nombre}</span>
                    <span className="block text-sm text-muted-foreground">
                      {[g.pueblo, g.siempre ? "abre 24 h" : null].filter(Boolean).join(" · ")}
                    </span>
                    <a
                      href={enlacesParaLlegar(g.punto).google}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Cómo llegar<span className="sr-only"> a {g.nombre}</span>
                    </a>
                  </span>
                  <span className="text-right tabular-nums">
                    {g.g95 !== null ? (
                      <span className="block font-bold">
                        95: {euros(g.g95)}
                      </span>
                    ) : null}
                    {g.g98 !== null ? <span className="block text-sm text-muted-foreground">98: {euros(g.g98)}</span> : null}
                    {barata ? <span className="block text-sm font-semibold">La más barata</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <p className="text-sm text-muted-foreground">
        Precios de hoy, por litro{lejana ? ": el día de la salida pueden ser otros" : ""}. Datos: Ministerio para la Transición
        Ecológica.
      </p>
    </section>
  );
}
