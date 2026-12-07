// Pruebas de la guardia: node .claude/hooks/guardia.test.mjs (sale con 1 si alguna falla).
// Las órdenes prohibidas se arman por trozos para que esta prueba se pueda escribir y correr sin que la frene nadie.
import { revisar } from "./guardia.mjs";

const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
const sql = (project_id, tool = "execute_sql", query = "select 1") => ({ tool_name: `mcp__Supabase__${tool}`, tool_input: { project_id, query } });
const P = "xaqslurfikonzbesmyru";
const F = ["--", "force"].join("");
const PUSH = ["git", "push"].join(" ");
const STOP = ["supabase", "stop", "--all"].join(" ");
const MOD = ["claude", "opus", "5", "5"].join("-").replace(/-5-5$/, "-5-5");

const frena = [
  bash(`${PUSH} ${F} origin ccr-x`),
  bash(`${PUSH} -f origin ccr-x`),
  bash(`${PUSH} origin main`),
  bash(`${PUSH} origin HEAD:desarrollo`),
  bash(`cd /home/user/jauria && ${PUSH} -u origin desarrollo`),
  bash(`git fetch -q origin; ${PUSH} origin main 2>&1 | tail -2`),
  bash(`npx ${STOP}`),
  bash(`FOO=1 ${STOP}`),
  bash("vercel deploy --prod"),
  bash(`git commit -m "algo\n\nhecho con ${MOD}"`),
  bash(`git commit -q -F - <<'EOF'\nalgo\n\n${MOD}\nEOF`),
  sql("otroproyecto"),
  sql("xaqslurfikonzbesmyru", "apply_migration"),
  sql(P, "execute_sql", "update public.socios set rol = 'presidente' where id = 'x'"),
  sql(P, "execute_sql", "delete from public.salidas where id = 'x'"),
  sql(P, "execute_sql", "insert into public.noticias (titulo) values ('x')"),
  sql(P, "execute_sql", "drop table public.x"),
];
const deja = [
  bash(`${PUSH} -u origin ccr-9ba8a082-431k1x`),
  bash(`${PUSH} ${F}-with-lease origin ccr-x`),
  bash("git fetch origin desarrollo"),
  bash("git checkout -B ccr-x origin/desarrollo"),
  bash("git merge -q --no-edit origin/desarrollo"),
  bash("npm run db:stop"),
  bash('git commit -m "Abre antes"'),
  // Texto que solo nombra lo prohibido: no se ejecuta, no se frena.
  bash(`echo "nunca ${PUSH} origin main"`),
  bash(`printf '%s' '{"command":"${PUSH} origin main"}' | node guardia.mjs`),
  bash(`python3 - <<'EOF'\ns = "usa npm run db:stop y no ${STOP}"\nprint("${PUSH} ${F}")\nEOF`),
  bash(`cat >> notas.md <<'EOF'\n- Nunca ${STOP} ni ${PUSH} origin main.\nEOF\ngit status`),
  bash(`grep -n "${PUSH}" docs/*.md`),
  bash(`gh api repos/x/y/pulls -f body="${MOD} no va en commits"`),
  sql("xaqslurfikonzbesmyru"),
  sql(P, "execute_sql", "select public.taller_apuntar('jefe','trabajando','x','y','z','w','0.1','p','bien');"),
  sql(P, "execute_sql", "select id, titulo from public.salidas where titulo ilike '%drop%' -- no update set"),
  sql(P, "execute_sql", "select count(*) from public.socios where updated_at > now() - interval '1 day'"),
  sql(P, "execute_sql", "-- con permiso del dueño\nupdate public.socios set rol = 'socio' where id = 'x'"),
  { tool_name: "Read", tool_input: { file_path: "x" } },
];

let fallos = 0;
for (const l of frena) if (!revisar(l)) (fallos++, console.log("debía frenar:", JSON.stringify(l.tool_input)));
for (const l of deja) if (revisar(l)) (fallos++, console.log("debía dejar:", JSON.stringify(l.tool_input), "→", revisar(l)));
console.log(fallos ? `${fallos} fallos` : `bien: ${frena.length} frenadas y ${deja.length} dejadas`);
process.exit(fallos ? 1 : 0);
