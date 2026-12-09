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
const INDICE = FILAS.map((f) => ({ f, n: normalizar(f[0]) }));

const aLocalidad = (f: Fila): Localidad => ({ nombre: f[0], provincia: PROVINCIAS[f[1]]!, lat: f[2], lon: f[3] });

/** Hasta `cuantas` localidades que empiezan (o tienen una palabra que empieza) por lo escrito. */
export function buscarLocalidades(texto: string, cuantas = 8): Localidad[] {
  const q = normalizar(texto);
  if (q.length < 2) return [];
  const empiezan: Fila[] = [];
  const contienen: Fila[] = [];
  for (const { f, n } of INDICE) {
    if (n.startsWith(q)) {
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
