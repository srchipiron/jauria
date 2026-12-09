#!/usr/bin/env node
// ¿El fallo de mis comprobaciones es mío o de todos? Mira las «Comprobaciones» que fallaron en GitHub en las últimas
// horas y dice qué pruebas del recorrido fallaron en cada rama. Si la misma prueba falla en varias ramas a la vez,
// el fallo no es de ninguna petición: no reintentes la tuya; avisa a Juanjo (GUIA.md → «Coordinación entre agentes»).
// El 8/12/2026 dos pruebas fallaron en cuatro ramas a la vez y una de ellas se reintentó cinco veces.
//
//   node scripts/fallos-compartidos.mjs          (últimas 6 horas)
//   node scripts/fallos-compartidos.mjs 24       (últimas 24 horas)
import { execFileSync } from "node:child_process";

const REPO = "srchipiron/jauria";
const horas = Number.parseInt(process.argv[2] ?? "6", 10) || 6;
const desde = new Date(Date.now() - horas * 3600_000).toISOString().slice(0, 19);

const gh = (ruta) => execFileSync("gh", ["api", ruta], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

const ejecuciones = JSON.parse(gh(`repos/${REPO}/actions/runs?per_page=100&status=failure&created=>${desde}`))
  .workflow_runs.filter((r) => r.name === "Comprobaciones");

// prueba → ramas donde falló
const porPrueba = new Map();
const sinDetalle = [];
for (const r of ejecuciones) {
  let pruebas = [];
  try {
    for (const job of JSON.parse(gh(`repos/${REPO}/actions/runs/${r.id}/jobs`)).jobs) {
      if (job.conclusion !== "failure") continue;
      const log = gh(`repos/${REPO}/actions/jobs/${job.id}/logs`);
      // Playwright resume los fallos al final como «  1) [movil] › e2e/fichero.spec.ts:12:1 › nombre de la prueba».
      for (const m of log.matchAll(/^\S+\s+\d+\) \[\w+\] › (\S+?):\d+:\d+ › (.+?)\s*$/gm)) pruebas.push(`${m[1]} › ${m[2]}`);
      if (!pruebas.length) {
        const paso = job.steps?.find((s) => s.conclusion === "failure")?.name;
        if (paso) pruebas.push(`(paso «${paso}»)`);
      }
    }
  } catch {}
  if (!pruebas.length) sinDetalle.push(r.head_branch);
  for (const p of new Set(pruebas)) {
    if (!porPrueba.has(p)) porPrueba.set(p, new Set());
    porPrueba.get(p).add(r.head_branch);
  }
}

if (!ejecuciones.length) {
  console.log(`Ninguna comprobación ha fallado en las últimas ${horas} horas.`);
  process.exit(0);
}
console.log(`Comprobaciones que fallaron en las últimas ${horas} horas: ${ejecuciones.length}.`);
const lista = [...porPrueba].sort((a, b) => b[1].size - a[1].size);
for (const [prueba, ramas] of lista) {
  const marca = ramas.size > 1 ? "  ⚠ en varias ramas: no es de tu petición" : "";
  console.log(`- ${prueba}\n    ${[...ramas].join(", ")}${marca}`);
}
if (sinDetalle.length) console.log(`Sin detalle (no se pudo leer el registro): ${[...new Set(sinDetalle)].join(", ")}`);
if (lista.some(([, ramas]) => ramas.size > 1)) {
  console.log("\nHay fallos compartidos: no reintentes; avisa a Juanjo con el nombre de la prueba.");
}
