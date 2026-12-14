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
  let trabajos = [];
  try {
    trabajos = JSON.parse(gh(`repos/${REPO}/actions/runs/${r.id}/jobs`)).jobs.filter((j) => j.conclusion === "failure");
  } catch {}
  // Sin ningún trabajo: la comprobación no llegó a arrancar (lo que pasó en GitHub, no en tu petición).
  if (!trabajos.length) pruebas.push("(no llegó a arrancar: suele ser cosa de GitHub; vuelve a lanzarla una vez)");
  for (const job of trabajos) {
    const antes = pruebas.length;
    try {
      const log = gh(`repos/${REPO}/actions/jobs/${job.id}/logs`);
      // Playwright resume los fallos al final como «  1) [movil] › e2e/fichero.spec.ts:12:1 › nombre de la prueba».
      for (const m of log.matchAll(/^\S+\s+\d+\) \[\w+\] › (\S+?):\d+:\d+ › (.+?)\s*$/gm)) pruebas.push(`${m[1]} › ${m[2]}`);
    } catch {}
    // Sin registro (caducado o sin permiso) o sin pruebas con nombre: al menos el paso que falló.
    if (pruebas.length === antes) {
      const paso = job.steps?.find((s) => s.conclusion === "failure")?.name;
      if (paso) pruebas.push(`(paso «${paso}»)`);
    }
  }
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
  const marca = ramas.size > 1 && !prueba.startsWith("(no llegó") ? "  ⚠ en varias ramas: no es de tu petición" : "";
  console.log(`- ${prueba}\n    ${[...ramas].join(", ")}${marca}`);
}
if (sinDetalle.length) console.log(`Sin detalle (no se pudo leer el registro): ${[...new Set(sinDetalle)].join(", ")}`);
if (lista.some(([prueba, ramas]) => ramas.size > 1 && !prueba.startsWith("(no llegó"))) {
  console.log("\nHay fallos compartidos: no reintentes; avisa a Juanjo con el nombre de la prueba.");
}
