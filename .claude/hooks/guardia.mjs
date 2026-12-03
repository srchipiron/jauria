#!/usr/bin/env node
// Guardia de Jauría: frena antes de que pase lo que el dueño tiene prohibido (CLAUDE.md → «Decisiones firmes»).
// La usan todos los agentes del taller: Claude Code la llama antes de cada orden de terminal y de cada llamada a
// Supabase (`.claude/settings.json`). Salir con 2 frena la llamada y le cuenta al agente el porqué.
// Sus pruebas: `node .claude/hooks/guardia.test.mjs`.
import { readFileSync } from "node:fs";

const PRUEBAS = "xaqslurfikonzbesmyru";
const REGLAS = [
  [/\bgit\s+push\b[^\n;&|]*\s(--force(?!-with-lease)|-f)\b/, "nada de forzar al subir: se junta origin/desarrollo y se sube normal"],
  [/\bgit\s+push\b[^\n;&|]*(\s|:)(main|desarrollo)(\s|$)/, "a main (el sitio real) y a desarrollo solo llega lo que junta Puri por petición"],
  [/\bsupabase\s+stop\b[^\n;&|]*--all\b/, "«supabase stop --all» para también Aeroscan en el ordenador del dueño: usa npm run db:stop"],
  [/\bvercel\b[^\n;&|]*--prod\b/, "el sitio real no se toca sin el dueño"],
  [/\bgit\s+commit\b[\s\S]*claude-(opus|sonnet|haiku|fable)-\d/i, "sin identificadores de modelo en los commits"],
];

/** Devuelve por qué se frena la llamada, o null si puede seguir. */
export function revisar(llamada) {
  const { tool_name: herramienta = "", tool_input: datos = {} } = llamada ?? {};
  if (herramienta === "Bash") {
    const regla = REGLAS.find(([patron]) => patron.test(datos.command ?? ""));
    return regla ? regla[1] : null;
  }
  if (herramienta === "mcp__Supabase__apply_migration") {
    return "los cambios de la base van por migración en una petición a desarrollo, no a mano";
  }
  if (herramienta.startsWith("mcp__Supabase__") && datos.project_id && datos.project_id !== PRUEBAS) {
    return `solo se toca jauria-pruebas (${PRUEBAS}); el sitio real, nunca sin el dueño`;
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let porque = null;
  try {
    porque = revisar(JSON.parse(readFileSync(0, "utf8")));
  } catch {
    // Si la guardia no entiende la llamada, no estorba: las reglas siguen en CLAUDE.md.
  }
  if (porque) {
    process.stderr.write(`Guardia de Jauría: ${porque}.\n`);
    process.exit(2);
  }
}
