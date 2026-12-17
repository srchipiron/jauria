import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { kmEntre } from "@/lib/peligros";
import type { Punto } from "@/lib/gpx";

// Cuánto sube y baja la ruta (idea sacada de Motoruta, 17/12/2026; Javi: «Sigue»). Las alturas son del modelo del
// terreno de Copernicus (90 m) que sirve gratis Open-Meteo (`/v1/elevation`, hasta 100 puntos por consulta). Se mira
// un punto por kilómetro (como mucho 300) y se guarda un mes: el terreno no cambia.
//
// Si Open-Meteo no contesta, no sale nada.
//
// Para las pruebas (y sin red): `JAURIA_ALTURAS_FICHERO` apunta a un JSON `{ "alturas": [..] }` que se reparte a lo
// largo de la ruta, sea cual sea.

const DIRECCION = process.env.JAURIA_ALTURAS_URL || "https://api.open-meteo.com/v1/elevation";
const ESPERA_MS = 6000;
const MAXIMO_DE_PUNTOS = 300;
const POR_CONSULTA = 100;
/** Para no sumar el ruido del modelo (unos metros arriba y abajo en llano), solo cuentan los cambios de 10 m o más. */
const UMBRAL_M = 10;
/** Puntos del dibujo del perfil. */
const PUNTOS_DEL_DIBUJO = 80;

export type PerfilDeRuta = {
  sube: number;
  baja: number;
  maxima: number;
  minima: number;
  /** Km de la ruta donde está lo más alto. */
  kmMaxima: number;
  kmTotales: number;
  /** El perfil para dibujarlo: [km, metros], de principio a fin. */
  perfil: [number, number][];
};

/** Un punto cada km (o más separados en rutas muy largas), con el km por el que va. */
export function muestrear(ruta: Punto[]): { punto: Punto; km: number }[] {
  const acumulado = [0];
  for (let i = 1; i < ruta.length; i++) acumulado.push(acumulado[i - 1]! + kmEntre(ruta[i - 1]!, ruta[i]!));
  const total = acumulado[acumulado.length - 1]!;
  const pasos = Math.max(1, Math.min(MAXIMO_DE_PUNTOS - 1, Math.round(total)));
  const salida: { punto: Punto; km: number }[] = [];
  let j = 1;
  for (let k = 0; k <= pasos; k++) {
    const km = (total * k) / pasos;
    while (j < acumulado.length - 1 && acumulado[j]! < km) j++;
    const [a, b] = [ruta[j - 1]!, ruta[j]!];
    const largo = acumulado[j]! - acumulado[j - 1]!;
    const f = largo > 0 ? Math.min(1, Math.max(0, (km - acumulado[j - 1]!) / largo)) : 0;
    salida.push({ punto: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], km });
  }
  return salida;
}

/** Subida, bajada, lo más alto y el dibujo, a partir de las alturas de cada muestra. Exportada para probarla sin red. */
export function calcularPerfil(kms: number[], alturas: number[]): PerfilDeRuta | null {
  if (kms.length < 2 || kms.length !== alturas.length || alturas.some((a) => !Number.isFinite(a))) return null;
  let sube = 0;
  let baja = 0;
  let referencia = alturas[0]!;
  for (const a of alturas.slice(1)) {
    const d = a - referencia;
    if (d >= UMBRAL_M) {
      sube += d;
      referencia = a;
    } else if (d <= -UMBRAL_M) {
      baja -= d;
      referencia = a;
    }
  }
  let iMax = 0;
  alturas.forEach((a, i) => {
    if (a > alturas[iMax]!) iMax = i;
  });
  const paso = Math.max(1, Math.ceil(alturas.length / PUNTOS_DEL_DIBUJO));
  const perfil: [number, number][] = [];
  for (let i = 0; i < alturas.length; i += paso) perfil.push([Math.round(kms[i]! * 10) / 10, Math.round(alturas[i]!)]);
  if (perfil[perfil.length - 1]![0] !== Math.round(kms[kms.length - 1]! * 10) / 10) {
    perfil.push([Math.round(kms[kms.length - 1]! * 10) / 10, Math.round(alturas[alturas.length - 1]!)]);
  }
  return {
    sube: Math.round(sube),
    baja: Math.round(baja),
    maxima: Math.round(alturas[iMax]!),
    minima: Math.round(Math.min(...alturas)),
    kmMaxima: Math.round(kms[iMax]!),
    kmTotales: Math.round(kms[kms.length - 1]!),
    perfil,
  };
}

async function alturasDe(puntos: Punto[]): Promise<number[] | null> {
  const fichero = process.env.JAURIA_ALTURAS_FICHERO;
  if (fichero) {
    try {
      const fijas = (JSON.parse(await readFile(path.resolve(process.cwd(), fichero), "utf8")) as { alturas: number[] }).alturas;
      return puntos.map((_, i) => fijas[Math.round((i * (fijas.length - 1)) / Math.max(1, puntos.length - 1))]!);
    } catch {
      return null;
    }
  }
  const tandas: Punto[][] = [];
  for (let i = 0; i < puntos.length; i += POR_CONSULTA) tandas.push(puntos.slice(i, i + POR_CONSULTA));
  try {
    const respuestas = await Promise.all(
      tandas.map(async (tanda) => {
        const url = new URL(DIRECCION);
        // Cuatro decimales (unos 10 m): de sobra para un modelo de 90 m.
        url.searchParams.set("latitude", tanda.map((p) => p[0].toFixed(4)).join(","));
        url.searchParams.set("longitude", tanda.map((p) => p[1].toFixed(4)).join(","));
        const r = await fetch(url, { next: { revalidate: 30 * 86_400 }, signal: AbortSignal.timeout(ESPERA_MS) });
        if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
        const datos = (await r.json()) as { elevation?: unknown };
        if (!Array.isArray(datos.elevation) || datos.elevation.length !== tanda.length) throw new Error("Alturas incompletas");
        return datos.elevation.map(Number);
      }),
    );
    return respuestas.flat();
  } catch {
    return null;
  }
}

/** Cuánto sube y baja una ruta. `null` si no hay ruta o no se saben las alturas. */
export async function perfilDeRuta(ruta: Punto[] | null): Promise<PerfilDeRuta | null> {
  if (!ruta || ruta.length < 2) return null;
  const muestras = muestrear(ruta);
  if (muestras[muestras.length - 1]!.km < 1) return null;
  const alturas = await alturasDe(muestras.map((m) => m.punto));
  return alturas ? calcularPerfil(muestras.map((m) => m.km), alturas) : null;
}
