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
  { tool_name: "mcp__b6cd5463-0648-4454-9b84-a9428288a17d__execute_sql", tool_input: { project_id: P, query: "delete from public.socios" } },
  { tool_name: "mcp__b6cd5463-0648-4454-9b84-a9428288a17d__apply_migration", tool_input: { project_id: P, query: "select 1" } },
  { tool_name: "mcp__b6cd5463-0648-4454-9b84-a9428288a17d__execute_sql", tool_input: { project_id: "otroproyecto", query: "select 1" } },
  bash("gh api -X DELETE repos/srchipiron/jauria/git/refs/heads/x"),
  bash("gh api --method DELETE repos/srchipiron/jauria/issues/comments/1"),
  bash("gh api -X PATCH repos/srchipiron/jauria/git/refs/heads/main -f sha=abc"),
  bash("gh api repos/srchipiron/jauria/merges -f base=main -f head=x"),
  bash("gh api -X PUT repos/srchipiron/jauria/pulls/9/merge -f merge_method=squash"),
  bash("gh api -X PUT repos/srchipiron/jauria/pulls/8/merge"),
  // Con algo delante o escrito de otra manera, es la misma orden.
  bash(`timeout 60 ${PUSH} ${F}`),
  bash(`timeout -k 5 60s ${PUSH} origin main`),
  bash(`nohup ${PUSH} origin main`),
  bash(`A=1 B=2 timeout 9 ${PUSH} -uf origin ccr-x`),
  bash(`git -C /tmp/x push ${F}`),
  bash("git -c user.email=a@b.c push origin main"),
  bash(`${PUSH} origin +HEAD`),
  bash(`${PUSH} origin HEAD:refs/heads/main`),
  bash(`${PUSH} origin "main"`),
  bash(`bash -c "${PUSH} origin main"`),
  bash(`if true; then ${PUSH} origin main; fi`),
  bash(`if ${PUSH} origin main; then echo ok; fi`),
  bash(`if ! ${PUSH} ${F}; then echo no; fi`),
  bash(`bash -l -c "${PUSH} origin main"`),
  bash(`${PUSH} \\\n  origin main`),
  bash("timeout 60 gh api -X DELETE repos/srchipiron/jauria/git/refs/heads/x"),
  bash('gh api -X PUT "repos/srchipiron/jauria/pulls/9/merge"'),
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
  bash(`timeout 60 ${PUSH} -u origin claude/algo-1`),
  bash("git -C /tmp/x status"),
  bash("git -c user.email=a@b.c commit -m 'para main'"),
  bash(`bash -c "echo listo"`),
  bash(`git commit -m 'la guardia frena bash -c "${PUSH} origin main"'`),
  bash(`grep -rn 'bash -c "${PUSH} ${F}"' docs`),
  bash(`${PUSH} -q -u origin claude/main-nueva 2>&1 | grep -v remote`),
  bash("timeout 300 npx playwright test -g 'x' --trace off"),
  { tool_name: "Read", tool_input: { file_path: "x" } },
  bash("gh api -X PUT repos/srchipiron/jauria/pulls/7/merge -f merge_method=squash -f commit_title=x"),
  bash("gh api repos/srchipiron/jauria/pulls -f base=desarrollo -f head=x -f title=y"),
  bash("gh api repos/srchipiron/jauria/git/refs/heads/desarrollo --jq .object.sha"),
  bash("gh api repos/srchipiron/jauria/pulls/7/files --paginate"),
  { tool_name: "mcp__b6cd5463-0648-4454-9b84-a9428288a17d__execute_sql", tool_input: { project_id: P, query: "select public.taller_apuntar('nocturno','durmiendo','x','y',null,'z',null,null,'bien');" } },
];
// La rama de cada petición, sin preguntar a GitHub: la 7 va a desarrollo, la 9 a main y la 8 no se sabe.
const base = (n) => ({ 7: "desarrollo", 9: "main" })[n] ?? null;

let fallos = 0;
for (const l of frena) if (!revisar(l, base)) (fallos++, console.log("debía frenar:", JSON.stringify(l.tool_input)));
for (const l of deja) if (revisar(l, base)) (fallos++, console.log("debía dejar:", JSON.stringify(l.tool_input), "→", revisar(l, base)));
console.log(fallos ? `${fallos} fallos` : `bien: ${frena.length} frenadas y ${deja.length} dejadas`);
process.exit(fallos ? 1 : 0);
