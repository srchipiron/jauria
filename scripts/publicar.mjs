// Publicar en un sitio (pruebas o real) con el modo «En boxes» automático.
// Uso en el ordenador: npm run publicar · En GitHub lo llama .github/workflows/publicar.yml tras las comprobaciones.
//
// - Si hay migraciones nuevas (la base de datos cambia): enciende «En boxes», espera a que la app se entere, aplica las
//   migraciones (supabase db push), publica el código, espera a que la versión de package.json esté en el aire (mirando
//   /mantenimiento/estado) y lo apaga.
// - Si solo cambia el código: lo publica sin «En boxes» (Vercel cambia de versión de golpe, sin cortes).
// - Si algo falla por el camino, apaga «En boxes» y avisa. Si ya estaba encendido a mano antes de empezar, lo deja encendido.
// Opciones: --mantenimiento (ponerlo aunque no haya migraciones), --sin-mantenimiento (no ponerlo nunca),
//           --sin-subir (el código ya está subido y Vercel lo publica por su cuenta: solo base de datos y esperar).
// Variables: PUBLICAR_SITIO (dirección del sitio), SUPABASE_REF (proyecto; si no, el enlazado con `supabase link`),
//            PUBLICAR_DESPLEGAR (orden que publica la app, en vez de `git push`; la usa GitHub con la clave de Vercel).
// Hay que haber hecho commit antes: esto no guarda nada, solo publica lo que ya está en la rama.

import { execSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const SITIO = process.env.PUBLICAR_SITIO ?? "https://pruebas.jauria.club";
const RAMA = "desarrollo";
const ESPERA_MAXIMA_MS = 12 * 60_000;
const args = process.argv.slice(2);
const REF = process.env.SUPABASE_REF ?? "";
const DESPLEGAR = process.env.PUBLICAR_DESPLEGAR ?? "";
const sinSubir = args.includes("--sin-subir");
const version = JSON.parse(readFileSync("package.json", "utf8")).version;

const decir = (texto) => console.log(`[publicar] ${texto}`);
const ejecutar = (orden) => execSync(orden, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
// SQL contra la base del sitio (por la API de Supabase: basta la clave SUPABASE_ACCESS_TOKEN; sin SUPABASE_REF, el proyecto
// enlazado con `supabase link`). Va en un fichero, no como argumento: así
// la consola de Windows no estropea las tildes.
const sql = (consulta) => {
  const fichero = path.join(tmpdir(), `jauria-publicar-${process.pid}.sql`);
  writeFileSync(fichero, consulta, "utf8");
  try {
    return ejecutar(`npx supabase db query --linked${REF ? ` --project-ref ${REF}` : ""} --file "${fichero}"`);
  } finally {
    rmSync(fichero, { force: true });
  }
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function versionPublicada() {
  try {
    const r = await fetch(`${SITIO}/mantenimiento/estado`, { cache: "no-store" });
    return r.ok ? ((await r.json()).version ?? null) : null;
  } catch {
    return null;
  }
}

const locales = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).map((f) => f.split("_")[0]);
const remotas = [...sql("select version from supabase_migrations.schema_migrations").matchAll(/"version":\s*"(\d+)"/g)].map((m) => m[1]);
const pendientes = locales.filter((v) => !remotas.includes(v));
const yaEstaba = /"mantenimiento":\s*true/.test(sql("select mantenimiento from public.estado_sitio"));
let conMantenimiento = !args.includes("--sin-mantenimiento") && (args.includes("--mantenimiento") || pendientes.length > 0);

decir(`versión ${version} → ${SITIO}${DESPLEGAR ? " (publica GitHub con Vercel)" : sinSubir ? " (código ya subido)" : ` (rama ${RAMA})`}`);
decir(pendientes.length ? `migraciones nuevas: ${pendientes.join(", ")}` : "sin migraciones nuevas");

let encendido = false;
const encender = () => {
  sql(
    "update public.estado_sitio set mantenimiento = true, mensaje = 'Estamos poniendo la app al día: vuelve en unos minutos.', vuelve_hacia = now() + interval '6 minutes', cambiado_en = now() where id",
  );
  encendido = true;
};
const apagar = () => {
  if (!encendido || yaEstaba) return;
  sql("update public.estado_sitio set mantenimiento = false, mensaje = null, vuelve_hacia = null, cambiado_en = now() where id");
  encendido = false;
  decir("«En boxes» apagado: la app vuelve a estar abierta");
};

// Para saber cuándo está la nueva en el aire, la versión tiene que cambiar (package.json y lib/novedades.ts).
// Desde GitHub (--sin-subir o PUBLICAR_DESPLEGAR), Vercel puede haberla publicado ya por su cuenta al subir (si no está
// puesta PUBLICA_GITHUB=1): entonces solo quedan las migraciones, sin «En boxes».
if (conMantenimiento && (sinSubir || DESPLEGAR) && (await versionPublicada()) === version) {
  decir(`la ${version} ya estaba en el aire (la publicó Vercel al subir): aplico las migraciones sin «En boxes»`);
  conMantenimiento = false;
}
if (conMantenimiento && (await versionPublicada()) === version) {
  console.error(`[publicar] La ${version} ya está publicada: sube la versión (package.json y lib/novedades.ts) antes de publicar con «En boxes».`);
  process.exit(1);
}

try {
  if (conMantenimiento) {
    if (yaEstaba) decir("«En boxes» ya estaba encendido a mano: se queda encendido al terminar");
    else {
      encender();
      decir("«En boxes» encendido; espero 20 s a que la app se entere");
      await dormir(20_000);
    }
  }
  if (pendientes.length) {
    decir("aplicando las migraciones…");
    process.stdout.write(ejecutar("npx supabase db push --linked --yes"));
  }
  if (DESPLEGAR) {
    decir("publicando la app en Vercel…");
    execSync(DESPLEGAR, { stdio: "inherit", shell: "/bin/bash" });
  } else if (!sinSubir) {
    decir("subiendo el código…");
    execSync(`git push origin ${RAMA}`, { stdio: "inherit" });
  }

  decir(`esperando a que Vercel publique la ${version}…`);
  const inicio = Date.now();
  let publicada = await versionPublicada();
  while (publicada !== version && Date.now() - inicio < ESPERA_MAXIMA_MS) {
    await dormir(15_000);
    publicada = await versionPublicada();
  }
  if (publicada !== version) throw new Error(`Vercel no tiene la ${version} en ${Math.round(ESPERA_MAXIMA_MS / 60_000)} minutos (está la ${publicada ?? "desconocida"}). Mira el panel de Vercel.`);
  decir(`la ${version} ya está en el aire (${Math.round((Date.now() - inicio) / 1000)} s)`);
  apagar();
  decir("hecho");
} catch (error) {
  console.error(`[publicar] FALLO: ${error instanceof Error ? error.message : error}`);
  try {
    apagar();
  } catch (e) {
    console.error(`[publicar] Y no he podido apagar «En boxes»: apágalo en /admin. (${e instanceof Error ? e.message : e})`);
  }
  process.exit(1);
}
