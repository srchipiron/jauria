import type { Punto } from "@/lib/gpx";

// Cuántas curvas tiene una ruta, sacado de su forma: lo que gira el trazado en cada kilómetro. No dice nada del asfalto,
// las vistas ni el tráfico. Sirve para una dibujada, importada o grabada; sin nada de fuera.

/** Cada cuánto se mira el rumbo: las rutas guardadas traen un punto cada 50-100 m, y así todas se miden igual. */
const PASO_M = 100;
/** Grados que gira por km. Medido en carreteras de verdad (ver `docs/memoria/historia.md`, v0.89.74). */
const NIVELES = [
  { desde: 330, nombre: "muchísimas curvas" },
  { desde: 200, nombre: "muchas curvas" },
  { desde: 100, nombre: "bastantes curvas" },
  { desde: 45, nombre: "algunas curvas" },
  { desde: 0, nombre: "pocas curvas" },
] as const;
/** Desde aquí, un trozo se cuenta como revirado. */
export const REVIRADO = 200;

const RAD = Math.PI / 180;
const metros = (a: Punto, b: Punto) => {
  const x = (b[1] - a[1]) * RAD * Math.cos(((a[0] + b[0]) / 2) * RAD);
  const y = (b[0] - a[0]) * RAD;
  return Math.hypot(x, y) * 6371000;
};

/** La ruta con un punto cada `paso` metros. */
export function cadaTantos(ruta: Punto[], paso: number): Punto[] {
  if (ruta.length < 2) return ruta;
  const salida: Punto[] = [ruta[0]!];
  let falta = paso;
  for (let i = 1; i < ruta.length; i++) {
    const a = ruta[i - 1]!;
    const b = ruta[i]!;
    const largo = metros(a, b);
    let hecho = 0;
    while (largo - hecho >= falta) {
      hecho += falta;
      const t = hecho / largo;
      salida.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      falta = paso;
    }
    falta -= largo - hecho;
  }
  return salida;
}

export type Curvas = {
  /** Grados que gira por km, de media. */
  giro: number;
  /** «bastantes curvas». */
  nombre: string;
  /** El trozo más revirado, en km desde la salida, si hay uno que destaque. */
  mejor: { desde: number; hasta: number } | null;
};

/** `null` si es demasiado corta para decir algo (menos de 5 km). */
export function curvasDe(ruta: Punto[]): Curvas | null {
  const puntos = cadaTantos(ruta, PASO_M);
  if (puntos.length < 5000 / PASO_M) return null;
  // Lo que gira en cada punto. Más de 150° no es una curva: es dar la vuelta en el sitio.
  const giros: number[] = [];
  for (let i = 1; i < puntos.length - 1; i++) {
    const [a, b, c] = [puntos[i - 1]!, puntos[i]!, puntos[i + 1]!];
    const cos = Math.cos(b[0] * RAD);
    const uno = Math.atan2((b[1] - a[1]) * cos, b[0] - a[0]);
    const dos = Math.atan2((c[1] - b[1]) * cos, c[0] - b[0]);
    let g = Math.abs(dos - uno) / RAD;
    if (g > 180) g = 360 - g;
    giros.push(g > 150 ? 0 : g);
  }
  const km = (giros.length * PASO_M) / 1000;
  const giro = giros.reduce((n, g) => n + g, 0) / km;
  const nombre = NIVELES.find((n) => giro >= n.desde)!.nombre;

  // El mejor trozo: ventana de 5 km (o un cuarto de la ruta, si es corta) que más gira; se alarga mientras siga revirado.
  const ventana = Math.max(20, Math.min(50, Math.floor(giros.length / 4)));
  const suma = [0];
  for (const g of giros) suma.push(suma[suma.length - 1]! + g);
  const media = (i: number, j: number) => ((suma[j]! - suma[i]!) / (j - i)) * (1000 / PASO_M);
  let i = 0;
  for (let k = 1; k + ventana <= giros.length; k++) if (media(k, k + ventana) > media(i, i + ventana)) i = k;
  let j = i + ventana;
  const vale = Math.max(REVIRADO, giro * 1.3);
  let mejor: Curvas["mejor"] = null;
  if (media(i, j) >= vale) {
    while (j + 10 <= giros.length && media(j, j + 10) >= REVIRADO) j += 10;
    while (i - 10 >= 0 && media(i - 10, i) >= REVIRADO) i -= 10;
    // Si lo revirado es casi toda la ruta, no hay un trozo que señalar.
    if (j - i < giros.length * 0.7) mejor = { desde: Math.round((i * PASO_M) / 1000), hasta: Math.round((j * PASO_M) / 1000) };
  }
  return { giro: Math.round(giro), nombre, mejor };
}

/**
 * Cuánto de la ruta se hace dos veces (0 a 1): ir y volver por la misma carretera. Se mira en una cuadrícula de unos
 * 60 m, sin contar los puntos seguidos.
 */
export function repetido(ruta: Punto[]): number {
  const puntos = cadaTantos(ruta, 60);
  const celda = 0.0006;
  const donde = new Map<string, number[]>();
  puntos.forEach((p, i) => {
    const k = `${Math.round(p[0] / celda)}|${Math.round(p[1] / celda)}`;
    (donde.get(k) ?? donde.set(k, []).get(k)!).push(i);
  });
  let dos = 0;
  puntos.forEach((p, i) => {
    const [f, c] = [Math.round(p[0] / celda), Math.round(p[1] / celda)];
    for (let df = -1; df <= 1; df++)
      for (let dc = -1; dc <= 1; dc++) if (donde.get(`${f + df}|${c + dc}`)?.some((j) => Math.abs(j - i) > 8)) return void dos++;
  });
  return puntos.length ? dos / puntos.length : 0;
}

/**
 * Los pasos que obligan a entrar en un pueblo y salir por donde se entró, llevados al cruce: así la ruta pasa de largo.
 * Devuelve también el camino ya sin esos trozos, para valorarlo sin volver a pedirlo.
 */
export function sinEntrarYSalir(ruta: Punto[], marcas: Punto[]): { marcas: Punto[]; ruta: Punto[] } {
  const puntos = cadaTantos(ruta, 40);
  const fuera: [number, number][] = [];
  let desde = 0;
  const nuevas = marcas.map((m, n) => {
    if (n === 0 || n === marcas.length - 1) return m;
    let i = desde;
    for (let k = desde; k < puntos.length; k++) if (metros(puntos[k]!, m) < metros(puntos[i]!, m)) i = k;
    desde = i;
    // Hacia los dos lados a la vez: mientras la ida y la vuelta van pegadas, es la misma carretera. `vuelta` no baja al
    // ritmo exacto de la ida (las rotondas y los dos sentidos miden distinto), así que se busca un poco alrededor.
    let ida = i;
    let vuelta = i;
    for (;;) {
      const a = ida - 1;
      if (a < 0) break;
      let b = -1;
      for (let d = 0; d <= 8 && b < 0; d++) if (vuelta + d < puntos.length && metros(puntos[a]!, puntos[vuelta + d]!) < 45) b = vuelta + d;
      if (b < 0) break;
      ida = a;
      vuelta = b;
    }
    if (i - ida < 8) return m;
    fuera.push([ida, vuelta]);
    const [a, b] = puntos[Math.max(0, ida - 2)]!;
    return [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5] as Punto;
  });
  return { marcas: nuevas, ruta: puntos.filter((_, i) => !fuera.some(([a, b]) => i > a && i < b)) };
}
