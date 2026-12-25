import { curvasDe, repetido, sinEntrarYSalir } from "@/lib/curvas";
import { kilometros, type Punto } from "@/lib/gpx";
import type { Camino } from "@/lib/ruta-por-carretera";

// «Proponme una ruta»: una vuelta que sale de un sitio y acaba en él, de los km que se pidan y hacia donde se quiera.
// Los pasos son pueblos de verdad, repartidos en un redondel que empieza y acaba en la salida; el camino lo pone el
// mismo servidor de rutas que al dibujar.

export const RUMBOS = ["norte", "este", "sur", "oeste"] as const;
export type Rumbo = (typeof RUMBOS)[number];
export const GRADOS: Record<Rumbo, number> = { norte: 0, este: 90, sur: 180, oeste: 270 };
export const KM_MINIMOS = 40;
export const KM_MAXIMOS = 400;

/** Un municipio: nombre, latitud, longitud y habitantes (lo que da `/api/pueblos-cerca`). */
export type Pueblo = [string, number, number, number];

const RAD = Math.PI / 180;
/** Lo que alarga la carretera respecto al redondel dibujado sobre el mapa, de media. */
const RODEO = 1.35;

/**
 * Los sitios ideales de paso. `grados` es hacia dónde sale (0, norte) y `escala` estira o encoge el redondel cuando la
 * primera prueba sale larga o corta.
 */
function redondel(salida: Punto, km: number, grados: number, escala = 1): { puntos: Punto[]; radioKm: number } {
  const radioKm = (km / (2 * Math.PI * RODEO)) * escala;
  const pasos = km < 90 ? 3 : km < 200 ? 4 : 5;
  const mover = (de: Punto, rumbo: number, d: number): Punto => [
    de[0] + (d * Math.cos(rumbo * RAD)) / 111.2,
    de[1] + (d * Math.sin(rumbo * RAD)) / (111.2 * Math.cos(de[0] * RAD)),
  ];
  const centro = mover(salida, grados, radioKm);
  const puntos = Array.from({ length: pasos }, (_, i) => mover(centro, grados + 180 + (360 / (pasos + 1)) * (i + 1), radioKm));
  return { puntos, radioKm };
}

/** Los pueblos por los que pasaría una vuelta: el más cercano a cada sitio del redondel, sin repetir. */
export function pasosDeLaVuelta(salida: Punto, km: number, grados: number, escala: number, pueblos: Pueblo[]): Pueblo[] {
  const { puntos, radioKm } = redondel(salida, km, grados, escala);
  const lejos = (p: Punto, q: Pueblo) => Math.hypot((p[0] - q[1]) * 111.2, (p[1] - q[2]) * 111.2 * Math.cos(p[0] * RAD));
  const cerca = pueblos.filter((q) => lejos(salida, q) > radioKm * 0.35);
  const pasos: Pueblo[] = [];
  for (const p of puntos) {
    let mejor: Pueblo | null = null;
    let distancia = radioKm * 0.7;
    for (const q of cerca) {
      if (pasos.includes(q)) continue;
      // Mejor un pueblo que cruzar una ciudad.
      const d = lejos(p, q) * (q[3] > 30000 ? 1.8 : 1);
      if (d < distancia) [mejor, distancia] = [q, d];
    }
    if (mejor) pasos.push(mejor);
  }
  return pasos;
}

/** `clave` identifica por dónde va, para no proponer dos veces la misma. */
export type Vuelta = { marcas: Punto[]; por: string[]; clave: string };

/**
 * Prueba unas cuantas vueltas y se queda con la mejor: que mida lo pedido, que no pase dos veces por la misma carretera
 * y, a igualdad, la de más curvas. `null` si por ahí no sale ninguna decente (el mar, la frontera) o no hay servidor.
 */
export async function proponerVuelta(
  { salida, km, grados, pueblos, vistas: yaVistas = [] }: { salida: Punto; km: number; grados: number; pueblos: Pueblo[]; vistas?: string[] },
  camino: (marcas: Punto[]) => Promise<Camino | null>,
  pruebas = 5,
): Promise<Vuelta | null> {
  const hechas: { vuelta: Vuelta; nota: number; vale: boolean; movida: boolean }[] = [];
  let buenas = 0;
  let escala = 1;
  const nota = (ruta: Punto[]) => {
    const mide = kilometros(ruta) / km;
    const doble = repetido(ruta);
    return {
      mide,
      doble,
      n: Math.abs(mide - 1) * 2.5 + doble * 2 - Math.min(300, curvasDe(ruta)?.giro ?? 0) / 1000,
      buena: Math.abs(mide - 1) < 0.2 && doble < 0.12,
      vale: mide > 0.75 && mide < 1.3 && doble < 0.22,
    };
  };
  const vistas = new Set(yaVistas);
  for (const giro of [0, 22, -22, 40, -40, 12, -12]) {
    if (pruebas <= 0 || buenas >= 2) break;
    const pasos = pasosDeLaVuelta(salida, km, grados + giro, escala, pueblos);
    const clave = pasos.map((p) => p[0]).join("|");
    if (pasos.length < 2 || vistas.has(clave)) continue;
    vistas.add(clave);
    pruebas--;
    const marcas: Punto[] = [salida, ...pasos.map((p): Punto => [p[1], p[2]]), salida];
    const c = await camino(marcas);
    // Sin servidor a la primera, no se insiste.
    if (!c) {
      if (!hechas.length) return null;
      continue;
    }
    const limpia = sinEntrarYSalir(c.puntos, marcas);
    const v = nota(limpia.ruta);
    if (v.buena) buenas++;
    hechas.push({ vuelta: { marcas: limpia.marcas, por: pasos.map((p) => p[0]), clave }, nota: v.n, vale: v.vale, movida: limpia.marcas.some((m, j) => m !== marcas[j]) });
    // La siguiente, corregida: si esta ha salido larga o corta, se encoge o se estira el redondel (sin pasarse).
    if (v.doble < 0.4) escala = Math.min(1.8, Math.max(0.6, escala / Math.min(1.5, Math.max(0.67, v.mide))));
  }
  // Al quitar un «entrar y salir», el paso se ha llevado al cruce: se comprueba que el camino de verdad sigue valiendo.
  for (const h of hechas.filter((x) => x.vale).sort((a, b) => a.nota - b.nota).slice(0, 3)) {
    if (!h.movida) return h.vuelta;
    const c = await camino(h.vuelta.marcas);
    if (c && nota(c.puntos).vale) return h.vuelta;
  }
  return null;
}
