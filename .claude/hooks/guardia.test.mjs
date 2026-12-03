// Pruebas de la guardia: node .claude/hooks/guardia.test.mjs (sale con 1 si alguna falla).
import { revisar } from "./guardia.mjs";

const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
const sql = (project_id, tool = "execute_sql") => ({ tool_name: `mcp__Supabase__${tool}`, tool_input: { project_id, query: "select 1" } });
const fuerza = ["--", "force"].join("");

const frena = [
  bash(`git push ${fuerza} origin ccr-x`),
  bash("git push -f origin ccr-x"),
  bash("git push origin main"),
  bash("git push origin HEAD:desarrollo"),
  bash("npx supabase stop --all"),
  bash("vercel deploy --prod"),
  bash('git commit -m "algo\n\nhecho con claude-opus-5-5"'),
  sql("otroproyecto"),
  sql("xaqslurfikonzbesmyru", "apply_migration"),
];
const deja = [
  bash("git push -u origin ccr-9ba8a082-431k1x"),
  bash(`git push ${fuerza}-with-lease origin ccr-x`),
  bash("git fetch origin desarrollo"),
  bash("git checkout -B ccr-x origin/desarrollo"),
  bash("npm run db:stop"),
  bash('git commit -m "Abre antes"'),
  sql("xaqslurfikonzbesmyru"),
  { tool_name: "Read", tool_input: { file_path: "x" } },
];

let fallos = 0;
for (const l of frena) if (!revisar(l)) (fallos++, console.log("debía frenar:", JSON.stringify(l.tool_input)));
for (const l of deja) if (revisar(l)) (fallos++, console.log("debía dejar:", JSON.stringify(l.tool_input)));
console.log(fallos ? `${fallos} fallos` : `bien: ${frena.length} frenadas y ${deja.length} dejadas`);
process.exit(fallos ? 1 : 0);
