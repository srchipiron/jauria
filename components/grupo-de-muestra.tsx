import { Phone } from "lucide-react";
import { cn } from "@/lib/utils";

// Gente inventada: es un escaparate de la portada, no una pantalla de verdad.
const FILAS = [
  { inicial: "T", nombre: "Toni", aviso: "Sin señal desde hace 9 min", estado: "Llegó a las 9:02", llamar: true },
  { inicial: "R", nombre: "Rosa", papel: "abre", estado: "Directo: hace 1 min" },
  { inicial: "M", nombre: "Manolo", aviso: "A 7 km de quien abre", estado: "Directo: hace 1 min", llamar: true },
  { inicial: "C", nombre: "Carmen", papel: "cierra", estado: "Directo: hace 1 min, a 0,4 km de quien abre" },
  { inicial: "P", nombre: "Paco", estado: "En casa desde las 13:40" },
];

/**
 * «El grupo en ruta» dibujado para la portada: lo que ve quien lleva la salida en plena ruta. Datos inventados.
 */
export function GrupoDeMuestra() {
  return (
    <figure className="mx-auto w-full max-w-md">
      <div aria-hidden="true" className="canto select-none rounded-2xl p-4">
        <p className="titular text-2xl">El grupo en ruta</p>
        <p className="mt-0.5 text-sm text-muted-foreground">Van 12 · 11 han llegado · 10 con el directo · 1 en casa</p>
        <p className="mt-3 rounded-xl border border-destructive/60 bg-destructive/10 px-3 py-2 font-bold text-destructive">2 personas necesitan que las mires</p>
        <ul className="mt-3 divide-y divide-tono/10">
          {FILAS.map((f) => (
            <li key={f.nombre} className="flex items-center gap-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">{f.inicial}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {f.nombre}
                  {f.papel ? <span className="font-normal text-muted-foreground"> · {f.papel}</span> : null}
                </span>
                {f.aviso ? <span className="block text-sm font-semibold text-destructive">{f.aviso}</span> : null}
                <span className="block truncate text-sm text-muted-foreground">{f.estado}</span>
              </span>
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full border",
                  f.llamar ? "border-transparent bg-destructive text-white" : "border-tono/15",
                )}
              >
                <Phone className="size-4" />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-2 text-center text-sm text-muted-foreground">
        Así lo ve quien lleva la salida, en plena ruta (ejemplo con gente inventada).
      </figcaption>
    </figure>
  );
}
