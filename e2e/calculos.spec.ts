import { expect, test } from "@playwright/test";
import { kilometros, nombreDeGpx, puntosDeGpx, type Punto } from "../lib/gpx";
import { cercaDeLaRuta } from "../lib/peligros";
import { leerEuros } from "../lib/formato";
import { puestoEn, rival, temporadaPorCerrar, type Progreso } from "../lib/manada";

// Cuentas que no necesitan la app abierta (van con el recorrido porque es lo que pasa la comprobación de cada petición).

const pista = (puntos: string[]) => `<trk><name>Uno</name><trkseg>${puntos.join("")}</trkseg></trk>`;
const p = (lat: string, lon: string) => `<trkpt lat="${lat}" lon="${lon}"><ele>3</ele></trkpt>`;

test("un GPX con varias pistas: juntas si una sigue a la otra; si no, la más larga", () => {
  const seguidas = `<gpx>${pista([p("37.0", "-2.0"), p("37.1", "-2.0")])}${pista([p("37.11", "-2.0"), p("37.2", "-2.0")])}</gpx>`;
  expect(puntosDeGpx(seguidas)).toHaveLength(4);
  const sueltas = `<gpx>${pista([p("37.0", "-2.0"), p("37.1", "-2.0")])}${pista([p("42.0", "-8.0"), p("42.5", "-8.0"), p("42.6", "-8.0")])}</gpx>`;
  expect(puntosDeGpx(sueltas)).toHaveLength(3);
  expect(kilometros(puntosDeGpx(sueltas))).toBeLessThan(100);
});

test("un GPX con prefijos, comas, un 0,0 al principio, puntos de Garmin y letras en clave se entiende", () => {
  expect(puntosDeGpx(`<gpx:gpx><gpx:trk><gpx:trkseg><gpx:trkpt lat="0" lon="0"/><gpx:trkpt lat="37,5" lon="-2,1"/><gpx:trkpt lat="37,6" lon="-2,1"/></gpx:trkseg></gpx:trk></gpx:gpx>`)).toEqual([
    [37.5, -2.1],
    [37.6, -2.1],
  ]);
  const garmin = `<gpx><rte><name>Ca&#241;ada &#xE1;spera</name><rtept lat="37" lon="-2"><extensions><gpxx:RoutePointExtension><gpxx:rpt lat="37.1" lon="-2"/><gpxx:rpt lat="37.2" lon="-2"/></gpxx:RoutePointExtension></extensions></rtept><rtept lat="37.3" lon="-2"/></rte></gpx>`;
  expect(puntosDeGpx(garmin)).toHaveLength(4);
  expect(nombreDeGpx(garmin)).toBe("Cañada áspera");
});

test("un aviso en mitad de una recta larga cuenta como «en la ruta»", () => {
  const ruta: Punto[] = [
    [37, -2],
    [37, -2.5],
  ];
  const avisos = [
    { id: "medio", lat: 37.003, lon: -2.25 },
    { id: "lejos", lat: 37.05, lon: -2.25 },
  ];
  expect(cercaDeLaRuta(avisos, ruta, null).map((a) => a.id)).toEqual(["medio"]);
  expect(cercaDeLaRuta(avisos, null, [37.05, -2.251]).map((a) => a.id)).toEqual(["lejos"]);
});

test("«1.200» son mil doscientos euros", () => {
  expect(leerEuros("1.200")).toBe(1200);
  expect(leerEuros("12,5")).toBe(12.5);
});

test("en la liga, con los mismos puntos el mismo puesto, también en «Vas 2º»", () => {
  const liga = [["ana", 746], ["bea", 526], ["cris", 526], ["dani", 100]].map(([usuario_id, puntos]) => ({ usuario_id, puntos }) as unknown as Progreso);
  // Auditoría del 25/12/2026: cris salía segunda en la clasificación, y «vas 3º» y con el bronce en el resumen del año.
  expect(rival(liga, "cris")).toMatchObject({ puesto: 2, distancia: 1 });
  expect(rival(liga, "dani")).toMatchObject({ puesto: 4, distancia: 427 });
  expect(liga.map((_, i) => puestoEn(liga, i))).toEqual([1, 2, 2, 4]);
});

test("del 1 al 14 de enero, en hora peninsular, se enseña cómo quedó el año que acaba de terminar", () => {
  expect(temporadaPorCerrar(new Date("2026-12-31T22:59:00Z"))).toBeNull();
  // Las doce campanadas: en la península ya es 1 de enero.
  expect(temporadaPorCerrar(new Date("2026-12-31T23:00:00Z"))).toBe(2026);
  expect(temporadaPorCerrar(new Date("2027-01-14T22:59:00Z"))).toBe(2026);
  // El 15 a las 00:00 lo guarda el palmarés.
  expect(temporadaPorCerrar(new Date("2027-01-14T23:00:00Z"))).toBeNull();
});
