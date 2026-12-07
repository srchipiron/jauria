import type { DgtEnLaRuta } from "@/lib/dgt";
import { fechaCorta } from "@/lib/formato";

/**
 * Debajo del mapa de una salida: lo que dice la DGT cerca de la ruta (obras, cortes, accidentes, niebla…) y los tramos
 * de riesgo para motos que cruza. Es cómo está hoy: en una salida lejana puede cambiar. Sin nada cerca, no sale.
 * La licencia de los datos pide decir de dónde salen: «Datos: DGT».
 */
export function DgtEnLaRuta({ dgt, lejana }: { dgt: DgtEnLaRuta; lejana: boolean }) {
  const { incidencias, tramos } = dgt;
  if (!incidencias.length && !tramos.length) return null;
  const donde = (carretera: string | null, km: string | null, pueblo: string | null) =>
    [carretera, km ? `km ${km}` : null].filter(Boolean).join(", ") + (pueblo ? ` (${pueblo})` : "");
  return (
    <section aria-labelledby="dgt-ruta" className="flex flex-col gap-3 border-l-2 border-orange-500 py-1 pl-4">
      {incidencias.length ? (
        <div className="flex flex-col gap-1">
          <h2 id="dgt-ruta" className="font-bold">
            Según la DGT, cerca de la ruta
          </h2>
          <ul className="flex flex-col gap-1">
            {incidencias.slice(0, 8).map((i) => (
              <li key={i.id}>
                <span className="font-semibold">{i.que}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {donde(i.carretera, i.km, i.pueblo)}
                  {i.hasta ? ` · hasta el ${fechaCorta(i.hasta)}` : ""}
                </span>
              </li>
            ))}
          </ul>
          {incidencias.length > 8 ? <p className="text-sm text-muted-foreground">Y {incidencias.length - 8} más en el mapa.</p> : null}
        </div>
      ) : null}
      {tramos.length ? (
        <div className="flex flex-col gap-1">
          <h2 id={incidencias.length ? undefined : "dgt-ruta"} className="font-bold">
            {tramos.length === 1 ? "Pasáis por un tramo de riesgo para motos" : `Pasáis por ${tramos.length} tramos de riesgo para motos`}
          </h2>
          <ul className="flex flex-col gap-1">
            {tramos.map((t) => (
              <li key={t.id} className="text-muted-foreground">
                <span className="font-semibold text-foreground">{t.carretera}</span>
                {t.km ? `, desde el km ${t.km}` : ""}
                {t.provincia ? ` (${t.provincia})` : ""}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">Son tramos donde la DGT ha visto más accidentes de moto. Id con cuidado.</p>
        </div>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {lejana ? "Así está hoy: puede cambiar antes de la salida. " : ""}Datos: DGT.
      </p>
    </section>
  );
}
