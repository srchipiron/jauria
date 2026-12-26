#!/usr/bin/env node
// Guardia de Jauría: frena antes de que pase lo que el dueño tiene prohibido (CLAUDE.md → «Reglas que valen siempre»).
// Claude Code la llama antes de cada orden de terminal y de cada llamada a
// Supabase (`.claude/settings.json`). Salir con 2 frena la llamada y le cuenta al agente el porqué.
// Solo mira lo que se va a ejecutar: el texto entre comillas y el de un «<<EOF … EOF» no cuenta (escribir un
// informe, un commit o una prueba que nombre algo prohibido no se frena). Pedido por el dueño el 3/12/2026:
// «que te deje trabajar tranquilo sin bloqueos». Sus pruebas: `node .claude/hooks/guardia.test.mjs`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PRUEBAS = "xaqslurfikonzbesmyru";

// Cada regla mira una orden suelta, ya sin textos, que empieza por el programa.
const REGLAS = [
  [/^git\s+push\b.*\s(--force|-[a-z]*f[a-z]*|\+\S+)(\s|$)/i, "nada de forzar al subir: se junta origin/desarrollo y se sube normal"],
  [/^git\s+push\b.*(\s|:)(refs\/heads\/)?(main|desarrollo)(\s|$)/, "a main (el sitio real) y a desarrollo solo se llega por petición (habilidad publicar)"],
  [/^(npx\s+)?supabase\s+stop\b.*\s--all(\s|$)/, "parar todos los Supabase para también Aeroscan en el ordenador del dueño: usa npm run db:stop"],
  [/^(npx\s+)?vercel\b.*\s--prod(\s|$)/, "el sitio real no se toca sin el dueño"],
];
const MODELO = /claude-(opus|sonnet|haiku|fable)-\d/i;
// Cambiar datos o tablas de pruebas a mano (allí hay clubes con gente de verdad). Lo del taller y las lecturas pasan.
const ESCRIBE = /\b(insert\s+into|update\s+\S+\s+set|delete\s+from|truncate|drop|alter|create|grant|revoke)\b/i;
const PERMISO_DUENO = "-- con permiso del dueño";

