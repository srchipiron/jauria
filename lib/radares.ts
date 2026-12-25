import type { Punto } from "@/lib/gpx";
import { distanciaATramo, kmEntre, type AvisoEnMapa } from "@/lib/peligros";

// Radares fijos y de tramo de la DGT en la ruta de una salida. Solo para prepararla: no salen con la salida en marcha ni
// en el modo en ruta (Jauría no avisa conduciendo), y nunca controles ni radares móviles. Los trae `lib/dgt.ts`.

export type Radar = {
  id: string;
  carretera: string;
  provincia: string | null;
  /** «35,4», o «30,1 al 31,4» en los de tramo. */
  km: string | null;
  deTramo: boolean;
  /** Dónde está (uno), o el principio y el final del tramo. */
  puntos: Punto[];
};
export type RadarEnRuta = Radar & {
  /** En qué km de la ruta se pasa por él: varios si se pasa más de una vez. */
  enKm: number[];
};
export type Radares = {
  /** Cuándo publicó la DGT la lista (AAAA-MM-DD): si es vieja, faltarán los nuevos, y se dice. */
  fecha: string | null;
  lista: Radar[];
};

const valores = (xml: string, etiqueta: string) => [...xml.matchAll(new RegExp(`<_0:${etiqueta}[^>]*>([^<]+)<`, "g"))].map((m) => m[1]!.trim());

/** La lista de la DGT (DATEX II v1): cabinas (un punto) y radares de tramo (dos). */
export function leerRadares(xml: string): Radares {
  const lista: Radar[] = [];
  for (const trozo of xml.split(/<_0:predefinedLocation id="/).slice(1)) {
    const id = trozo.slice(0, trozo.indexOf('"'));
    const lon = valores(trozo, "longitude").map(Number);
    const puntos = valores(trozo, "latitude").map((lat, i): Punto => [Number(lat), lon[i]!]);
    if (!id || !puntos.length || puntos.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) continue;
    const kms = valores(trozo, "referencePointDistance").map((m) => (Number(m) / 1000).toFixed(1).replace(".", ","));
    lista.push({
      id,
      carretera: valores(trozo, "roadNumber")[0] ?? "Carretera",
      provincia: enLlano(/<_0:administrativeArea>\s*<_0:value[^>]*>([^<]+)</.exec(trozo)?.[1]),
      km: kms.length > 1 && kms[0] !== kms[1] ? `${kms[0]} al ${kms[1]}` : kms[0] ?? null,
      deTramo: puntos.length > 1,
      // La DGT pone primero el final del tramo y luego el principio.
      puntos: puntos.slice(0, 2).reverse(),
    });
  }
  return { fecha: valores(xml, "publicationTime")[0]?.slice(0, 10) ?? null, lista };
}

/** «CORUÑA, A» → «A Coruña»; «VALENCIA/VALÈNCIA» → «Valencia». */
function enLlano(provincia: string | undefined): string | null {
  if (!provincia) return null;
  const [nombre, articulo] = provincia.split("/")[0]!.trim().split(", ");
  return (articulo ? `${articulo} ${nombre}` : nombre!).toLowerCase().replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());
}

/**
 * A cuánto del trazado, como mucho. Medido con 30 al azar: todos a menos de 20 m de su carretera. Lo demás es para las
 * rutas largas, que se guardan con menos puntos y cortan algo las curvas.
 */
const PEGADO_KM = 0.05;

