// Motor de la simulación de Jauría: hace que los personajes de `personajes.json` usen el sitio de pruebas como
// personas de verdad (con su propia sesión, por las mismas reglas que la app) y apunta todo lo que pasa.
//
//   node simulacion/motor.mjs montar <enlace o token de la invitación del presidente>
//   node simulacion/motor.mjs estado            → JSON con lo que pasa en el club (para decidir la siguiente ronda)
//   node simulacion/motor.mjs ejecutar <ronda.json>
//   node simulacion/motor.mjs visitar [clave …] → abre las pantallas como esas personas y mide errores y tiempos
//
// Los registros quedan en simulacion/registros/ (uno por personaje, más todo.jsonl y errores.jsonl).
// Solo para el sitio de pruebas: los datos son inventados. Nunca apuntarlo al sitio real.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.dirname(AQUI);
const REGISTROS = path.join(AQUI, "registros");
fs.mkdirSync(REGISTROS, { recursive: true });

// ---------------------------------------------------------------------------------------------- Configuración
function leerEnv(fichero) {
  const ruta = path.join(RAIZ, fichero);
  if (!fs.existsSync(ruta)) return {};
  return Object.fromEntries(
    fs.readFileSync(ruta, "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
  );
}
const env = { ...leerEnv(".env.pruebas"), ...leerEnv(".env.simulacion") };
const URL_SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_PUBLICA = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITIO = env.SIM_SITIO || "https://jauria-pruebas.vercel.app";
if (!URL_SUPABASE || !CLAVE_PUBLICA) throw new Error("Falta .env.pruebas con la dirección y la clave pública del proyecto de pruebas.");

// Contraseña de los personajes (de prueba, generada aquí la primera vez y guardada fuera de git).
let CONTRASENA = env.SIM_CONTRASENA;
if (!CONTRASENA) {
  CONTRASENA = `Sim-${crypto.randomBytes(9).toString("base64url")}`;
  fs.appendFileSync(path.join(RAIZ, ".env.simulacion"), `# Simulación de Jauría (solo pruebas). No se sube a git.\nSIM_CONTRASENA=${CONTRASENA}\n`);
}

const GUION = JSON.parse(fs.readFileSync(path.join(AQUI, "personajes.json"), "utf8"));
const CLUB = GUION.club;
const RUTA_ESTADO = path.join(AQUI, "estado.json");
const estado = fs.existsSync(RUTA_ESTADO) ? JSON.parse(fs.readFileSync(RUTA_ESTADO, "utf8")) : { usuarios: {}, extras: [] };
const guardarEstado = () => fs.writeFileSync(RUTA_ESTADO, JSON.stringify(estado, null, 2));
const todos = () => [...GUION.personajes, ...(estado.extras ?? [])];
const personaje = (clave) => todos().find((p) => p.clave === clave) ?? null;
const emailDe = (clave) => estado.usuarios[clave]?.email ?? `${clave}.lobos@sim.jauria.test`;
const claveDeId = (id) => Object.entries(estado.usuarios).find(([, u]) => u.id === id)?.[0] ?? null;
const idDe = (clave) => estado.usuarios[clave]?.id ?? null;

// ---------------------------------------------------------------------------------------------- Registro
const RONDA = process.env.SIM_RONDA || new Date().toISOString().slice(0, 16);
function anotar(registro) {
  const linea = JSON.stringify({ cuando: new Date().toISOString(), ronda: RONDA, ...registro }) + "\n";
  fs.appendFileSync(path.join(REGISTROS, "todo.jsonl"), linea);
  if (registro.quien) fs.appendFileSync(path.join(REGISTROS, `${registro.quien}.jsonl`), linea);
  if (registro.ok === false) fs.appendFileSync(path.join(REGISTROS, "errores.jsonl"), linea);
}

// ---------------------------------------------------------------------------------------------- Sesiones
const sesiones = new Map();
async function como(clave) {
  if (sesiones.has(clave)) return sesiones.get(clave);
  const cliente = createClient(URL_SUPABASE, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cliente.auth.signInWithPassword({ email: emailDe(clave), password: CONTRASENA });
  if (error) throw new Error(`${clave} no puede entrar: ${error.message}`);
  estado.usuarios[clave] = { ...(estado.usuarios[clave] ?? {}), id: data.user.id, email: emailDe(clave) };
  sesiones.set(clave, cliente);
  return cliente;
}
const anonimo = () => createClient(URL_SUPABASE, CLAVE_PUBLICA, { auth: { persistSession: false } });

// ---------------------------------------------------------------------------------------------- Dibujos
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];
async function aWebp(svg) {
  return sharp(Buffer.from(svg)).webp({ quality: 78 }).toBuffer();
}
function svgCara() {
  const piel = azar(["#f1c7a5", "#e0ac83", "#c68b62", "#a86d4a"]);
  const pelo = azar(["#2b1d14", "#4a3020", "#c9c9c9", "#d9a441", "#151515"]);
  const fondo = azar(["#1e3a5f", "#5b2333", "#2f4f2f", "#4b2e83", "#7a4a12"]);
  const barba = Math.random() < 0.5;
  const gafas = Math.random() < 0.4;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="${fondo}"/>
<path d="M86 512c10-110 80-160 170-160s160 50 170 160z" fill="#1d1d1f"/><ellipse cx="256" cy="236" rx="112" ry="132" fill="${piel}"/>
<path d="M144 220c0-90 50-128 112-128s112 38 112 128c-20-46-60-64-112-64s-92 18-112 64z" fill="${pelo}"/>
${barba ? `<path d="M150 260c6 80 50 132 106 132s100-52 106-132c-20 40-56 60-106 60s-86-20-106-60z" fill="${pelo}"/>` : ""}
${gafas ? `<rect x="168" y="210" width="76" height="46" rx="18" fill="#111"/><rect x="268" y="210" width="76" height="46" rx="18" fill="#111"/>` : `<circle cx="210" cy="236" r="10" fill="#222"/><circle cx="302" cy="236" r="10" fill="#222"/>`}
<path d="M226 318q30 18 60 0" stroke="#7a3b2e" stroke-width="8" fill="none"/></svg>`;
}
function svgPaisaje(texto = "", conMoto = true) {
  const cielo = azar([["#ff9a5a", "#4a2c6b"], ["#8ec5fc", "#e0c3fc"], ["#f6d365", "#fda085"], ["#5ee7df", "#3a6073"]]);
  const color = azar(["#c62828", "#1565c0", "#f9a825", "#2e7d32", "#212121", "#ef6c00"]);
  const monte = Array.from({ length: 7 }, (_, i) => `${i * 213} ${250 + Math.random() * 180}`).join(" L");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">
<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cielo[1]}"/><stop offset="1" stop-color="${cielo[0]}"/></linearGradient></defs>
<rect width="1280" height="720" fill="url(#c)"/><circle cx="${200 + Math.random() * 880}" cy="170" r="60" fill="#fff6d5" opacity="0.85"/>
<path d="M0 480 L${monte} L1280 480 V720 H0z" fill="#3b3f58" opacity="0.85"/>
<path d="M0 520 Q640 470 1280 540 V720 H0z" fill="#2b2b2b"/><path d="M0 620 Q640 570 1280 640" stroke="#eee" stroke-width="8" stroke-dasharray="50 40" fill="none"/>
${conMoto ? `<circle cx="520" cy="560" r="60" fill="#111"/><circle cx="780" cy="560" r="60" fill="#111"/><path d="M540 500 q90 -70 200 -10 l20 50 l-240 10z" fill="${color}"/>` : ""}
${texto ? `<text x="40" y="690" font-family="sans-serif" font-size="44" font-weight="bold" fill="#fff">${texto.replace(/[<&]/g, "")}</text>` : ""}</svg>`;
}
function svgMeme() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="1080" height="1080" fill="#222"/>
<text x="540" y="200" font-family="Impact, sans-serif" font-size="90" fill="#fff" text-anchor="middle">CUANDO DICES</text>
<text x="540" y="320" font-family="Impact, sans-serif" font-size="90" fill="#fff" text-anchor="middle">"SOLO UNA CERVEZA"</text>
<circle cx="540" cy="680" r="220" fill="#f9a825"/><circle cx="470" cy="620" r="25" fill="#222"/><circle cx="610" cy="620" r="25" fill="#222"/>
<path d="M430 760 q110 90 220 0" stroke="#222" stroke-width="20" fill="none"/></svg>`;
}

/** La sesión de quien actúa, para la subida de fotos de la web. */
async function tokenDe(cliente) {
  const { data } = await cliente.auth.getSession();
  if (!data.session) throw new Error("Sin sesión para subir la foto");
  return data.session.access_token;
}

/**
 * Sube una imagen como esa persona, por la web publicada (`/api/fotos`, con las mismas reglas que la app). `ruta` dice
 * la carpeta y el principio del nombre; el nombre al azar lo pone el servidor y devuelve la ruta final.
 */
async function subir(cliente, ruta, svg) {
  const corte = ruta.lastIndexOf("/");
  const datos = new FormData();
  datos.set("carpeta", ruta.slice(0, corte));
  datos.set("prefijo", ruta.slice(corte + 1).replace(/[0-9a-f-]{36}\.webp$/, ""));
  datos.set("fotos", new Blob([await aWebp(svg)], { type: "image/webp" }), "foto.webp");
  const r = await fetch(`${SITIO}/api/fotos`, { method: "POST", headers: { Authorization: `Bearer ${await tokenDe(cliente)}` }, body: datos });
  const cuerpo = await r.json().catch(() => ({}));
  if (!r.ok || !cuerpo.rutas?.[0]) throw new Error(`No sube la imagen (${ruta.startsWith("u/") ? "perfil" : "club"}): ${cuerpo.error ?? r.status}`);
  return cuerpo.rutas[0];
}

/** Borra imágenes como esa persona (registro y ficheros). */
async function quitarFotos(cliente, rutas) {
  await fetch(`${SITIO}/api/fotos`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await tokenDe(cliente)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ rutas }),
  }).catch(() => undefined);
}

// ---------------------------------------------------------------------------------------------- Rutas
const rad = (g) => (g * Math.PI) / 180;
function km(a, b) {
  const d = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(d));
}
/** De unos puntos de paso a un trazado con puntos cada ~1 km (como un GPX aligerado), con algo de curva. */
function trazado(puntos) {
  const salida = [];
  for (let i = 0; i < puntos.length - 1; i++) {
    const [a, b] = [puntos[i], puntos[i + 1]];
    const n = Math.max(2, Math.ceil(km(a, b)));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const curva = Math.sin(t * Math.PI * 3) * 0.003;
      salida.push([+(a[0] + (b[0] - a[0]) * t + curva).toFixed(5), +(a[1] + (b[1] - a[1]) * t - curva).toFixed(5)]);
    }
  }
  salida.push(puntos.at(-1));
  return salida.slice(0, 5000);
}

// ---------------------------------------------------------------------------------------------- Montar
async function aceptarInvitacion(token, p, navegador) {
  const pagina = await navegador.newPage();
  try {
    await pagina.goto(`${SITIO}/c/${CLUB.slug}/unirse/${token}`, { waitUntil: "domcontentloaded" });
    await pagina.getByLabel("Nombre y apellidos").fill(p.nombre);
    await pagina.getByLabel("Email").fill(emailDe(p.clave));
    await pagina.getByLabel("Tu moto (opcional)").fill(p.moto ?? "");
    await pagina.getByLabel("Contraseña").fill(CONTRASENA);
    await pagina.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
    await pagina.waitForURL(/\/c\/.+\/(inicio|perfil)/, { timeout: 30_000 });
  } finally {
    await pagina.close();
  }
}

async function ponerPerfil(p) {
  const c = await como(p.clave);
  const id = idDe(p.clave);
  const fotos = {};
  if (p.fotos === "ambas" || p.fotos === "cara") fotos.foto_ruta = await subir(c, `u/${id}/${crypto.randomUUID()}.webp`, svgCara());
  if (p.fotos === "ambas" || p.fotos === "moto") fotos.moto_foto_ruta = await subir(c, `u/${id}/${crypto.randomUUID()}.webp`, svgPaisaje("", true));
  const { error } = await c.from("perfiles").update({ mote: p.mote, moto: p.moto, moto_tipo: p.tipo, localidad: p.localidad, sobre_mi: p.sobre_mi, ...fotos }).eq("id", id);
  if (error) throw new Error(`perfil de ${p.clave}: ${error.message}`);
  await c.from("perfiles_reservados").upsert({ usuario_id: id, telefono: p.telefono ?? null, telefono_visible: Math.random() < 0.5, emergencia_nombre: "Familiar (inventado)", emergencia_telefono: "600 999 000" });
}

async function montar(enlace) {
  const token = (enlace ?? "").split("/").pop();
  if (!/^[0-9a-f]{64}$/.test(token ?? "")) throw new Error("Pasa el enlace (o el token) de la invitación del presidente.");
  const { chromium } = await import("@playwright/test");
  const navegador = await chromium.launch();
  try {
    const presi = GUION.personajes.find((p) => p.rol === "presidente");
    if (!estado.usuarios[presi.clave]) {
      await aceptarInvitacion(token, presi, navegador);
      await como(presi.clave);
      anotar({ quien: presi.clave, hace: "alta", ok: true, nota: "Acepta la invitación de presidente" });
    }
    const c = await como(presi.clave);
    const { data: club } = await c.from("clubes").select("id").eq("slug", CLUB.slug).single();
    estado.club_id = club.id;
    guardarEstado();
    await c.from("clubes").update({ lema: CLUB.lema, descripcion: CLUB.descripcion, localidad: CLUB.localidad, provincia: CLUB.provincia, color: CLUB.color, en_liga: true, meta_km: 3000 }).eq("id", club.id);

    for (const p of GUION.personajes) {
      if (estado.usuarios[p.clave]?.id) continue;
      await darDeAlta(p, presi.clave, navegador);
    }
    for (const p of GUION.personajes) {
      if (estado.usuarios[p.clave]?.perfil) continue;
      await ponerPerfil(p);
      estado.usuarios[p.clave].perfil = true;
      guardarEstado();
      anotar({ quien: p.clave, hace: "perfil", ok: true, nota: `fotos: ${p.fotos}` });
    }
  } finally {
    await navegador.close();
    guardarEstado();
  }
  console.log(`Montado: ${Object.keys(estado.usuarios).length} personajes en ${CLUB.slug}.`);
}

/** Alguien de la junta invita a la persona y esta acepta desde el enlace, como en la vida real. */
async function darDeAlta(p, quienInvita, navegador) {
  const c = await como(quienInvita);
  const { data, error } = await c
    .from("invitaciones")
    .insert({ club_id: estado.club_id, nombre: p.nombre, email: emailDe(p.clave), rol: p.rol, cargo: p.cargo ?? null })
    .select("token")
    .single();
  if (error) throw new Error(`invitar a ${p.clave}: ${error.message}`);
  await aceptarInvitacion(data.token, p, navegador);
  await como(p.clave);
  guardarEstado();
  anotar({ quien: p.clave, hace: "alta", ok: true, nota: `Invitado por ${quienInvita} como ${p.rol}` });
}

// ---------------------------------------------------------------------------------------------- Estado
const enMadrid = (f) => new Date(f).toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
async function verEstado() {
  const c = await como("presi");
  const club = estado.club_id;
  const nombre = (id) => claveDeId(id) ?? (id ? `otro:${String(id).slice(0, 8)}` : null);
  const desde = new Date(Date.now() - 4 * 86400_000).toISOString();
  const [miembros, salidas, chat, noticias, encuestas, denuncias, cuotas, solicitudes] = await Promise.all([
    c.from("miembros").select("usuario_id, rol, cargo, activo").eq("club_id", club),
    c.from("salidas").select("id, titulo, fecha, estado, oficial, abierta, plazas, apuntados, ruta_km, creado_por, punto_encuentro, tipos_moto").eq("club_id", club).gte("fecha", desde).order("fecha"),
    c.from("chat_mensajes").select("id, canal, salida_id, noticia_id, autor_id, texto, creado_en").eq("club_id", club).order("creado_en", { ascending: false }).limit(80),
    c.from("noticias").select("id, titulo, cuerpo, visibilidad, fijada, publicada_en, autor_id").eq("club_id", club).order("publicada_en", { ascending: false }).limit(8),
    c.from("encuestas").select("id, pregunta, opciones, cierra_en, creada_por").eq("club_id", club).order("creada_en", { ascending: false }).limit(5),
    c.from("denuncias").select("id, tipo, ref, denunciado, denunciante, motivo, estado, creada_en").eq("club_id", club).eq("estado", "abierta"),
    c.from("cuotas").select("id, nombre, importe, vence").eq("club_id", club),
    c.from("solicitudes").select("id, nombre, estado, traido_por, creado_en").eq("club_id", club).eq("estado", "pendiente"),
  ]);
  const ids = (salidas.data ?? []).map((s) => s.id);
  const vacio = { data: [] };
  const [asis, inter, lleg, fotos] = await Promise.all([
    ids.length ? c.from("asistencias").select("salida_id, usuario_id, fue").in("salida_id", ids) : vacio,
    ids.length ? c.from("salida_interesados").select("salida_id, usuario_id").in("salida_id", ids) : vacio,
    ids.length ? c.from("llegadas").select("salida_id, usuario_id").in("salida_id", ids) : vacio,
    ids.length ? c.from("salida_fotos").select("id, salida_id, autor_id").in("salida_id", ids) : vacio,
  ]);
  const { data: manada } = await c.rpc("manada", { p_club: club, p_anio: null });
  const miembro = (clave) => (miembros.data ?? []).find((m) => m.usuario_id === idDe(clave));
  const resumen = {
    ahora: enMadrid(Date.now()),
    club: { id: club, slug: CLUB.slug, base: CLUB.base },
    personajes: todos().map((p) => ({ clave: p.clave, mote: p.mote, nombre: p.nombre, rol: miembro(p.clave)?.rol ?? "fuera", activo: miembro(p.clave)?.activo ?? false, tipo: p.tipo })),
    salidas: (salidas.data ?? []).map((s) => ({
      id: s.id, titulo: s.titulo, fecha: enMadrid(s.fecha), estado: s.estado, oficial: s.oficial, km: s.ruta_km, organiza: nombre(s.creado_por), punto: s.punto_encuentro, solo_para: s.tipos_moto, plazas: s.plazas,
      apuntados: (asis.data ?? []).filter((a) => a.salida_id === s.id).map((a) => `${nombre(a.usuario_id)}${a.fue === false ? " (no fue)" : a.fue ? " (fue)" : ""}`),
      interesados: (inter.data ?? []).filter((a) => a.salida_id === s.id).map((a) => nombre(a.usuario_id)),
      llegaron: (lleg.data ?? []).filter((a) => a.salida_id === s.id).map((a) => nombre(a.usuario_id)),
      fotos: (fotos.data ?? []).filter((f) => f.salida_id === s.id).map((f) => ({ id: f.id, de: nombre(f.autor_id) })),
    })),
    chat: (chat.data ?? []).reverse().map((m) => ({ id: m.id, canal: m.canal, sobre: m.salida_id ?? m.noticia_id ?? null, de: nombre(m.autor_id), texto: m.texto, cuando: enMadrid(m.creado_en) })),
    noticias: (noticias.data ?? []).map((n) => ({ id: n.id, titulo: n.titulo, cuerpo: (n.cuerpo ?? "").slice(0, 200), visibilidad: n.visibilidad, de: nombre(n.autor_id) })),
    encuestas: encuestas.data ?? [],
    denuncias_abiertas: (denuncias.data ?? []).map((d) => ({ ...d, denunciado: nombre(d.denunciado), denunciante: nombre(d.denunciante) })),
    cuotas: cuotas.data ?? [],
    solicitudes_pendientes: solicitudes.data ?? [],
    manada: (manada ?? []).slice(0, 15).map((m) => ({ quien: nombre(m.usuario_id), puntos: m.puntos, rutas: m.rutas })),
    errores_recientes: leerErroresRecientes(),
    fallos_de_lectura: [miembros, salidas, chat, noticias, encuestas, denuncias, cuotas, solicitudes].filter((r) => r.error).map((r) => r.error.message),
  };
  console.log(JSON.stringify(resumen, null, 1));
}
function leerErroresRecientes() {
  const f = path.join(REGISTROS, "errores.jsonl");
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).slice(-10).map((l) => {
    const r = JSON.parse(l);
    return { quien: r.quien, hace: r.hace, error: r.error };
  });
}

// ---------------------------------------------------------------------------------------------- Acciones
const variables = {};
const ref = (v) => (typeof v === "string" && v.startsWith("$") ? variables[v.slice(1)] ?? null : v);
async function salidaDe(c, id) {
  const { data } = await c.from("salidas").select("id, fecha, encuentro_lat, encuentro_lon").eq("id", ref(id)).single();
  if (!data) throw new Error("No ve esa salida");
  return data;
}
/** «dentro de N días a las HH:MM» (hora de Madrid), o una fecha ISO. */
function fechaDe(a) {
  if (a.fecha) return new Date(a.fecha).toISOString();
  const d = new Date(Date.now() + (a.dias ?? 3) * 86400_000);
  const [h, m] = (a.hora ?? "09:00").split(":").map(Number);
  const madrid = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
  const desfase = d.getTime() - madrid.getTime();
  madrid.setHours(h, m, 0, 0);
  return new Date(madrid.getTime() + desfase).toISOString();
}

const ACCIONES = {
  async escribir(c, a) {
    const sobre = ref(a.sobre);
    const canal = a.canal ?? "general";
    const { data, error } = await c.from("chat_mensajes").insert({ club_id: estado.club_id, canal, salida_id: canal === "salida" ? sobre : null, noticia_id: canal === "noticia" ? sobre : null, texto: a.texto }).select("id").single();
    if (error) throw error;
    await c.rpc("marcar_visto", { p_canal: canal, p_ref: canal === "salida" || canal === "noticia" ? sobre : estado.club_id });
    return data.id;
  },
  async leer(c, a) {
    const { error } = await c.rpc("marcar_visto", { p_canal: a.canal ?? "general", p_ref: ref(a.sobre) ?? estado.club_id });
    if (error) throw error;
  },
  async borrar_mensaje(c, a) {
    const { data, error } = await c.from("chat_mensajes").delete().eq("id", ref(a.mensaje)).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("No ha podido borrar ese mensaje (no es suyo o no modera)");
  },
  async publicar_noticia(c, a) {
    const fotos = [];
    for (let i = 0; i < Math.min(a.fotos ?? 0, 6); i++) fotos.push(await subir(c, `${estado.club_id}/${crypto.randomUUID()}.webp`, svgPaisaje(a.titulo?.slice(0, 30))));
    const { data, error } = await c.from("noticias").insert({ club_id: estado.club_id, titulo: a.titulo, cuerpo: a.cuerpo, visibilidad: a.visibilidad ?? "socios", fijada: !!a.fijada, fotos }).select("id").single();
    if (error) throw error;
    return data.id;
  },
  async leer_noticia(c, a) {
    const { error } = await c.from("noticias_leidas").insert({ noticia_id: ref(a.noticia) });
    if (error && error.code !== "23505") throw error;
    await c.rpc("marcar_visto", { p_canal: "noticia", p_ref: ref(a.noticia) });
  },
  async crear_salida(c, a) {
    const encuentro = a.lat && a.lon ? [a.lat, a.lon] : [CLUB.base.lat, CLUB.base.lon];
    const ruta = a.puntos?.length >= 2 ? trazado(a.puntos) : null;
    const { data, error } = await c
      .from("salidas")
      .insert({
        club_id: estado.club_id, titulo: a.titulo, fecha: fechaDe(a), punto_encuentro: a.punto ?? CLUB.base.nombre, descripcion: a.descripcion ?? null,
        plazas: a.plazas ?? null, abierta: !!a.abierta, tipos_moto: a.solo_para ?? [], encuentro_lat: encuentro[0], encuentro_lon: encuentro[1],
        ruta, ruta_nombre: ruta ? a.ruta_nombre ?? a.titulo : null, comida: a.comida ?? null, precio: a.precio ?? null, dificultad: a.dificultad ?? null,
        repostaje: a.repostaje ?? null, vuelta: a.vuelta ?? null, llevar: a.llevar ?? null,
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  },
  async editar_salida(c, a) {
    const campos = { ...(a.campos ?? {}) };
    if (a.dias !== undefined || a.fecha) campos.fecha = fechaDe(a);
    if (a.puntos) campos.ruta = trazado(a.puntos);
    const { data, error } = await c.from("salidas").update(campos).eq("id", ref(a.salida)).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("No puede editar esa salida");
  },
  async cancelar_salida(c, a) {
    const { data, error } = await c.from("salidas").update({ estado: "cancelada" }).eq("id", ref(a.salida)).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("No puede cancelar esa salida");
  },
  async apuntarse(c, a) {
    const { error } = await c.from("asistencias").insert({ salida_id: ref(a.salida) });
    if (error) throw error;
  },
  async borrarse(c, a, quien) {
    const { data, error } = await c.from("asistencias").delete().eq("salida_id", ref(a.salida)).eq("usuario_id", idDe(quien)).select("salida_id");
    if (error) throw error;
    if (!data?.length) throw new Error("No estaba apuntado o no puede borrarse");
  },
  async me_interesa(c, a) {
    const { error } = await c.from("salida_interesados").insert({ salida_id: ref(a.salida) });
    if (error) throw error;
  },
  async estoy_aqui(c, a) {
    const s = await salidaDe(c, a.salida);
    const lejos = a.desde_casa ? 0.05 : 0; // unos 5 km: para probar el truco de marcarlo sin estar
    const { error } = await c.rpc("estoy_aqui", { p_salida: s.id, p_lat: (s.encuentro_lat ?? CLUB.base.lat) + lejos + (Math.random() - 0.5) * 0.0006, p_lon: (s.encuentro_lon ?? CLUB.base.lon) + (Math.random() - 0.5) * 0.0006 });
    if (error) throw error;
  },
  async pasar_lista(c, a) {
    const { error } = await c.rpc("pasar_lista", { p_salida: ref(a.salida), p_fueron: (a.fueron ?? []).map(idDe).filter(Boolean) });
    if (error) throw error;
  },
  async hacer_oficial(c, a) {
    const { error } = await c.rpc("oficializar_salida", { p_salida: ref(a.salida) });
    if (error) throw error;
  },
  async subir_foto(c, a, quien) {
    const ids = [];
    for (let i = 0; i < Math.min(a.n ?? 1, 6); i++) {
      const ruta = await subir(c, `${estado.club_id}/g.${idDe(quien)}.${crypto.randomUUID()}.webp`, a.meme ? svgMeme() : svgPaisaje(a.pie ?? "", Math.random() < 0.7));
      const { data, error } = await c.from("salida_fotos").insert({ salida_id: ref(a.salida), ruta }).select("id").single();
      if (error) {
        await quitarFotos(c, [ruta]);
        throw error;
      }
      ids.push(data.id);
    }
    return ids[0];
  },
  async votar_moto(c, a, quien) {
    const { error } = await c.from("votos_moto_del_dia").upsert({ salida_id: ref(a.salida), votante_id: idDe(quien), elegido_id: idDe(a.a) }, { onConflict: "salida_id,votante_id" });
    if (error) throw error;
  },
  async crear_encuesta(c, a, quien) {
    const { data, error } = await c
      .from("encuestas")
      .insert({ club_id: estado.club_id, pregunta: a.pregunta, opciones: a.opciones, varias: !!a.varias, cierra_en: a.dias_para_cerrar ? new Date(Date.now() + a.dias_para_cerrar * 86400_000).toISOString() : null, creada_por: idDe(quien) })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  },
  async votar_encuesta(c, a) {
    const { error } = await c.rpc("votar_encuesta", { p_encuesta: ref(a.encuesta), p_opciones: a.opciones });
    if (error) throw error;
  },
  async denunciar(c, a) {
    const { error } = await c.from("denuncias").insert({ club_id: estado.club_id, tipo: a.tipo, ref: ref(a.ref), denunciado: idDe(a.contra) ?? null, motivo: a.motivo ?? null });
    if (error) throw error;
  },
  async atender_denuncia(c, a) {
    const { data, error } = await c.from("denuncias").update({ estado: a.estado ?? "resuelta" }).eq("id", ref(a.denuncia)).select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("No puede atender esa denuncia");
  },
  async borrar_foto(c, a) {
    const { data, error } = await c.from("salida_fotos").delete().eq("id", ref(a.foto)).select("ruta");
    if (error) throw error;
    if (!data?.length) throw new Error("No puede borrar esa foto");
    await quitarFotos(c, [data[0].ruta]);
  },
  async bloquear(c, a) {
    const { error } = await c.from("bloqueos").upsert({ bloqueado_id: idDe(a.a) }, { onConflict: "usuario_id,bloqueado_id", ignoreDuplicates: true });
    if (error) throw error;
  },
  async moderar_perfil(c, a) {
    const { error } = await c.rpc("moderar_perfil", { p_usuario: idDe(a.a), p_foto: !!a.foto, p_moto: !!a.moto, p_textos: !!a.textos });
    if (error) throw error;
  },
  async cambiar_perfil(c, a, quien) {
    const campos = {};
    for (const k of ["mote", "sobre_mi", "moto", "moto_tipo", "localidad"]) if (k in a) campos[k] = a[k];
    if (a.foto === "nueva") campos.foto_ruta = await subir(c, `u/${idDe(quien)}/${crypto.randomUUID()}.webp`, svgCara());
    if (a.foto_moto === "nueva") campos.moto_foto_ruta = await subir(c, `u/${idDe(quien)}/${crypto.randomUUID()}.webp`, svgPaisaje("", true));
    if (a.foto === "quitar") campos.foto_ruta = null;
    const { error } = await c.from("perfiles").update(campos).eq("id", idDe(quien));
    if (error) throw error;
  },
  async avisar_problema(c, a) {
    const { error } = await c.from("incidencias").insert({ club_id: estado.club_id, texto: a.texto });
    if (error) throw error;
  },
  async crear_cuota(c, a) {
    const { data, error } = await c.from("cuotas").insert({ club_id: estado.club_id, nombre: a.nombre, importe: a.importe, vence: a.vence ?? null }).select("id").single();
    if (error) throw error;
    return data.id;
  },
  async marcar_pagada(c, a) {
    const { error } = await c.from("cuota_pagos").insert({ cuota_id: ref(a.cuota), usuario_id: idDe(a.de) });
    if (error) throw error;
  },
  async cambiar_rol(c, a) {
    const campos = {};
    if (a.rol) campos.rol = a.rol;
    if ("cargo" in a) campos.cargo = a.cargo;
    const { data, error } = await c.from("miembros").update(campos).eq("club_id", estado.club_id).eq("usuario_id", idDe(a.a)).select("usuario_id");
    if (error) throw error;
    if (!data?.length) throw new Error("No puede cambiar el rol de esa persona");
  },
  async quiero_unirme(_c, a) {
    // Alguien de fuera rellena «Quiero unirme» en la web del club (sin cuenta).
    const { error } = await anonimo()
      .from("solicitudes")
      .insert({ club_id: estado.club_id, nombre: a.nombre, email: a.email ?? `${crypto.randomUUID().slice(0, 6)}@fuera.sim.jauria.test`, telefono: a.telefono ?? null, moto: a.moto ?? null, mensaje: a.mensaje ?? null, traido_por: idDe(a.traido_por) ?? null });
    if (error) throw error;
  },
  async alta_nuevo(_c, a, quien) {
    // Un personaje nuevo entra en el club: lo invita `quien` (de la junta) y acepta desde el enlace.
    const p = a.persona;
    if (!p?.clave || personaje(p.clave)) throw new Error("Falta la clave del personaje nuevo o ya existe");
    estado.extras = [...(estado.extras ?? []), p];
    guardarEstado();
    const { chromium } = await import("@playwright/test");
    const navegador = await chromium.launch();
    try {
      await darDeAlta(p, quien, navegador);
      await ponerPerfil(p);
      estado.usuarios[p.clave].perfil = true;
      guardarEstado();
    } finally {
      await navegador.close();
    }
  },
  async salir_del_club(c) {
    const { error } = await c.rpc("salir_del_club", { p_club: estado.club_id });
    if (error) throw error;
  },
};

async function ejecutar(fichero) {
  const ronda = JSON.parse(fs.readFileSync(path.resolve(fichero), "utf8"));
  const lista = Array.isArray(ronda) ? ronda : ronda.acciones;
  let bien = 0;
  let mal = 0;
  for (const a of lista) {
    const inicio = Date.now();
    const { quien, hace, piensa, guardar_como, ...args } = a;
    try {
      if (!ACCIONES[hace]) throw new Error(`Acción desconocida: ${hace}`);
      const c = hace === "quiero_unirme" ? null : await como(quien);
      const resultado = await ACCIONES[hace](c, args, quien);
      if (guardar_como && resultado) variables[guardar_como] = resultado;
      anotar({ quien, hace, args, piensa, ok: true, ms: Date.now() - inicio, resultado: resultado ?? null });
      bien++;
    } catch (e) {
      anotar({ quien, hace, args, piensa, ok: false, ms: Date.now() - inicio, error: e?.message ?? String(e), pista: e?.hint ?? null, codigo: e?.code ?? null });
      mal++;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  guardarEstado();
  console.log(JSON.stringify({ ronda: RONDA, bien, mal, variables }, null, 1));
}

// ---------------------------------------------------------------------------------------------- Visitas
const PANTALLAS = ["inicio", "salidas", "chat", "socios", "ranking", "perfil", "calendario", "encuestas", "avisos", "carne", "cuotas", "junta"];
async function visitar(claves) {
  const { chromium } = await import("@playwright/test");
  const navegador = await chromium.launch();
  const elegidos = claves.length ? claves : Object.keys(estado.usuarios).sort(() => Math.random() - 0.5).slice(0, 3);
  try {
    for (const quien of elegidos) {
      const contexto = await navegador.newContext({ viewport: { width: 412, height: 915 }, locale: "es-ES" });
      const pagina = await contexto.newPage();
      const errores = [];
      pagina.on("pageerror", (e) => errores.push(`pageerror: ${e.message}`));
      pagina.on("console", (m) => m.type() === "error" && errores.push(`console: ${m.text().slice(0, 200)}`));
      await pagina.goto(`${SITIO}/entrar`);
      await pagina.getByLabel("Email").fill(emailDe(quien));
      await pagina.getByLabel("Contraseña").fill(CONTRASENA);
      await pagina.getByRole("button", { name: "Entrar" }).click();
      await pagina.waitForURL(/\/c\//, { timeout: 30_000 }).catch(() => errores.push("no llega a su club tras entrar"));
      for (const p of PANTALLAS) {
        const antes = errores.length;
        const inicio = Date.now();
        const r = await pagina.goto(`${SITIO}/c/${CLUB.slug}/${p}`, { waitUntil: "load" }).catch(() => null);
        const ms = Date.now() - inicio;
        const http = r?.status() ?? 0;
        const ok = http > 0 && http < 400 && errores.length === antes;
        if (!ok) await pagina.screenshot({ path: path.join(REGISTROS, `captura-${quien}-${p}-${Date.now()}.png`) }).catch(() => {});
        anotar({ quien, hace: "visitar", args: { pantalla: p }, ok, ms, estado_http: http, acaba_en: new URL(pagina.url()).pathname, error: ok ? undefined : errores.slice(antes).join(" | ") || `HTTP ${http}` });
      }
      await contexto.close();
    }
  } finally {
    await navegador.close();
  }
}

// ---------------------------------------------------------------------------------------------- Arranque
const [orden, ...resto] = process.argv.slice(2);
try {
  if (orden === "montar") await montar(resto[0]);
  else if (orden === "estado") await verEstado();
  else if (orden === "ejecutar") await ejecutar(resto[0]);
  else if (orden === "visitar") await visitar(resto);
  else console.log("Uso: montar <enlace> | estado | ejecutar <ronda.json> | visitar [clave …]");
} catch (e) {
  console.error("FALLO:", e?.message ?? e);
  process.exitCode = 1;
}
