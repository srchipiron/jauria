import { expect, test } from "@playwright/test";
import { kilometros, nombreDeGpx, puntosDeGpx, type Punto } from "../lib/gpx";
import { cercaDeLaRuta } from "../lib/peligros";
import { leerEuros } from "../lib/formato";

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
