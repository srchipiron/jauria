// Publicar en un sitio (pruebas o real) con el modo «En boxes» automático.
// Uso en el ordenador: npm run publicar · En GitHub lo llama .github/workflows/publicar.yml tras las comprobaciones.
//
// - Si hay migraciones nuevas (la base de datos cambia): enciende «En boxes», espera a que la app se entere, aplica las
//   migraciones (supabase db push), publica el código, espera a que la versión de package.json esté en el aire (mirando
//   /mantenimiento/estado) y lo apaga.
// - Si solo cambia el código: lo publica sin «En boxes» (Vercel cambia de versión de golpe, sin cortes).
// - Si la app nueva no responde bien (publicando GitHub con Vercel), vuelve sola a la versión anterior («rollback»).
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
// El código exacto que se publica (lo pone publicar.yml): así se distingue de otra subida con el mismo número de versión.
const COMMIT = (process.env.PUBLICAR_COMMIT ?? "").slice(0, 7);
// El mensaje de «En boxes» que pone este programa: por él se sabe que lo encendió una publicación y no alguien a mano.
const MENSAJE = "Estamos poniendo la app al día: vuelve en unos minutos.";
const VERCEL = "vercel@68.0.0";

const decir = (texto) => console.log(`[publicar] ${texto}`);
const ejecutar = (orden, ms = 5 * 60_000) => execSync(orden, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: ms });
// SQL contra la base del sitio (por la API de Supabase: basta la clave SUPABASE_ACCESS_TOKEN; sin SUPABASE_REF, el proyecto
// enlazado con `supabase link`). Va en un fichero, no como argumento: así
// la consola de Windows no estropea las tildes.
const sql = (consulta) => {
  const fichero = path.join(tmpdir(), `jauria-publicar-${process.pid}.sql`);
  writeFileSync(fichero, consulta, "utf8");
  try {
    // La API de Supabase da a veces un 502/503 suelto: se reintenta hasta 4 veces (5, 10 y 20 s). Todas las consultas de
    // aquí se pueden repetir sin daño (lecturas y `update … where` que dejan lo mismo).
    for (let intento = 1; ; intento++) {
      try {
        return ejecutar(`npx supabase db query --linked${REF ? ` --project-ref ${REF}` : ""} --file "${fichero}"`);
      } catch (e) {
        const texto = `${e.message ?? ""}${e.stderr ?? ""}`;
        if (intento >= 4 || !/status 5\d\d|ECONNRESET|ETIMEDOUT|EAI_AGAIN/.test(texto)) throw e;
        const espera = 5_000 * 2 ** (intento - 1);
        decir(`La base de datos no ha respondido bien (intento ${intento}); repito en ${espera / 1000} s.`);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, espera);
      }
    }
  } finally {
    rmSync(fichero, { force: true });
  }
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Lo que dice el sitio de sí mismo: versión, código exacto (commit) y si llega a la base de datos. null = no responde.
async function estadoDelSitio() {
  try {
    const r = await fetch(`${SITIO}/mantenimiento/estado`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
const versionPublicada = async () => (await estadoDelSitio())?.version ?? null;
// ¿Está en el aire justo lo que se quiere publicar? Con commit (GitHub), se compara el commit; si no, la versión.
async function laNuevaEnElAire() {
  const e = await estadoDelSitio();
  if (!e) return false;
  return COMMIT && e.commit ? e.commit === COMMIT : e.version === version;
}

// ¿Responde el sitio? El estado tiene que llegar a la base de datos, y «Entrar» (abierta también con «En boxes») pasa
// por el middleware y pinta una pantalla entera.
async function sana() {
  try {
    const [estado, entrar] = await Promise.all([
      estadoDelSitio(),
      fetch(`${SITIO}/entrar`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(15_000) }),
    ]);
    return estado !== null && estado.bd !== false && entrar.status < 500;
  } catch {
    return false;
  }
}

// La versión de la app que Vercel tiene ahora mismo en el aire (para volver a ella). Necesita la clave de Vercel.
async function despliegueActual() {
  const { VERCEL_TOKEN: token, VERCEL_PROJECT_ID: proyecto, VERCEL_ORG_ID: equipo } = process.env;
  if (!token || !proyecto) return null;
  const cabeceras = { headers: { Authorization: `Bearer ${token}` } };
  const equipoQ = equipo?.startsWith("team_") ? `teamId=${equipo}` : "";
  try {
    // La que sirve la dirección del sitio ahora mismo.
    const porDireccion = await fetch(`https://api.vercel.com/v13/deployments/${new URL(SITIO).host}?${equipoQ}`, cabeceras);
    if (porDireccion.ok) {
      const d = await porDireccion.json();
      if (d.url && d.readyState === "READY") return `https://${d.url}`;
    }
    // Si no se puede saber así: la última de producción que quedó lista.
    const r = await fetch(`https://api.vercel.com/v6/deployments?projectId=${proyecto}&target=production&state=READY&limit=1&${equipoQ}`, cabeceras);
    if (!r.ok) return null;
    const ultima = ((await r.json()).deployments ?? [])[0];
    return ultima?.url ? `https://${ultima.url}` : null;
  } catch {
    return null;
  }
}
const vercel = (orden) => execSync(`npx --yes ${VERCEL} ${orden} --token "$VERCEL_TOKEN"`, { stdio: "inherit", shell: "/bin/bash", timeout: 5 * 60_000 });
let anterior = null;
let nuevo = null;

const locales = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).map((f) => f.split("_")[0]);
const remotas = [...sql("select version from supabase_migrations.schema_migrations").matchAll(/"version":\s*"(\d+)"/g)].map((m) => m[1]);
const pendientes = locales.filter((v) => !remotas.includes(v));
// Encendido «a mano» = encendido y con otro mensaje. Si lo dejó puesto una publicación que murió a medias, se apaga al acabar.
const yaEstaba = /"a_mano":\s*true/.test(
  sql(`select (mantenimiento and coalesce(mensaje, '') <> '${MENSAJE}') as a_mano from public.estado_sitio`),
);

// Solo apagar lo que dejó encendido una publicación (lo llama publicar.yml al final, pase lo que pase).
if (args.includes("--solo-apagar")) {
  sql(`update public.estado_sitio set mantenimiento = false, mensaje = null, vuelve_hacia = null, cambiado_en = now() where mantenimiento and mensaje = '${MENSAJE}'`);
  decir("«En boxes» de publicación: apagado (si lo estaba)");
  process.exit(0);
}
let conMantenimiento = !args.includes("--sin-mantenimiento") && (args.includes("--mantenimiento") || pendientes.length > 0);

decir(`versión ${version} → ${SITIO}${DESPLEGAR ? " (publica GitHub con Vercel)" : sinSubir ? " (código ya subido)" : ` (rama ${RAMA})`}`);
decir(pendientes.length ? `migraciones nuevas: ${pendientes.join(", ")}` : "sin migraciones nuevas");

let encendido = false;
const encender = () => {
  sql(
    `update public.estado_sitio set mantenimiento = true, mensaje = '${MENSAJE}', vuelve_hacia = now() + interval '6 minutes', cambiado_en = now() where id`,
  );
  encendido = true;
};
const apagar = () => {
  if (yaEstaba) return;
  sql("update public.estado_sitio set mantenimiento = false, mensaje = null, vuelve_hacia = null, cambiado_en = now() where id");
  if (encendido) decir("«En boxes» apagado: la app vuelve a estar abierta");
  encendido = false;
};
// Si matan el programa a medias (tiempo agotado, cancelado), «En boxes» no se queda puesto.
for (const senal of ["SIGTERM", "SIGINT"]) {
  process.on(senal, () => {
    try {
      if (encendido) apagar();
    } finally {
      process.exit(1);
    }
  });
}

// Para saber cuándo está la nueva en el aire, la versión tiene que cambiar (package.json y lib/novedades.ts).
// Desde GitHub (--sin-subir o PUBLICAR_DESPLEGAR), Vercel puede haberla publicado ya por su cuenta al subir (si no está
// puesta PUBLICA_GITHUB=1): entonces solo quedan las migraciones, sin «En boxes».
if (conMantenimiento && (sinSubir || DESPLEGAR) && (await laNuevaEnElAire())) {
  decir(`la ${version} ya estaba en el aire (la publicó Vercel al subir): aplico las migraciones sin «En boxes»`);
  conMantenimiento = false;
}
if (conMantenimiento && !DESPLEGAR && (await versionPublicada()) === version) {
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
    process.stdout.write(ejecutar("npx supabase db push --linked --yes", 8 * 60_000));
  }
  if (DESPLEGAR) {
    // Antes de tocar nada: cuál es la versión que funciona ahora, para volver a ella si la nueva sale rota.
    anterior = (await sana()) ? await despliegueActual() : null;
    decir(anterior ? `si la nueva falla, se vuelve a ${anterior}` : "no hay una versión sana a la que volver (o no se puede saber cuál es)");
    decir("publicando la app en Vercel…");
    const salida = execSync(DESPLEGAR, { stdio: ["ignore", "pipe", "inherit"], shell: "/bin/bash", encoding: "utf8", timeout: 15 * 60_000 });
    nuevo = (salida.match(/https:\/\/[a-z0-9-]+\.vercel\.app/g) ?? []).pop() ?? null;
  } else if (!sinSubir) {
    decir("subiendo el código…");
    execSync(`git push origin ${RAMA}`, { stdio: "inherit" });
  }

  decir(`esperando a que Vercel publique la ${version}…`);
  const inicio = Date.now();
  // Con GitHub publicando, Vercel ya ha terminado al llegar aquí: 4 minutos sobran. Si tras un «rollback» Vercel dejó
  // de poner sola la versión nueva en la dirección del sitio, se le pide («promote») y se espera otro poco.
  const esperar = async (ms) => {
    const desde = Date.now();
    let rotas = 0;
    while (Date.now() - desde < ms) {
      if (await laNuevaEnElAire()) return true;
      // Publicando GitHub, Vercel ya ha terminado: si el sitio no responde tres veces seguidas, la nueva ha salido rota.
      rotas = (await estadoDelSitio()) === null ? rotas + 1 : 0;
      if (DESPLEGAR && rotas >= 3) return false;
      await dormir(10_000);
    }
    return laNuevaEnElAire();
  };
  let publicada = await esperar(DESPLEGAR ? 4 * 60_000 : ESPERA_MAXIMA_MS);
  if (!publicada && DESPLEGAR && nuevo && (await sana())) {
    decir("la dirección del sitio sigue en la versión anterior: pido a Vercel que ponga la nueva");
    vercel(`promote ${nuevo} --yes`);
    publicada = await esperar(3 * 60_000);
  }
  if (!publicada || !(await sana())) {
    throw new Error(`la ${version}${COMMIT ? ` (${COMMIT})` : ""} no responde bien en ${SITIO} (está la ${(await versionPublicada()) ?? "desconocida"}).`);
  }
  decir(`la ${version} ya está en el aire y responde (${Math.round((Date.now() - inicio) / 1000)} s)`);
  apagar();
  decir("hecho");
} catch (error) {
  console.error(`[publicar] FALLO: ${error instanceof Error ? error.message : error}`);
  // La app nueva no ha salido bien: se vuelve sola a la que funcionaba, antes de quitar «En boxes».
  if (DESPLEGAR && anterior && !(await sana())) {
    try {
      decir(`vuelvo a la versión anterior (${anterior})…`);
      vercel(`rollback ${anterior} --yes`);
      for (let i = 0; i < 12 && !(await sana()); i++) await dormir(10_000);
      decir((await sana()) ? "la versión anterior vuelve a estar en el aire" : "ATENCIÓN: el sitio sigue sin responder tras volver atrás. Mira el panel de Vercel.");
    } catch (e) {
      console.error(`[publicar] No he podido volver a la versión anterior: hazlo en Vercel (Deployments > Instant Rollback). (${e instanceof Error ? e.message : e})`);
    }
  }
  try {
    apagar();
  } catch (e) {
    console.error(`[publicar] Y no he podido apagar «En boxes»: apágalo en /admin. (${e instanceof Error ? e.message : e})`);
  }
  process.exit(1);
}
