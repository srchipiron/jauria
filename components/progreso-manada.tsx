import { Flame } from "lucide-react";
import { ContadorDePuntos } from "@/components/manada-viva";
import { ZONA } from "@/lib/formato";
import { cn } from "@/lib/utils";

/**
 * El anillo de «Tú» en el ranking: se llena hasta el siguiente rango (o la próxima estrella, en Leyenda) con tus puntos en
 * el centro. Solo pinta lo que ya calcula la base de datos: aquí no se cuenta ningún punto.
 */
export function AnilloDeRango({ puntos, hasta, avance, color }: { puntos: number; hasta: number; avance: number; color: string }) {
  const r = 52;
  const vuelta = 2 * Math.PI * r;
  // Un mínimo visible para que el anillo no parezca roto con pocos puntos.
  const lleno = Math.max(0.02, Math.min(1, avance));
  return (
    <div
      className="relative size-36 shrink-0"
      role="progressbar"
      aria-label="Avance hasta el siguiente rango"
      aria-valuenow={Math.round(avance * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-muted" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke={color}
          strokeDasharray={vuelta}
          strokeDashoffset={vuelta * (1 - lleno)}
          className="transition-[stroke-dashoffset] duration-1000 motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <ContadorDePuntos valor={puntos} className="font-titular text-3xl leading-none font-black tabular-nums" />
        <span className="mt-1 text-sm text-muted-foreground">de {hasta.toLocaleString("es-ES")}</span>
      </div>
    </div>
  );
}

const F_MES = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit" });
const F_LETRA = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", month: "narrow" });
const F_NOMBRE = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", month: "long" });

/** Los últimos `n` meses (del más viejo a este), en hora peninsular, como «AAAA-MM» con su letra y su nombre. */
export function ultimosMeses(n: number, hoy = new Date()) {
  const [a, m] = F_MES.format(hoy).split("-").map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (n - 1 - i), 15));
    return { clave: F_MES.format(d), letra: F_LETRA.format(d).toUpperCase(), nombre: F_NOMBRE.format(d), ultimoDia: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() };
  });
}

/**
 * La racha: los meses seguidos que has salido y los últimos 8 en cuadritos (lleno si saliste ese mes). Los meses salen
 * de `meses` de la clasificación (las salidas que ya cuentan), sin pedir nada más.
 */
export function RachaDeMeses({ meses, seguidos, hoy = new Date(), desde }: { meses: string[]; seguidos: number; hoy?: Date; desde?: string | null }) {
  const hay = new Set(meses);
  const lista = ultimosMeses(8, hoy);
  // Los meses de antes de entrar no cuentan como «no saliste»: salen vacíos, para que quien acaba de llegar no vea
  // una fila de fallos (auditoría del 11/12/2026).
  const mesDeAlta = desde ? F_MES.format(new Date(desde)) : null;
  const este = lista[lista.length - 1]!;
  const yaCuenta = hay.has(este.clave);
  const siguiente = ultimosMeses(1, new Date(Date.UTC(Number(este.clave.slice(0, 4)), Number(este.clave.slice(5, 7)), 15)))[0]!;
  return (
    <div className="mt-5 border-t border-tono/10 pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">Racha</h3>
        <p className={cn("flex items-center gap-1.5 font-bold", seguidos ? "text-primary" : "text-muted-foreground")}>
          {seguidos ? <Flame className="size-5" aria-hidden="true" /> : null}
          {seguidos === 0 ? "Sin racha" : seguidos === 1 ? "1 mes seguido" : `${seguidos} meses seguidos`}
        </p>
      </div>
      <ol className="mt-3 grid grid-cols-8 gap-1.5" aria-label="Tus últimos 8 meses">
        {lista.map((mes, i) => {
          const salio = hay.has(mes.clave);
          const actual = i === lista.length - 1;
          const antes = !salio && !actual && mesDeAlta !== null && mes.clave < mesDeAlta;
          return (
            <li key={mes.clave} className="flex flex-col items-center gap-1">
              <span
                aria-hidden="true"
                className={cn(
                  "block aspect-square w-full max-w-10 rounded-md",
                  salio ? "bg-primary" : actual ? "border-2 border-dashed border-primary/60" : antes ? "border border-tono/10" : "bg-tono/10",
                )}
              />
              <span className={cn("text-xs font-semibold", actual ? "text-foreground" : "text-muted-foreground")} aria-hidden="true">
                {mes.letra}
              </span>
              <span className="sr-only">
                {mes.nombre}: {salio ? "saliste" : actual ? "aún no" : antes ? "aún no estabas" : "no saliste"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-muted-foreground">
        {yaCuenta
          ? `${mayuscula(este.nombre)} ya cuenta. Sal en ${siguiente.nombre} y sigue.`
          : seguidos
            ? `Sal antes del ${este.ultimoDia} de ${este.nombre} y la racha sigue.`
            : `Sal antes del ${este.ultimoDia} de ${este.nombre} y empieza tu racha.`}
      </p>
    </div>
  );
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