/** Los que están en la propia ruta (no en la carretera de al lado), por orden de paso. */
export function radaresEnLaRuta(lista: Radar[], ruta: Punto[] | null): RadarEnRuta[] {
  if (!ruta || ruta.length < 2) return [];
  const margen = 0.01;
  let [s, n, o, e] = [90, -90, 180, -180];
  for (const [lat, lon] of ruta) [s, n, o, e] = [Math.min(s, lat), Math.max(n, lat), Math.min(o, lon), Math.max(e, lon)];
  const cerca = lista.filter((r) => r.puntos.every(([lat, lon]) => lat > s - margen && lat < n + margen && lon > o - margen && lon < e + margen));
  if (!cerca.length) return [];
  const hasta = [0];
  for (let i = 1; i < ruta.length; i++) hasta.push(hasta[i - 1]! + kmEntre(ruta[i - 1]!, ruta[i]!));

  /** Los km en que se pasa pegado a un punto: uno por pasada (a la ida y a la vuelta son dos). */
  const pasadas = (p: Punto): number[] => {
    const veces: { d: number; km: number; ultimo: number }[] = [];
    for (let i = 1; i < ruta.length; i++) {
      const [a, b] = [ruta[i - 1]!, ruta[i]!];
      if (Math.max(a[0], b[0]) + margen < p[0] || Math.min(a[0], b[0]) - margen > p[0]) continue;
      const [d, f] = distanciaATramo(p, a, b);
      if (d > PEGADO_KM) continue;
      const km = hasta[i - 1]! + (hasta[i]! - hasta[i - 1]!) * f;
      const esta = veces.at(-1);
      if (!esta || km - esta.ultimo > 1) veces.push({ d, km, ultimo: km });
      else Object.assign(esta, d < esta.d ? { d, km } : {}, { ultimo: km });
    }
    return veces.map((v) => v.km);
  };
  const salida: (RadarEnRuta & { deCara: boolean })[] = [];
  for (const r of cerca) {
    if (!r.deTramo) {
      const enKm = pasadas(r.puntos[0]!).map(Math.round);
      if (enKm.length) salida.push({ ...r, enKm, deCara: true });
      continue;
    }
    // Los de tramo cuentan si se va de una punta a la otra por él: cruzar por una, o ir por otro camino, no es hacerlo.
    const [ini, fin] = r.puntos as [Punto, Punto];
    const puntas = [...pasadas(ini).map((km) => ({ km, punta: 0 })), ...pasadas(fin).map((km) => ({ km, punta: 1 }))].sort((x, y) => x.km - y.km);
    const recto = kmEntre(ini, fin);
    const enKm: number[] = [];
    let deCara = false;
    for (let i = 1; i < puntas.length; i++) {
      const [uno, dos] = [puntas[i - 1]!, puntas[i]!];
      if (uno.punta === dos.punta || dos.km - uno.km > recto * 2 + 1) continue;
      if (!enKm.length) deCara = uno.punta === 0;
      enKm.push(Math.round(uno.km));
      i++;
    }
    if (enKm.length) salida.push({ ...r, enKm, deCara });
  }
  // Hay sitios con uno por sentido: es el mismo radar para quien pasa. Se queda el del sentido en que se va.
  salida.sort((a, b) => a.enKm[0]! - b.enKm[0]! || Number(b.deCara) - Number(a.deCara));
  const juntos = (a: Punto[], b: Punto[]) => a.every((p, i) => kmEntre(p, b[i]!) < 0.2);
  const mismo = (a: Radar, b: Radar) => a.carretera === b.carretera && a.deTramo === b.deTramo && (juntos(a.puntos, b.puntos) || juntos(a.puntos, [...b.puntos].reverse()));
  return salida.filter((r, i) => !salida.slice(0, i).some((x) => mismo(x, r))).map(({ deCara: _, ...r }) => r);
}

/** Para el mapa: uno por radar (los de tramo, en su principio). */
export function radaresParaElMapa(radares: RadarEnRuta[]): AvisoEnMapa[] {
  return radares.map((r) => ({
    id: `radar-${r.id}`,
    tipo: "otro",
    nota: null,
    lat: r.puntos[0]![0],
    lon: r.puntos[0]![1],
    origen: "radar",
    rotulo: `${r.deTramo ? "Radar de tramo" : "Radar fijo"} · ${r.carretera}${r.km ? `, km ${r.km}` : ""}`,
  }));
}
