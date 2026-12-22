import type * as React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...clases: ClassValue[]) {
  return twMerge(clsx(clases));
}

/**
 * Un texto pintado con su propio color (el de un rango o un nivel de logro). En claro, el CSS lo oscurece con
 * `--tinta` para que se lea sobre papel (4,5:1); en oscuro se queda tal cual. Sin color, no pinta nada.
 */
export function tinta(color: string | null | undefined): React.CSSProperties | undefined {
  return color ? ({ color, "--tinta": color } as React.CSSProperties) : undefined;
}

/** Un parámetro de la dirección, aunque venga repetido (`?q=a&q=b` llega como lista). */
export function unValor(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}
