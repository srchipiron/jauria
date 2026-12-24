import "server-only";
import datos from "@/lib/datos/localidades.json";
import { normalizar, provinciaDe } from "@/lib/provincias";

// Los pueblos y ciudades de España (GeoNames, CC BY 4.0; se rehace con `scripts/localidades.mjs`). Solo en el
// servidor: son ~1 MB. Lo usan el buscador de «Crea tu club o grupo» (`/api/localidades`) y `pedirAlta`, que solo
// acepta uno de la lista y pone el club en el mapa con su punto.

export type Localidad = { nombre: string; provincia: string; lat: number; lon: number };

type Fila = [string, number, number, number, number, number];
const FILAS = (datos as unknown as { filas: Fila[] }).filas;
const PROVINCIAS = (datos as { provincias: string[] }).provincias;
// Ya ordenadas: primero cabeceras de provincia, luego municipios, luego el resto; y dentro, por gente.
// Los de dos nombres vienen «Gasteiz / Vitoria»: se encuentran por cualquiera de los dos y como «Vitoria-Gasteiz».
const otrosNombres = (n: string) => {
  const partes = n.split("/").map((t) => t.trim()).filter(Boolean);
  return partes.length === 2 ? [...partes, partes.join("-"), [...partes].reverse().join("-")] : [];
};
// Como se dicen en castellano los que vienen solo con su otro nombre.
const DE_OTRA_FORMA: Record<string, string[]> = {
  Palma: ["Palma de Mallorca"],
  Girona: ["Gerona"],
  Lleida: ["Lérida"],
  Ourense: ["Orense"],
  "Castelló de la Plana": ["Castellón de la Plana"],
  "Sant Cugat del Vallès": ["San Cugat del Vallés"],
};
// «L'Hospitalet», «El Ejido», «A Coruña»: se buscan igual con artículo que sin él, y sin comas ni guiones.
const limpiar = (t: string) => normalizar(normalizar(t).replace(/[^a-z0-9]+/g, " "));
const sinArticulo = (t: string) => t.replace(/^(el|la|los|las|l|els|les|a|o|as|os|es|sa) (?=.)/, "");
const INDICE = FILAS.map((f) => {
  const n = normalizar(f[0]);
  const otros = otrosNombres(n);
  const claves = [...new Set([f[0], ...otros, ...(DE_OTRA_FORMA[f[0]] ?? [])].map((x) => sinArticulo(limpiar(x))))];
  return { f, n, otros, claves };
});

const aLocalidad = (f: Fila): Localidad => ({ nombre: f[0], provincia: PROVINCIAS[f[1]]!, lat: f[2], lon: f[3] });

/** ¿Se escriben casi igual? Hasta `tope` letras cambiadas, de más o de menos. */
function casiIgual(a: string, b: string, tope: number) {
  if (Math.abs(a.length - b.length) > tope) return false;
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let k = 1; k <= b.length; k++) nueva[k] = Math.min(nueva[k - 1]! + 1, fila[k]! + 1, fila[k - 1]! + (a[i - 1] === b[k - 1] ? 0 : 1));
    if (Math.min(...nueva) > tope) return false;
    fila = nueva;
  }
  return fila[b.length]! <= tope;
}

/** Las que encajan con lo escrito: las que se llaman así, las que empiezan así y las que tienen una palabra que empieza así. */
function encajan(texto: string, provincia: number | null): { iguales: Fila[]; empiezan: Fila[]; contienen: Fila[] } {
  const r = { iguales: [] as Fila[], empiezan: [] as Fila[], contienen: [] as Fila[] };
  const q = sinArticulo(limpiar(texto));
  if (q.length < 2) return r;
  const junto = q.replaceAll(" ", "");
  for (const { f, claves } of INDICE) {
    if (provincia !== null && f[1] !== provincia) continue;
    // Junto o separado da igual: «Santa Fe» es Santafé.
    if (claves.some((c) => c === q || c.replaceAll(" ", "") === junto)) r.iguales.push(f);
    else if (claves.some((c) => c.startsWith(q))) r.empiezan.push(f);
    else if (claves.some((c) => c.includes(` ${q}`))) r.contienen.push(f);
  }
  return r;
}

