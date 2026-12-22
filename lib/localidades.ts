import "server-only";
import datos from "@/lib/datos/localidades.json";
import { normalizar } from "@/lib/provincias";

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
const INDICE = FILAS.map((f) => {
  const n = normalizar(f[0]);
  return { f, n, otros: otrosNombres(n) };
});

const aLocalidad = (f: Fila): Localidad => ({ nombre: f[0], provincia: PROVINCIAS[f[1]]!, lat: f[2], lon: f[3] });

/** Hasta `cuantas` localidades que empiezan (o tienen una palabra que empieza) por lo escrito. */
export function buscarLocalidades(texto: string, cuantas = 8): Localidad[] {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empiezan: Fila[] = [];
  const contienen: Fila[] = [];
  for (const { f, n, otros } of INDICE) {
    if (n.startsWith(q) || otros.some((o) => o.startsWith(q))) {
      empiezan.push(f);
      if (empiezan.length >= cuantas) break;
    } else if (contienen.length < cuantas && (n.includes(` ${q}`) || n.includes(`-${q}`) || n.includes(`/${q}`))) {
      contienen.push(f);
    }
  }
  return [...empiezan, ...contienen].slice(0, cuantas).map(aLocalidad);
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
 * Lo que alguien ha escrito a mano sin tocar la lista: «Garrucha», «Garrucha (Almería)» o «Garrucha, Almería». Solo vale
 * si no hay duda: un único pueblo con ese nombre, o un único municipio de verdad entre pedanías que se llaman igual.
 */
export function localidadEscrita(escrito: string): Localidad | null {
  const conProvincia = escrito.match(/^(.+?)\s*[(,]\s*([^()]+?)\s*\)?\s*$/);
  if (conProvincia) {
    const l = localidadReal(conProvincia[1]!, conProvincia[2]!);
    if (l) return l;
  }
  const n = normalizar(escrito);
  if (n.length < 2) return null;
  // «Donostia / San Sebastián»: vale cualquiera de los dos nombres.
  const iguales = INDICE.filter((x) => x.n === n || x.otros.includes(n)).map((x) => x.f);
  const municipios = iguales.filter((f) => f[4] >= 2);
  const unico = iguales.length === 1 ? iguales[0] : municipios.length === 1 ? municipios[0] : undefined;
  return unico ? aLocalidad(unico) : null;
}
