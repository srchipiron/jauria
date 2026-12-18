// Las gasolineras de toda España con el precio de hoy, en un fichero pequeño para la app (`lib/gasolineras.ts`).
//
// Los servidores de la app (Vercel) no consiguen respuesta del Ministerio: ni del JSON de toda España
// (sedeaplicaciones.minetur.gob.es, 503) ni del buscador del Geoportal (17/12/2026: Javi no veía la sección). Por eso
// lo baja GitHub dos veces al día (.github/workflows/gasolineras.yml), provincia a provincia del buscador del Geoportal,
// y lo deja en el almacén de las fotos (R2) como `datos/gasolineras.json`, que la app lee de ahí.
//
// Uso: node scripts/gasolineras.mjs salida.json
// Cada gasolinera: [id, lat, lon, rótulo, pueblo, precio 95, precio 98, abre 24 h] (lo mismo que `Resumida`).

import { writeFile } from "node:fs/promises";

const URL = "https://geoportalgasolineras.es/geoportal/rest/busquedaEstaciones";
const PRODUCTO_95 = 1;
const PRODUCTO_98 = 3;
const salida = process.argv[2] ?? "gasolineras.json";

async function pedir(provincia, producto) {
  for (let intento = 1; intento <= 3; intento++) {
    try {
      const r = await fetch(URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
        body: JSON.stringify({ tipoEstacion: "EESS", idProvincia: provincia, idProducto: producto }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = await r.json();
      return Array.isArray(json?.estaciones) ? json.estaciones : [];
    } catch (e) {
      if (intento === 3) throw new Error(`Provincia ${provincia}, producto ${producto}: ${e.message}`);
      await new Promise((h) => setTimeout(h, 2000 * intento));
    }
  }
}

function capitalizar(texto, lugar = false) {
  const bonito = String(texto ?? "")
    .trim()
    .toLocaleLowerCase("es-ES")
    .replace(/(^|[\s\-/(])(\p{L})/gu, (_, antes, letra) => antes + letra.toLocaleUpperCase("es-ES"));
  return lugar ? bonito.replace(/(?<=\S\s)(De|Del|La|Las|Los|El|Y)(?=\s)/gu, (p) => p.toLocaleLowerCase("es-ES")) : bonito;
}

const precio = (p) => (typeof p === "number" && Number.isFinite(p) && p > 0 ? p : null);
const todas = new Map();
let fallos = 0;

for (let n = 1; n <= 52; n++) {
  const provincia = String(n).padStart(2, "0");
  let g95, g98;
  try {
    // Una provincia detrás de otra, para no cargar al Geoportal.
    g95 = await pedir(provincia, PRODUCTO_95);
    g98 = await pedir(provincia, PRODUCTO_98);
  } catch (e) {
    fallos++;
    console.error(e.message);
    continue;
  }
  const por98 = new Map(g98.filter((g) => g.estacion?.id != null && precio(g.precio) !== null).map((g) => [String(g.estacion.id), precio(g.precio)]));
  const anadir = (g, p95) => {
    const e = g.estacion;
    if (!e || e.id == null || e.tipoVenta === "R") return;
    const id = String(e.id);
    if (todas.has(id) || typeof e.coordenadaY_dec !== "number" || typeof e.coordenadaX_dec !== "number") return;
    const p98 = por98.get(id) ?? null;
    if (p95 === null && p98 === null) return;
    todas.set(id, [
      id,
      Math.round(e.coordenadaY_dec * 1e5) / 1e5,
      Math.round(e.coordenadaX_dec * 1e5) / 1e5,
      capitalizar(e.rotulo ?? "Gasolinera") || "Gasolinera",
      capitalizar(e.localidad ?? e.municipio ?? "", true),
      p95,
      p98,
      /^L-D:\s*24H$/i.test(String(e.horario ?? "").trim()),
    ]);
  };
  for (const g of g95) anadir(g, precio(g.precio));
  for (const g of g98) anadir(g, null);
  console.log(`Provincia ${provincia}: ${g95.length} con 95, ${g98.length} con 98`);
}

// Con muchas provincias sin contestar, mejor dejar el fichero de antes que subir uno a medias.
if (fallos > 5 || todas.size < 5000) {
  console.error(`Demasiados fallos (${fallos} provincias) o pocas gasolineras (${todas.size}): no se guarda.`);
  process.exit(1);
}
await writeFile(salida, JSON.stringify({ fecha: new Date().toISOString(), gasolineras: [...todas.values()] }));
console.log(`${todas.size} gasolineras guardadas en ${salida} (${fallos} provincias sin contestar).`);