/** «Vera, Almería» o «Vera (Almería)»: el pueblo y su provincia (aunque esté a medio escribir). */
function conProvincia(texto: string): { pueblo: string; provincia: number } | null {
  const m = texto.match(/^(.+?)\s*[(,]\s*([^()]+?)\s*\)?\s*$/);
  if (!m) return null;
  const escrita = provinciaDe(m[2]!)?.nombre ?? m[2]!;
  const p = PROVINCIAS.findIndex((x) => normalizar(x).startsWith(normalizar(escrita)));
  return p < 0 ? null : { pueblo: m[1]!, provincia: p };
}

/** Hasta `cuantas` localidades para lo escrito, y si no hay ninguna, los municipios que se escriben casi igual. */
export function buscarLocalidades(texto: string, cuantas = 8): Localidad[] {
  const dos = conProvincia(texto);
  const { iguales, empiezan, contienen } = encajan(dos?.pueblo ?? texto, dos?.provincia ?? null);
  // Primero los pueblos de verdad con ese nombre exacto; las aldeas que se llaman igual, tras los que empiezan así.
  const conGente = (f: Fila) => f[4] >= 2 || f[5] >= 1000;
  const todas = [...iguales.filter(conGente), ...empiezan, ...iguales.filter((f) => !conGente(f)), ...contienen];
  if (todas.length) return todas.slice(0, cuantas).map(aLocalidad);
  const q = sinArticulo(limpiar(dos?.pueblo ?? texto));
  if (q.length < 4) return [];
  const tope = q.length >= 8 ? 2 : 1;
  return INDICE.filter((x) => x.f[4] >= 2 && x.claves.some((c) => casiIgual(q, c, tope)))
    .slice(0, cuantas)
    .map((x) => aLocalidad(x.f));
}

/** La localidad de verdad con ese nombre en esa provincia (sin tildes ni mayúsculas), o nada. */
export function localidadReal(nombre: string, provincia: string): Localidad | null {
  const n = normalizar(nombre);
  const p = PROVINCIAS.findIndex((x) => normalizar(x) === normalizar(provincia));
  if (!n || p < 0) return null;
  const f = INDICE.find((x) => x.f[1] === p && x.n === n)?.f;
  return f ? aLocalidad(f) : null;
}

/**
 * Lo que alguien ha escrito a mano sin tocar la lista: «Garrucha», «Garrucha (Almería)», «Roquetas» o «La Línea». Solo
 * vale si no hay duda: un único pueblo con ese nombre, un único municipio entre pedanías que se llaman igual, o un solo
 * sitio en toda España que encaje. Lo mal escrito no se adivina: se enseña en la lista para que lo toque.
 */
export function localidadEscrita(escrito: string): Localidad | null {
  const dos = conProvincia(escrito);
  const { iguales, empiezan, contienen } = encajan(dos?.pueblo ?? escrito, dos?.provincia ?? null);
  const municipios = iguales.filter((f) => f[4] >= 2);
  if (iguales.length === 1) return aLocalidad(iguales[0]!);
  if (iguales.length) return municipios.length === 1 ? aLocalidad(municipios[0]!) : null;
  const resto = empiezan.length ? empiezan : contienen;
  return resto.length === 1 && limpiar(escrito).length >= 5 ? aLocalidad(resto[0]!) : null;
}

/** Los pueblos (no las aldeas sin gente apuntada) a menos de `radio` km: [nombre, latitud, longitud, habitantes]. */
export function pueblosCerca(lat: number, lon: number, radio: number): [string, number, number, number][] {
  const ancho = 111.2 * Math.cos((lat * Math.PI) / 180);
  return FILAS.filter((f) => (f[4] >= 2 || f[5] >= 100) && Math.hypot((f[2] - lat) * 111.2, (f[3] - lon) * ancho) <= radio)
    .slice(0, 3000)
    .map((f) => [f[0], f[2], f[3], f[5]]);
}
