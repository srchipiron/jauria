// Copia las fotos que ya había en el almacén de Supabase (cubo público «club») al almacén nuevo (Cloudflare R2), y de
// paso hace la versión pequeña de cada una (`….p.webp`, 640 px). Se usa una vez por sitio, al pasar a R2.
//
//   node --env-file=.env.r2 scripts/copiar-fotos-a-r2.mjs rutas.txt
//
// rutas.txt: una ruta por línea (sale de `select ruta from public.imagenes order by ruta;` en el editor de Supabase).
// .env.r2 (fuera de git): ORIGEN_URL (la dirección del proyecto de Supabase) y las ALMACEN_* del R2 de ese sitio.
// Se puede repetir sin miedo: vuelve a escribir lo mismo.
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { AwsClient } from "aws4fetch";

const [, , fichero] = process.argv;
if (!fichero) throw new Error("Falta el fichero con las rutas.");
const origen = `${process.env.ORIGEN_URL.replace(/\/+$/, "")}/storage/v1/object/public/club`;
const url = process.env.ALMACEN_URL.replace(/\/+$/, "");
const cubo = process.env.ALMACEN_CUBO;
const cliente = new AwsClient({
  accessKeyId: process.env.ALMACEN_CLAVE_ID,
  secretAccessKey: process.env.ALMACEN_CLAVE_SECRETA,
  service: "s3",
  region: process.env.ALMACEN_REGION || "auto",
});

const guardar = async (clave, datos) => {
  const r = await cliente.fetch(`${url}/${cubo}/${clave.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PUT",
    body: new Blob([datos], { type: "image/webp" }),
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
  if (!r.ok) throw new Error(`${clave}: ${r.status} ${await r.text()}`);
};

const rutas = readFileSync(fichero, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.endsWith(".p.webp"));
let hechas = 0;
const fallos = [];
for (const ruta of rutas) {
  try {
    const r = await fetch(`${origen}/${ruta}`);
    if (!r.ok) throw new Error(`no se descarga (${r.status})`);
    const original = Buffer.from(await r.arrayBuffer());
    const pequena = await sharp(original).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 66, effort: 6, smartSubsample: true }).toBuffer();
    await guardar(ruta, original);
    await guardar(ruta.replace(/\.webp$/, ".p.webp"), pequena);
    hechas++;
  } catch (e) {
    fallos.push(`${ruta}: ${e.message}`);
  }
}
console.log(`${hechas} de ${rutas.length} copiadas.`);
if (fallos.length) console.log(`Fallos:\n${fallos.join("\n")}`);
