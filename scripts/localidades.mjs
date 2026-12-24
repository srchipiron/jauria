// Hace `lib/datos/localidades.json`: los pueblos y ciudades de España con su provincia y su punto, para «Crea tu club o
// grupo» (solo se puede elegir uno de verdad y el club sale ya en el mapa). Fuente: GeoNames (CC BY 4.0), ficheros
// `ES.txt` y `admin2Codes.txt` de https://download.geonames.org/export/dump/.
//
// Uso: node scripts/localidades.mjs <carpeta con ES.txt y admin2Codes.txt>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const carpeta = process.argv[2];
if (!carpeta) throw new Error("Falta la carpeta con ES.txt y admin2Codes.txt");

const { PROVINCIAS, provinciaDe } = await import("../lib/provincias.ts");

// Código de provincia de GeoNames (ES.51.AL) → índice en PROVINCIAS.
const provincia = new Map();
for (const linea of readFileSync(join(carpeta, "admin2Codes.txt"), "utf8").split("\n")) {
  const [codigo, nombre, ascii] = linea.split("\t");
  if (!codigo?.startsWith("ES.")) continue;
  const candidatos = [nombre, ascii].flatMap((n) => (n ?? "").split(/\s*\/\s*/))
    .map((n) => n.replace(/^(Provincia de |Província de |Provincia da |Provincia d'|Província d'|Province of |Provincia |Província )/i, "").trim());
  const p = candidatos.map((c) => provinciaDe(c)).find(Boolean);
  if (!p) console.warn("Sin provincia:", codigo, nombre);
  else provincia.set(codigo, PROVINCIAS.indexOf(p));
}

// Municipios primero (cabeceras), luego el resto de núcleos. Fuera barrios (PPLX), abandonados, históricos…
const PESO = { PPLC: 4, PPLA: 4, PPLA2: 3, PPLA3: 2, PPLA4: 2, PPL: 1 };
const vistos = new Map();
for (const linea of readFileSync(join(carpeta, "ES.txt"), "utf8").split("\n")) {
  const c = linea.split("\t");
  if (c[6] !== "P" || !(c[7] in PESO)) continue;
  const p = provincia.get(`ES.${c[10]}.${c[11]}`);
  if (p === undefined) continue;
  // En GeoNames viene sin tilde.
  const nombre = c[1].trim() === "Cadiz" ? "Cádiz" : c[1].trim();
  // Conventos, fincas y demás con nombres larguísimos: fuera.
  if (nombre.length > 40) continue;
  const fila = [nombre, p, Number(Number(c[4]).toFixed(4)), Number(Number(c[5]).toFixed(4)), PESO[c[7]], Number(c[14]) || 0];
  // El mismo nombre en la misma provincia: se queda el de más peso (o más gente).
  const clave = `${nombre.toLowerCase()}|${p}`;
  const antes = vistos.get(clave);
  if (!antes || fila[4] > antes[4] || (fila[4] === antes[4] && fila[5] > antes[5])) vistos.set(clave, fila);
}
const filas = [...vistos.values()].sort((a, b) => b[4] - a[4] || b[5] - a[5] || a[0].localeCompare(b[0], "es"));
writeFileSync(
  join(import.meta.dirname, "../lib/datos/localidades.json"),
  JSON.stringify({ fuente: "GeoNames (geonames.org), CC BY 4.0", provincias: PROVINCIAS.map((p) => p.nombre), filas }),
);
console.log(`${filas.length} localidades`);
