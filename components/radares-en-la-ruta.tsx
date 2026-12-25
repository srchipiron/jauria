import type { RadaresDeLaRuta } from "@/lib/dgt";

const F_MES = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Los radares fijos y de tramo de la ruta, por orden de paso y plegados: es para mirarlo al preparar la salida. Dice de
 * cuándo es la lista de la DGT, porque la actualiza de tarde en tarde y faltan los nuevos.
 */
export function RadaresEnLaRuta({ fecha, radares }: RadaresDeLaRuta) {
  if (!radares.length) return null;
  return (
    <details className="group border-l-2 border-tono/25 pl-4">
      <summary className="flex min-h-11 cursor-pointer items-center font-bold">
        {radares.length === 1 ? "1 radar fijo en la ruta" : `${radares.length} radares fijos en la ruta`}
        <span className="ml-2 font-semibold text-primary group-open:hidden">Ver</span>
      </summary>
      <ol className="flex flex-col gap-1">
        {radares.map((r) => (
          <li key={r.id}>
            <span className="font-semibold">Km {r.enKm.join(" y ")} de la ruta</span>
            <span className="text-muted-foreground">
              {" "}
              · {r.carretera}
              {r.km ? `, km ${r.km}` : ""}
              {r.provincia ? ` (${r.provincia})` : ""}
              {r.deTramo ? " · de tramo" : ""}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm text-muted-foreground">
        {fecha ? `Lista de la DGT de ${F_MES.format(new Date(`${fecha}T12:00:00Z`))}: puede` : "Puede"} faltar alguno nuevo, y alguno mira solo a un sentido. No salen los móviles, ni los de Cataluña y el País Vasco. Datos: DGT.
      </p>
    </details>
  );
}
