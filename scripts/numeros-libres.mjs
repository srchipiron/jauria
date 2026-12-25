#!/usr/bin/env node
// Dice qué versión, migración, prueba pgTAP y código de error JAU están libres, mirando `origin/desarrollo` y las
// peticiones abiertas. El 7/12/2026 dos peticiones trajeron la 0.70.0 y otras dos los JAU129-131: se le añadió lo de
// las pruebas y los JAU.
// Para los agentes del taller (GUIA.md → «Coordinación entre agentes»): úsalo antes de ponerle número a lo tuyo.
// El 2/12/2026 cuatro peticiones decían ser la 0.62.5 y dos traían la migración 094.
//
//   node scripts/numeros-libres.mjs            (necesita `gh`; sin él, solo mira desarrollo)
//   node scripts/numeros-libres.mjs --sin-github
import { execFileSync } from "node:child_process";

const REPO = "srchipiron/jauria";
const sinGithub = process.argv.includes("--sin-github");

function sh(cmd, args) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
}

// Todos los ficheros de una petición: GitHub los da de 100 en 100 y por orden alfabético, y en una de 137 `package.json` y
// `supabase/` caían en la segunda página. El 25/12/2026 dio por libre la 0.89.72 con cuatro peticiones por delante.
function ficherosDe(numero) {
  const todos = [];
  for (let pagina = 1; pagina <= 30; pagina++) {
    const tanda = JSON.parse(sh("gh", ["api", `repos/${REPO}/pulls/${numero}/files?per_page=100&page=${pagina}`]));
    todos.push(...tanda);
    if (tanda.length < 100) break;
  }
  return todos;
}

// «0.63.1» → [0, 63, 1]
const partes = (v) => v.split(".").map((n) => Number.parseInt(n, 10));
const mayor = (a, b) => {
  const [x, y] = [partes(a), partes(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b;
  return a;
};
// «105_salidas_entre_clubes.test.sql» → 105
const numPrueba = (fichero) => {
  const m = /^(\d+)_.*\.test\.sql$/.exec(fichero.split("/").pop() ?? "");
  return m ? Number.parseInt(m[1], 10) : null;
};
// Los «JAU123» que aparecen en un texto.
const codigosJau = (texto) => [...texto.matchAll(/JAU(\d{3})/g)].map((m) => Number.parseInt(m[1], 10));
// «20261203000098_jauria_entera.sql» → 98
const numMigracion = (fichero) => {
  const m = /^\d{8}(\d{6})_/.exec(fichero.split("/").pop() ?? "");
  return m ? Number.parseInt(m[1], 10) : null;
};

try {
  sh("git", ["fetch", "-q", "origin", "desarrollo"]);
} catch {
  console.error("Aviso: no he podido traer origin/desarrollo; uso lo que hay en local.");
}

const versionDes = JSON.parse(sh("git", ["show", "origin/desarrollo:package.json"])).version;
const migracionesDes = sh("git", ["ls-tree", "--name-only", "origin/desarrollo", "supabase/migrations/"])
  .split("\n")
  .map(numMigracion)
  .filter((n) => n !== null);

const pruebasDes = sh("git", ["ls-tree", "--name-only", "origin/desarrollo", "supabase/tests/"])
  .split("\n")
  .map(numPrueba)
  .filter((n) => n !== null);
// Los JAU de desarrollo: en las migraciones (los que se lanzan) y en el catálogo de la memoria.
let jauDes = 0;
for (const ruta of ["supabase/migrations/", "docs/memoria/base-de-datos.md"]) {
  try {
    jauDes = Math.max(jauDes, ...codigosJau(sh("git", ["grep", "-h", "-o", "JAU[0-9][0-9][0-9]", "origin/desarrollo", "--", ruta])));
  } catch {}
}

let version = versionDes;
let migracion = Math.max(0, ...migracionesDes);
let prueba = Math.max(0, ...pruebasDes);
let jau = jauDes;
const cogidos = [];

if (!sinGithub) {
  try {
    const abiertas = JSON.parse(sh("gh", ["api", `repos/${REPO}/pulls?state=open&base=desarrollo&per_page=100`]));
    for (const p of abiertas) {
      const ficheros = ficherosDe(p.number);
      const suyas = ficheros
        .filter((f) => f.status === "added" && f.filename.startsWith("supabase/migrations/"))
        .map((f) => numMigracion(f.filename))
        .filter((n) => n !== null);
      let suVersion = null;
      if (ficheros.some((f) => f.filename === "package.json")) {
        try {
          const pkg = JSON.parse(
            sh("gh", ["api", `repos/${REPO}/contents/package.json?ref=${p.head.sha}`, "-H", "Accept: application/vnd.github.raw"]),
          );
          if (pkg.version !== versionDes) suVersion = pkg.version;
        } catch {}
      }
      const susPruebas = ficheros
        .filter((f) => f.status === "added" && f.filename.startsWith("supabase/tests/"))
        .map((f) => numPrueba(f.filename))
        .filter((n) => n !== null);
      // Los JAU nuevos de la petición: los que aparecen en lo que añade (el «patch» de cada fichero).
      const susJau = ficheros.flatMap((f) => codigosJau((f.patch ?? "").split("\n").filter((l) => l.startsWith("+")).join("\n")));
      const jauNuevos = [...new Set(susJau.filter((n) => n > jauDes))].sort((x, y) => x - y);
      if (suVersion) version = mayor(version, suVersion);
      if (suyas.length) migracion = Math.max(migracion, ...suyas);
      if (susPruebas.length) prueba = Math.max(prueba, ...susPruebas);
      if (jauNuevos.length) jau = Math.max(jau, ...jauNuevos);
      if (suVersion || suyas.length || susPruebas.length || jauNuevos.length) {
        const trozos = [
          suVersion ? `v${suVersion}` : "",
          ...suyas.map((n) => `migración ${n}`),
          ...susPruebas.map((n) => `prueba ${n}`),
          jauNuevos.length ? `JAU${jauNuevos[0]}${jauNuevos.length > 1 ? `-${jauNuevos.at(-1)}` : ""}` : "",
        ].filter(Boolean);
        cogidos.push(`#${p.number} ${trozos.join(", ")} · ${p.title}`);
      }
    }
  } catch (e) {
    console.error(`Aviso: no he podido mirar las peticiones abiertas (${e.message.split("\n")[0]}); solo cuento desarrollo.`);
  }
}

const [a, b, c] = partes(version);
console.log(`En desarrollo: v${versionDes}, migración ${Math.max(0, ...migracionesDes)}, prueba ${Math.max(0, ...pruebasDes)} y JAU${jauDes}.`);
if (cogidos.length) {
  console.log("Cogidos por peticiones abiertas:");
  for (const l of cogidos) console.log(`  ${l.replace(/\s+/g, " ").trim()}`);
}
console.log(`Libres: v${a}.${b}.${c + 1} (o v${a}.${b + 1}.0 si es algo grande), migración ${String(migracion + 1).padStart(3, "0")}, prueba ${prueba + 1} y desde JAU${String(jau + 1).padStart(3, "0")}.`);
console.log("Si al juntar ya está cogido, la que entra después renumera cuando Puri lo diga (GUIA.md → «Coordinación entre agentes»).");
