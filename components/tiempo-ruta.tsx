import Link from "next/link";
import { IconoTiempo } from "@/components/tiempo";
import { nombreDelTiempo } from "@/lib/tiempo";
import type { AvisoDelTiempo, TiempoDeRuta } from "@/lib/tiempo-ruta";
import { cn } from "@/lib/utils";

// Avisos: la tormenta y la nieve en rojo, el agua y el frío en azul, el calor y el viento en ámbar. Rayas a la
// izquierda, sin cajas de colores (diseño sin «pinta de IA»); en claro, los colores se oscurecen para leerse.
const COLOR: Record<AvisoDelTiempo["tipo"], string> = {
  tormenta: "border-destructive",
  nieve: "border-destructive",
  lluvia: "border-sky-400 [:root[data-claro]_&]:border-sky-700",
  frio: "border-sky-400 [:root[data-claro]_&]:border-sky-700",
  niebla: "border-tono/40",
  calor: "border-amber-400 [:root[data-claro]_&]:border-amber-700",
  viento: "border-amber-400 [:root[data-claro]_&]:border-amber-700",
};

const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
};

/**
 * El tiempo por toda la ruta: a qué hora se pasa por cada sitio (con las paradas para desayunar, repostar o comer) y
 * qué tiempo hará en ese momento, con los avisos que importan arriba. Para la ficha de la salida.
 */
export function TiempoEnLaRuta({ tiempo, horaDeSalida, editar }: { tiempo: TiempoDeRuta; horaDeSalida: string; editar: string | null }) {
  const calculadas = tiempo.puntos.some((p) => p.parada?.estimada);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-foreground/90">
        Salís a las <strong>{horaDeSalida}</strong> y llegáis sobre las <strong>{tiempo.llegada}</strong>: {tiempo.kmTotales} km
        {tiempo.minutosParados ? `, con ${duracion(tiempo.minutosParados)} de paradas` : ""}.
      </p>

      {tiempo.avisos.length ? (
        <ul className="flex flex-col gap-2" aria-label="Avisos del tiempo">
          {tiempo.avisos.map((a) => (
            <li key={a.tipo} className={cn("border-l-4 py-0.5 pl-3 font-semibold", COLOR[a.tipo])}>
              {a.texto}
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-l-4 border-exito py-0.5 pl-3 font-semibold">Sin lluvia, frío ni viento fuerte en toda la ruta.</p>
      )}

      {/* La ruta como una línea de horas: cada sitio, cuándo se pasa y qué tiempo hará. */}
      <ol className="flex flex-col" aria-label="El tiempo a lo largo de la ruta">
        {tiempo.puntos.map((p, i) => {
          const ultimo = i === tiempo.puntos.length - 1;
          return (
            <li key={`${p.km}-${p.nombre}`} className="grid grid-cols-[3.25rem_1rem_1fr_auto] items-start gap-x-2">
              <span className="pt-0.5 font-bold tabular-nums">{p.hora}</span>
              {/* La raya que une los sitios, con un punto en cada uno (más grande en las paradas). */}
              <span aria-hidden="true" className="relative flex h-full justify-center">
                {ultimo ? null : <span className="absolute top-3 bottom-0 w-0.5 bg-tono/15" />}
                <span className={cn("relative mt-1.5 rounded-full", p.parada ? "size-3.5 bg-primary" : "size-2.5 bg-tono/40")} />
              </span>
              <span className={cn("min-w-0", ultimo ? "" : "pb-4")}>
                <span className="block leading-tight font-semibold">
                  {p.nombre}
                  {p.parada?.sitio ? <span className="font-normal"> · {p.parada.sitio}</span> : null}
                </span>
                {/* Debajo, lo que no dice el nombre: en una parada, el km y hasta cuándo; en los demás, la altura si es de montaña. */}
                {p.parada || (p.altitud !== null && p.altitud >= 600) || (p.km && !p.nombre.startsWith("Km")) ? (
                  <span className="block text-sm text-muted-foreground">
                    {[
                      p.parada ? `Km ${p.km} · hasta las ${p.hasta} (${duracion(p.parada.minutos)})${p.parada.estimada ? " · calculada" : ""}` : p.km && !p.nombre.startsWith("Km") ? `Km ${p.km}` : null,
                      p.altitud !== null && p.altitud >= 600 ? `${p.altitud.toLocaleString("es-ES")} m` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                ) : null}
              </span>
              <span className="flex items-center gap-1.5 pt-0.5">
                <IconoTiempo codigo={p.codigo} className="size-5" />
                <span className="w-9 text-right font-bold tabular-nums">{p.temperatura}°</span>
                <span className="w-11 text-right text-sm text-muted-foreground tabular-nums">
                  {/* La lluvia solo si hay algo de riesgo: un «0 %» en cada fila sería ruido. */}
                  {p.lluvia !== null && p.lluvia >= 10 ? <span aria-label={`${p.lluvia} % de lluvia`}>{p.lluvia} %</span> : null}
                  {p.lluvia === null || p.lluvia < 10 ? <span className="sr-only">{nombreDelTiempo(p.codigo)}</span> : null}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className="text-xs text-muted-foreground">
        Previsión de{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          Open-Meteo
        </a>{" "}
        a la hora de paso por cada sitio,{" "}
        {tiempo.conHoraDeVuelta ? `contando la hora de vuelta (unos ${tiempo.velocidad} km/h rodando)` : `rodando a unos ${tiempo.velocidad} km/h de media`}
        . {calculadas ? "Las paradas «calculadas» las pone Jauría según la hora. " : ""}Puede cambiar: mírala otra vez la víspera.
        {editar ? (
          <>
            {" "}
            <Link href={editar} className="font-semibold text-primary underline underline-offset-2">
              {calculadas || !tiempo.minutosParados ? "Pon vuestras paradas" : "Cambiar las paradas"}
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}
