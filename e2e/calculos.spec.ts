import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { kilometros, nombreDeGpx, puntosDeGpx, type Punto } from "../lib/gpx";
import { cercaDeLaRuta } from "../lib/peligros";
import { canalDeAviso, enlaceDeAviso } from "../lib/avisos";
import { leerRadares, radaresEnLaRuta } from "../lib/radares";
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

test("los radares de la DGT: solo los de la propia carretera, por orden de paso y una vez aunque haya uno por sentido", () => {
  const { fecha, lista } = leerRadares(readFileSync("e2e/datos/dgt/radares.xml", "utf8"));
  expect(fecha).toBe("2025-12-18");
  expect(lista).toHaveLength(7);
  expect(lista.at(-1)).toMatchObject({ carretera: "AC-14", provincia: "A Coruña", km: "1,2", deTramo: false });
  const ruta: Punto[] = [[36.971, -2.605], [36.989, -2.642], [37.008, -2.681], [37.031, -2.715], [37.059, -2.739], [37.088, -2.748], [37.115, -2.731], [37.134, -2.698], [37.142, -2.656]];
  const enRuta = radaresEnLaRuta(lista, ruta);
  // Ni el de la carretera de al lado (a 200 m) ni el de tramo que solo se toca por una punta.
  expect(enRuta.map((r) => [r.enKm, r.carretera, r.km, r.deTramo])).toEqual([
    [[4], "A-348", "45,3", false],
    [[19], "A-337", "12,0 al 18,5", true],
  ]);
  // Al revés, el de tramo es el del otro sentido y cuenta desde donde se entra.
  const total = kilometros(ruta);
  const [tramo, fijo] = radaresEnLaRuta(lista, [...ruta].reverse());
  expect(tramo).toMatchObject({ carretera: "A-337", km: "18,5 al 12,0" });
  expect(Math.abs(tramo!.enKm[0]! - (total - 19 - kilometros([[37.088, -2.748], [37.115, -2.731]])))).toBeLessThanOrEqual(1);
  expect(Math.abs(fijo!.enKm[0]! - (total - 4))).toBeLessThanOrEqual(1);
  // Ida y vuelta por la misma carretera: el mismo radar, dos veces.
  const idaYVuelta = radaresEnLaRuta(lista, [...ruta, ...[...ruta].reverse().slice(1)]);
  expect(idaYVuelta.map((r) => [r.carretera, r.enKm.length])).toEqual([["A-348", 2], ["A-337", 2]]);
  expect(radaresEnLaRuta(lista, null)).toEqual([]);
});

test("el aviso del 1 de enero lleva al resumen del año que acaba de terminar", () => {
  const aviso = { tipo: "anio", ref: "x", titulo: "Así ha quedado 2026", cuantos: 1, ultimo: "2027-01-01T10:00:00+00:00" } as const;
  expect(enlaceDeAviso("demo", aviso)).toBe("/c/demo/resumen/2026");
  expect(canalDeAviso(aviso)).toBe("anio");
});