// Lo que se pone delante de una orden y no la cambia: «timeout 60 git …», «nohup git …», «FOO=1 git …».
const DELANTE = /^(?:(?:sudo|env|time|exec|command|nohup|nice(?:\s+-n\s+\S+)?|if|while|until|then|do|else|!|\{)\s+|timeout\s+(?:-[ks]\s+\S+\s+|-\S+\s+)*\d\S*\s+|\w+=\S*\s+)/;

/** La orden sin lo de delante, y «git -C carpeta push» como «git push». */
function pelada(orden) {
  let o = orden.trim();
  for (let antes = ""; antes !== o; ) {
    antes = o;
    o = o.replace(DELANTE, "");
  }
  return o.replace(/^git(?:\s+(?:-C|-c|--git-dir|--work-tree)(?:\s+|=)\S+|\s+--no-pager)+\s+/, "git ");
}

/** Quita los textos (lo de dentro de un «<<EOF … EOF» y de las comillas) y deja las órdenes, una por elemento. */
export function ordenes(linea) {
  let s = linea.replace(/\\\n/g, " ");
  // «<<'EOF' … EOF»: el cuerpo es texto, no órdenes.
  s = s.replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\n|$)/g, (m) => m.slice(0, m.indexOf("\n")));
  // «bash -c "…"»: lo de dentro sí se ejecuta.
  // (salvo si es a su vez un texto entre comillas: por eso se miran también las comillas sueltas, y se dejan pasar).
  const trozos = s.matchAll(/\b(?:ba|z)?sh(?:\s+-\w+)*\s+-\w*c\s+(?:'([^']*)'|"((?:[^"\\]|\\.)*)")|'[^']*'|"(?:[^"\\]|\\.)*"/g);
  const dentro = [...trozos].flatMap((m) => ordenes(m[1] ?? m[2] ?? ""));
  // Una palabra suelta entre comillas («git push origin "main"») sigue siendo parte de la orden.
  s = s.replace(/(?<=[\s=])(['"])([\w@:/.+=?&${}-]+)\1(?=\s|$|;|\))/g, "$2");
  // Comillas: lo de dentro es texto (un mensaje, un echo, un python -c…).
  s = s.replace(/'[^']*'/g, "''").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  const sueltas = s
    .split(/\n|;|&&|\|\||\||\$\(|`|\(|\)/)
    .map(pelada)
    .filter(Boolean);
  return [...sueltas, ...dentro];
}

/** La rama a la que va una petición de GitHub («desarrollo», «main»…), o null si no se sabe. */
function baseDe(numero) {
  try {
    return execFileSync("gh", ["api", `repos/srchipiron/jauria/pulls/${numero}`, "--jq", ".base.ref"], {
      encoding: "utf8",
      timeout: 7000,
    }).trim();
  } catch {
    return null;
  }
}

/** Lo que no se hace por la API de GitHub (pedido por Puri el 7/12/2026, al abrir los permisos del taller). */
export function revisarGh(o, base = baseDe) {
  if (!/^gh\s+api\b/.test(o)) return null;
  const metodo = (/(?:-X|--method)\s*=?\s*(\w+)/.exec(o)?.[1] ?? "").toUpperCase();
  if (metodo === "DELETE") return "por la API de GitHub no se borra nada (ramas, peticiones, comentarios): díselo al dueño";
  if (/\/git\/refs\b/.test(o) && metodo && metodo !== "GET") return "las ramas no se mueven por la API: se sube con git push a tu rama";
  if (/\/merges\b/.test(o)) return "nada de juntar ramas por la API: se junta por petición a desarrollo";
  const juntar = /\/pulls\/(\d+)\/merge\b/.exec(o);
  if (juntar) {
    const rama = base(juntar[1]);
    if (rama !== "desarrollo") {
      return rama
        ? `la petición ${juntar[1]} va a ${rama}: solo se juntan peticiones a desarrollo (main es el sitio real)`
        : `no se ha podido ver a qué rama va la petición ${juntar[1]}: sin saberlo no se junta`;
    }
  }
  return null;
}

/** Devuelve por qué se frena la llamada, o null si puede seguir. */
export function revisar(llamada, base = baseDe) {
  const { tool_name: herramienta = "", tool_input: datos = {} } = llamada ?? {};
  if (herramienta === "Bash") {
    const orden = datos.command ?? "";
    const lista = ordenes(orden);
    for (const o of lista) {
      const regla = REGLAS.find(([patron]) => patron.test(o));
      if (regla) return regla[1];
      const gh = revisarGh(o, base);
      if (gh) return gh;
    }
    // El mensaje de un commit sí cuenta, aunque vaya entre comillas o en un «<<EOF».
    if (lista.some((o) => /^git\s+commit\b/.test(o)) && MODELO.test(orden)) return "sin identificadores de modelo en los commits";
    return null;
  }
  // El conector de Supabase sale con dos nombres según la sesión: «mcp__Supabase__…» o «mcp__<número largo>__…».
  const supabase = /^mcp__(Supabase|b6cd5463-0648-4454-9b84-a9428288a17d)__/.test(herramienta);
  if (supabase && herramienta.endsWith("__apply_migration")) {
    return "los cambios de la base van por migración en una petición a desarrollo, no a mano";
  }
  if (supabase && datos.project_id && datos.project_id !== PRUEBAS) {
    return `solo se toca jauria-pruebas (${PRUEBAS}); el sitio real, nunca sin el dueño`;
  }
  if (supabase && herramienta.endsWith("__execute_sql")) {
    // Sin comentarios ni textos entre comillas, para que un «drop» dentro de un apunte no cuente.
    const q = (datos.query ?? "").replace(/--[^\n]*/g, "").replace(/'(?:[^']|'')*'/g, "''");
    if (ESCRIBE.test(q) && !(datos.query ?? "").includes(PERMISO_DUENO)) {
      return "en pruebas hay clubes de verdad: los datos no se cambian a mano (las tablas, por migración; el taller, con taller_apuntar). Si el dueño lo pide, añade el comentario «-- con permiso del dueño»";
    }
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
