import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSun, Snowflake, Sun } from "lucide-react";
import { horasDesde, nombreDelTiempo, type Prevision } from "@/lib/tiempo";
import { cn } from "@/lib/utils";

// El sol en ámbar (en claro, `globals.css` lo oscurece solo) y la lluvia en azul; lo demás, en el color del texto.
const AZUL = "text-sky-400 [:root[data-claro]_&]:text-sky-700";

/** El icono del tiempo para un código de la OMM, con su nombre para quien no lo ve. */
export function IconoTiempo({ codigo, className }: { codigo: number; className?: string }) {
  const nombre = nombreDelTiempo(codigo);
  const props = { role: "img", "aria-label": nombre, className: cn("size-6 shrink-0", className) };
  if (codigo <= 1) return <Sun {...props} className={cn(props.className, "text-amber-400")} />;
  if (codigo === 2) return <CloudSun {...props} />;
  if (codigo === 45 || codigo === 48) return <CloudFog {...props} />;
  if (nombre === "Nieve") return <Snowflake {...props} className={cn(props.className, AZUL)} />;
  if (nombre === "Tormenta") return <CloudLightning {...props} className={cn(props.className, AZUL)} />;
  if (nombre === "Lluvia") return <CloudRain {...props} className={cn(props.className, AZUL)} />;
  return <Cloud {...props} />;
}

/** La fila de horas del día de la salida: 9 h, 11 h, 13 h… con su icono, los grados y, si la hay, la lluvia. */
export function FilaDelTiempo({ prevision, horaDeSalida }: { prevision: Prevision; horaDeSalida: number }) {
  const horas = horasDesde(prevision, horaDeSalida, 5);
  if (!horas.length) return null;
  return (
    <div>
      <ol className="grid grid-cols-5 border-y border-tono/10 py-3 text-center">
        {horas.map((h) => (
          <li key={h.hora} className="flex flex-col items-center gap-1">
            <span className="text-sm text-muted-foreground">{h.hora} h</span>
            <IconoTiempo codigo={h.codigo} />
            <span className="font-bold tabular-nums">{h.temperatura}°</span>
            {/* La lluvia solo si hay algo de riesgo: un «0 %» en cada hora sería ruido. */}
            <span className="text-xs text-muted-foreground tabular-nums">{h.lluvia !== null && h.lluvia >= 10 ? `${h.lluvia} % lluvia` : " "}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Previsión de{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          Open-Meteo
        </a>{" "}
        para el punto de encuentro. Puede cambiar: mírala otra vez la víspera.
      </p>
    </div>
  );
}
