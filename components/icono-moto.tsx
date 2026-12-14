import { TIPOS_DE_MOTO, type TipoMoto } from "@/lib/tipos";
import { cn } from "@/lib/utils";

// Cuatro por fila en el móvil: el dibujo encima y el nombre debajo, con 44 px de alto como mínimo para el dedo.
const CASILLA =
  "flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-input px-1 py-1.5 text-center text-xs leading-tight font-semibold sm:text-sm has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-ring";
const ICONO_CASILLA = "h-6 w-10";

/** Para «Mi perfil»: elegir un tipo de moto, todos a la vista. */
export function OpcionesDeTipoDeMoto({ elegido }: { elegido: TipoMoto | null }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Tipo de moto</legend>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
        {TIPOS_DE_MOTO.map(({ tipo, nombre }) => (
          <label key={tipo} className={CASILLA}>
            <input type="radio" name="moto_tipo" value={tipo} defaultChecked={tipo === elegido} className="sr-only" />
            <IconoMoto tipo={tipo} className={ICONO_CASILLA} />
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
      <div className="grid grid-cols-4 gap-1.5">
        {TIPOS_DE_MOTO.filter(({ tipo }) => tipo !== "otra").map(({ tipo, nombre }) => (
          <label key={tipo} className={CASILLA}>
            <input type="checkbox" name="tipos_moto" value={tipo} defaultChecked={marcados.includes(tipo)} className="sr-only" />
            <IconoMoto tipo={tipo} className={ICONO_CASILLA} />
            {nombre}
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">No marques ninguna si puede venir cualquier moto. Si marcas alguna, solo se apuntan esas.</p>
    </fieldset>
  );
}

// Un dibujo de perfil por tipo de moto, mirando a la derecha, en un lienzo de 32 × 20 (el suelo en y = 19,5).
// Ruedas con trazo; el cuerpo relleno, que es lo que se lee de un vistazo a 20 px; horquilla y manillar con trazo.
// No pretenden ser un modelo concreto: cada uno exagera lo que distingue a su tipo.

type Dibujo = {
  ruedas: [number, number, number][];
  /** Formas rellenas: depósito, asiento, carenado, maletas… */
  cuerpo: string[];
  /** Trazos: horquilla, basculante, manillar, guardabarros. */
  lineas: string[];
  /** Faros redondos (rellenos). */
  faros?: [number, number, number][];
};

const R = 4;
const DIBUJOS: Record<TipoMoto, Dibujo> = {
  // Alta y espigada: horquilla larga, pico bajo el faro, cúpula y asiento alto.
  trail: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, 4.2]],
    cuerpo: [
      "M3 6.2 L9.5 7.4 L13.5 7.6 C14.5 5.8 17 5.2 20.5 5.6 L22.6 6.2 L22 9.2 L19 12.8 L13.6 13 L11.3 10 L6.5 9.3 Z",
      "M22.7 5.6 L22.1 1.6 L23.6 1.9 L24.6 5.8 Z",
      "M23.4 7.4 L28.3 9.4 L23.9 9.6 Z",
    ],
    lineas: ["M25.5 15.5 L22.9 6", "M6.5 15.5 L14 12"],
  },
  // Compacta: depósito musculoso, faro redondo a la vista y nada de carenado.
  naked: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, R]],
    cuerpo: ["M4 8.6 L8.5 9.8 L13 9.9 C13.6 7.5 15.8 6.4 18.4 6.5 C20.2 6.6 21.4 7.4 21.6 9 L20.8 12.6 L18.5 14.8 L13.6 14.8 L11.6 12 L7 11.4 Z"],
    lineas: ["M25.5 15.5 L22.6 7", "M21.2 6 L24 6.3", "M6.5 15.5 L13.5 13"],
    faros: [[24.6, 9.6, 1.7]],
  },
  // Carenado entero hasta abajo, cúpula baja que acaba en punta y colín muy alto.
  deportiva: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, R]],
    cuerpo: ["M2.6 6.3 L5.2 6.6 L10.6 9.6 L13.4 9.4 C14.6 7.6 17 7.2 19.5 7.5 L22 6.7 L25 7.6 L29 11.3 L25.6 12.4 L22.6 15.2 L14.6 15.6 L11.6 12.6 L6.2 10.6 Z"],
    lineas: ["M6.5 15.5 L13 13.2"],
  },
  // Larga y baja: horquilla muy tumbada, manillar alto y asiento hundido.
  custom: {
    ruedas: [[5.5, 15.5, R], [27, 15.5, 3.8]],
    cuerpo: [
      "M1.8 12.6 C2.4 10.4 5.6 10 8.4 11.4 L12.6 12 C13.6 9.6 17 8.8 20.6 9.6 L20 12.6 L17.4 16.2 L12.4 16.2 L10.6 13.6 L4.6 13.6 Z",
    ],
    lineas: ["M27 15.5 L21 4.6", "M21.6 5.6 L20 1.6 L22.4 1.6", "M5.5 15.5 L11 14.6"],
  },
  // Gran viajera: pantalla alta, maletas laterales y baúl detrás.
  turismo: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, R]],
    cuerpo: [
      "M9.4 8.8 L14 9.3 C15 7.4 17.6 7 20 7.5 L23.6 7.2 L26.8 10.8 L24.6 12.8 L18.6 15 L13.4 14.6 L11.2 11.4 Z",
      "M21.4 7.6 L20.6 1.8 L22.6 1.8 L24.4 7.4 Z",
      "M2.2 9.8 Q2.2 8.8 3.2 8.8 L9.6 8.8 Q10.6 8.8 10.6 9.8 L10.6 13.4 Q10.6 14.4 9.6 14.4 L3.2 14.4 Q2.2 14.4 2.2 13.4 Z",
      "M1.4 4.6 Q1.4 3.6 2.4 3.6 L6.8 3.6 Q7.8 3.6 7.8 4.6 L7.8 7.2 Q7.8 8 7 8 L2.2 8 Q1.4 8 1.4 7.2 Z",
    ],
    lineas: [],
  },
  // Ruedas pequeñas, plataforma plana para los pies y escudo delantero hasta el manillar.
  scooter: {
    ruedas: [[7, 16.6, 2.8], [25.4, 16.6, 2.8]],
    cuerpo: [
      "M2.6 13.6 C2.4 10.2 5 9 8 9.2 L15 9.4 C15.8 9.4 16 10 15.8 10.8 L15 12.8 L20.6 12.8 L21.8 4.4 L24 4.4 L25.4 9 C26 10.8 26 12.6 25.2 13.4 L22 14.6 L10.8 14.6 C9.8 12.8 5.4 12.2 2.6 13.6 Z",
    ],
    lineas: ["M21.4 3.4 L24.6 3.4", "M25.2 13.4 L25.4 16.6"],
  },
  // Delgada y alta: guardabarros delantero levantado, mucha horquilla y asiento plano y largo.
  enduro: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, 4.2]],
    cuerpo: [
      "M2.2 5 L8 6.4 L18.6 6.4 L21.8 5.8 L22.4 7 L19.4 8.4 L17.6 11.8 L15.2 11.8 L13 8.2 L8 8 Z",
      "M23.2 9 L29.6 8.6 L28.8 10 L23.6 10.2 Z",
    ],
    lineas: ["M25.5 15.5 L22.4 4.2", "M21 3.6 L24 3.8", "M6.5 15.5 L14.6 10.6"],
  },
  // Depósito en gota, asiento corrido, faro redondo y guardabarros que abrazan las ruedas.
  clasica: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, R]],
    cuerpo: [
      "M13 9.4 C13 7.2 16.4 6.6 20 7.6 C21.8 8.2 21.6 9.8 20 9.9 Z",
      "M5.4 9.6 Q5.4 8.6 6.4 8.6 L12.4 8.6 Q13.4 8.6 13.4 9.6 L13.4 10.6 L6 10.6 Q5.4 10.6 5.4 10 Z",
      "M13.4 11.2 L19.4 11.2 L18.6 14.8 L14.2 14.8 Z",
    ],
    lineas: ["M0.9 15.2 A5.6 5.6 0 0 1 11 12.4", "M20.4 12.4 A5.6 5.6 0 0 1 31.1 15.2", "M25.5 15.5 L22.8 6.6", "M21.4 5.8 L24.2 6", "M6.5 15.5 L13.6 12.8 L13.4 11"],
    faros: [[24.4, 9, 1.8]],
  },
  // Sin tipo concreto: una moto corriente, sin ningún rasgo exagerado.
  otra: {
    ruedas: [[6.5, 15.5, R], [25.5, 15.5, R]],
    cuerpo: ["M4.4 9 Q4.4 8.2 5.2 8.2 L19.8 8.2 Q21.6 8.2 21.6 9.6 L21 12.6 Q20.6 14.6 18.6 14.6 L13.6 14.6 L11.6 11.4 L5.2 11.4 Q4.4 11.4 4.4 10.6 Z"],
    lineas: ["M25.5 15.5 L22.8 7", "M21.4 6.2 L24.2 6.4", "M6.5 15.5 L13.2 13"],
  },
};

/**
 * Icono de la moto según su tipo. Sin tipo, la silueta neutra.
 * El dibujo es apaisado (32 × 20): en una caja cuadrada (`size-*`, por defecto `size-5`) se queda centrado sin
 * deformarse; para aprovechar el ancho, `h-* w-*` en proporción 5 : 8.
 */
export function IconoMoto({ tipo, className }: { tipo?: TipoMoto | null; className?: string }) {
  const { ruedas, cuerpo, lineas, faros = [] } = DIBUJOS[tipo ?? "otra"];
  return (
    <svg
      viewBox="0 0 32 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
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
      {cuerpo.map((d) => (
        <path key={d} d={d} fill="currentColor" strokeWidth={0.6} />
      ))}
      {faros.map(([cx, cy, r], i) => (
        <circle key={`f${i}`} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}
