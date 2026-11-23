import { TIPOS_DE_MOTO, type TipoMoto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const CASILLA =
  "flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-input p-2.5 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary";

/** Para «Mi perfil»: elegir un tipo de moto, todos a la vista. */
export function OpcionesDeTipoDeMoto({ elegido }: { elegido: TipoMoto | null }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Tipo de moto</legend>
      <div className="grid grid-cols-3 gap-2">
        {TIPOS_DE_MOTO.map(({ tipo, nombre }) => (
          <label key={tipo} className={CASILLA}>
            <input type="radio" name="moto_tipo" value={tipo} defaultChecked={tipo === elegido} className="sr-only" />
            <IconoMoto tipo={tipo} className="size-9" />
            {nombre}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Para el formulario de una salida: a qué tipos de moto se limita. Sin marcar ninguno, vale cualquiera. */
export function CasillasDeTiposDeMoto({ marcados = [] }: { marcados?: TipoMoto[] }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">¿Para qué motos es?</legend>
      <div className="grid grid-cols-3 gap-2">
        {TIPOS_DE_MOTO.filter(({ tipo }) => tipo !== "otra").map(({ tipo, nombre }) => (
          <label key={tipo} className={CASILLA}>
            <input type="checkbox" name="tipos_moto" value={tipo} defaultChecked={marcados.includes(tipo)} className="sr-only" />
            <IconoMoto tipo={tipo} className="size-9" />
            {nombre}
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">No marques ninguna si puede venir cualquier moto. Si marcas alguna, solo se apuntan esas.</p>
    </fieldset>
  );
}

// Un dibujo de perfil por tipo de moto, con el mismo trazo que el resto de iconos (24 × 24, línea de 1,75).
// Cada uno son las dos ruedas y unas pocas líneas que le dan la silueta: no pretenden ser un modelo concreto.

type Dibujo = { ruedas: [number, number, number][]; lineas: string[] };

const R = 3.4;
const DIBUJOS: Record<TipoMoto, Dibujo> = {
  // Alta, con pico delante y asiento elevado.
  trail: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M5.5 17l3-7h5l2 2.5-2.5 4.5h-5", "M18.5 17l-2.8-9.5", "M14 7.5h2.5", "M15.7 7.5l1.3-2", "M15.5 10l4.5 1", "M8.5 10H6"],
  },
  // Compacta, sin carenado, faro redondo a la vista.
  naked: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M5.5 17l3.5-5.5h4l2.5-1.5 1 2-3 5H9", "M18.5 17l-2.6-7", "M14.2 9h2.6", "M9 11.5H6.8"],
  },
  // Carenado, cúpula baja y colín levantado.
  deportiva: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M18.5 17l-2.5-6.5-4.5.5-3 2.5-3 3.5", "M16 10.5l-2-2.5-2.5 .8", "M8.5 13.5L4.5 10.5", "M11.5 11l2 5.5H9"],
  },
  // Larga y baja, horquilla tumbada y manillar alto.
  custom: {
    ruedas: [[4.5, 17, R], [19.5, 17, R]],
    lineas: ["M19.5 17L14.5 8", "M14.5 8l-2.2-1.7", "M4.5 17l3-4h6l1.7-2.6", "M7.5 13H5.5", "M10 13l1 4"],
  },
  // Con pantalla alta y maletas.
  turismo: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M5.5 17l3-6h5l3-1.5 2 7.5", "M16.5 9.5l-1.2-4", "M8.5 11l1.5 6h4", "M2.5 8.5h4.2v3.5H2.5z"],
  },
  // Ruedas pequeñas, plataforma para los pies y escudo delante.
  scooter: {
    ruedas: [[5.5, 18, 2.5], [18.5, 18, 2.5]],
    lineas: ["M5.5 18h4.5l1-3h3.5l1.8-6", "M14.8 9h3", "M16.3 9l2.2 9", "M6.5 13h4.5l-.5 2", "M6.5 13l-1 5"],
  },
  // Guardabarros alto, mucha suspensión y asiento plano y elevado.
  enduro: {
    ruedas: [[5.5, 17.5, R], [18.5, 17.5, R]],
    lineas: ["M18.5 17.5L15.5 6.5", "M14 6.5h3", "M15.6 11l4.9 1.2", "M5.5 17.5l3.5-8h4l2.2-1.5", "M13 9.5l-2 5.5H8", "M9 9.5L4 8"],
  },
  // Asiento corrido, depósito redondeado y faro redondo.
  clasica: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M18.5 17l-2.7-8", "M14.3 8.5h2.8", "M5.5 17l2.5-6h7.4", "M12 11q1.7-2.4 3.6-.6", "M11.5 11l-1 5.5h3.5l1.5-3", "M8 11H6"],
  },
  // Sin tipo concreto: la silueta más neutra.
  otra: {
    ruedas: [[5.5, 17, R], [18.5, 17, R]],
    lineas: ["M5.5 17l3.5-5.5h4l2.5-1.5 1 2-3 5H9", "M18.5 17l-2.6-7", "M14.2 9h2.6", "M9 11.5H6.8"],
  },
};

/** Icono de la moto según su tipo. Sin tipo, la silueta neutra. */
export function IconoMoto({ tipo, className }: { tipo?: TipoMoto | null; className?: string }) {
  const { ruedas, lineas } = DIBUJOS[tipo ?? "otra"];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      {ruedas.map(([cx, cy, r], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} />
      ))}
      {lineas.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
