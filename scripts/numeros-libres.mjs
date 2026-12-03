#!/usr/bin/env node
// Dice qué versión y qué número de migración están libres, mirando `origin/desarrollo` y las peticiones abiertas.
// Para los agentes del taller (GUIA.md → «Coordinación entre agentes»): úsalo antes de ponerle número a lo tuyo.
// El 2/12/2026 cuatro peticiones decían ser la 0.62.5 y dos traían la migración 094.
//
//   node scripts/numeros-libres.mjs            (necesita `gh`; sin él, solo mira desarrollo)
//   node scripts/numeros-libres.mjs --sin-github
import { execFileSync } from "node:child_process";

const REPO = "srchipiron/jauria";
const sinGithub = process.argv.includes("--sin-github");

function sh(cmd, args) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

// «0.63.1» → [0, 63, 1]
const partes = (v) => v.split(".").map((n) => Number.parseInt(n, 10));
const mayor = (a, b) => {
  const [x, y] = [partes(a), partes(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i] ? a : b;
  return a;
};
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

let version = versionDes;
let migracion = Math.max(0, ...migracionesDes);
const cogidos = [];

if (!sinGithub) {
  try {
    const abiertas = JSON.parse(sh("gh", ["api", `repos/${REPO}/pulls?state=open&base=desarrollo&per_page=100`]));
    for (const p of abiertas) {
      const ficheros = JSON.parse(sh("gh", ["api", `repos/${REPO}/pulls/${p.number}/files?per_page=100`]));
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
      if (suVersion) version = mayor(version, suVersion);
      if (suyas.length) migracion = Math.max(migracion, ...suyas);
      if (suVersion || suyas.length) {
        cogidos.push(`#${p.number} ${suVersion ? `v${suVersion}` : ""} ${suyas.map((n) => `migración ${n}`).join(", ")} · ${p.title}`);
      }
    }
  } catch (e) {
    console.error(`Aviso: no he podido mirar las peticiones abiertas (${e.message.split("\n")[0]}); solo cuento desarrollo.`);
  }
}

const [a, b, c] = partes(version);
console.log(`En desarrollo: v${versionDes} y migración ${Math.max(0, ...migracionesDes)}.`);
if (cogidos.length) {
  console.log("Cogidos por peticiones abiertas:");
  for (const l of cogidos) console.log(`  ${l.replace(/\s+/g, " ").trim()}`);
}
console.log(`Libres: v${a}.${b}.${c + 1} (o v${a}.${b + 1}.0 si es algo grande) y migración ${String(migracion + 1).padStart(3, "0")}.`);
