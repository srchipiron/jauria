#!/usr/bin/env node
// Correos sueltos de Javi a clubes, desde hola@jauria.club, por el MCP de Brevo. Cómo y cuándo: ../referencias/correo.md
//   node brevo.mjs estado               ¿hay conexión?, envíos que quedan hoy, dominio y a quién no le llega nada
//   node brevo.mjs ver <fichero>        enseña los correos y quién se saltaría; no manda nada
//   node brevo.mjs enviar <fichero>     los manda, uno a uno
//   node brevo.mjs entrega <fichero>    qué ha pasado con cada uno
//   node brevo.mjs bajas <fichero>      pone al día en Brevo quién apagó sus correos en la app: [{ "email", "quiere" }]
// El fichero va FUERA del repositorio (lleva datos de personas): [{ "nombre", "para", "quiere_correos", "asunto", "texto" }]
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// La llave la pone el proxy del entorno y Node no pasa por él si no se le dice al arrancar.
if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const URL_MCP = process.env.BREVO_MCP_URL ?? "https://mcp.brevo.com/v1/brevo/mcp";
const PAUSA = Number(process.env.BREVO_PAUSA ?? 1500);
const YO = { name: "Javi · Jauría", email: "hola@jauria.club" };
const DIAS = 5; // Uno por club cada 5 días como mucho
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const parar = (texto) => { console.error(texto); process.exit(1); };

// La llave la pone el entorno en la cabecera: aquí no se escribe ninguna.
async function pedir(name, args = {}) {
  const r = await fetch(URL_MCP, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(40_000),
  });
  const cuerpo = await r.text();
  if (!r.ok) throw new Error(`Brevo ha contestado ${r.status}: ${cuerpo.slice(0, 200)}`);
  const linea = cuerpo.split("\n").map((l) => l.replace(/^data: /, "")).find((l) => l.startsWith("{"));
  const { result, error } = JSON.parse(linea ?? "{}");
  const texto = result?.content?.[0]?.text ?? "";
  if (error || !result || result.isError) throw new Error(error?.message ?? (texto || "respuesta vacía"));
  // Lo que solo confirma («Success : 204 No Content») no es JSON.
  return /^\s*[[{]/.test(texto) ? JSON.parse(texto) : {};
}
/** Para leer: si Brevo dice «vas muy deprisa», espera y prueba una vez más. Enviar no se repite nunca solo. */
async function leer(name, args) {
  try { return await pedir(name, args); } catch (e) {
    if (!/\(429\)/.test(e.message)) throw e;
    await esperar((Number(/about (\d+) seconds/.exec(e.message)?.[1] ?? 20) + 2) * 1000);
    return pedir(name, args);
  }
}
const dia = (haceDias) => new Date(Date.now() - haceDias * 86_400_000).toISOString().slice(0, 10);
const eventos = async (desde) => (await leer("campaign_analytics_get_email_event_report",
  { startDate: dia(desde), endDate: dia(0), limit: 1000 })).events ?? [];
const deJavi = (evs, para) => evs.filter((v) => v.from === YO.email && v.email.toLowerCase() === para);

function leerFuera(ruta) {
  if (!ruta) parar("Falta el fichero.");
  const repo = realpathSync(fileURLToPath(new URL("../../../../", import.meta.url)));
  if (realpathSync(resolve(ruta)).startsWith(repo.endsWith(sep) ? repo : repo + sep)) parar("Ese fichero está dentro del repositorio, que es público. Ponlo fuera.");
  return JSON.parse(readFileSync(ruta, "utf8"));
}
function cargar(ruta) {
  const correos = leerFuera(ruta);
  if (!Array.isArray(correos) || !correos.length) parar("El fichero tiene que ser una lista de correos.");
  for (const c of correos) {
    for (const k of ["nombre", "para", "asunto", "texto"]) if (!c[k]?.trim()) parar(`A un correo le falta «${k}».`);
    if (typeof c.quiere_correos !== "boolean") parar(`${c.nombre}: falta «quiere_correos» (sale de preferencias_correo, ver correo.md).`);
    c.para = c.para.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.para) || /\.(test|example|invalid)$/.test(c.para)) parar(`Dirección que no vale: ${c.para}`);
  }
  if (new Set(correos.map((c) => c.para)).size < correos.length) parar("Hay una dirección repetida.");
  return correos;
}
const escapar = (t) => t.replace(/[&<>"]/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[s]);
const aHtml = (t) => `<html><body style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222">${t.split(/\n{2,}/)
  .map((p) => `<p>${escapar(p).replace(/\n/g, "<br>").replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`)}</p>`).join("")}</body></html>`;

async function aQuienNo(correos) {
  const { contacts = [] } = await leer("transac_templates_get_transac_blocked_contacts", { limit: 100 });
  const fuera = new Set(contacts.map((c) => c.email.toLowerCase()));
  const evs = await eventos(DIAS);
  return new Map(correos.flatMap(({ para, quiere_correos }) => !quiere_correos ? [[para, "pidió en la app no recibir correos"]]
    : fuera.has(para) ? [[para, "se dio de baja o está bloqueado"]]
    : deJavi(evs, para).length ? [[para, `ya se le escribió en los últimos ${DIAS} días`]] : []));
}

/** Todos los bloqueos (uno por email y remitente). */
async function bloqueos() {
  const todos = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const { contacts = [] } = await leer("transac_templates_get_transac_blocked_contacts", { limit: 100, offset });
    todos.push(...contacts.map((c) => ({ ...c, email: c.email.toLowerCase() })));
    if (contacts.length < 100) break;
    await esperar(PAUSA);
  }
  return todos;
}

const [orden, ruta] = process.argv.slice(2);
try {
  if (orden === "estado") {
    const { plan = [] } = await leer("accounts_get_account");
    const { domains = [] } = await leer("domains_get_domains");
    const d = domains.find((x) => x.domain_name === "jauria.club");
    console.log(`Conectado. Envíos que quedan hoy: ${plan.find((p) => p.creditsType === "sendLimit")?.credits ?? "?"}. jauria.club ${d?.authenticated ? "verificado" : "SIN VERIFICAR: no enviar"}.`);
    const { contacts = [] } = await leer("transac_templates_get_transac_blocked_contacts", { limit: 100 });
    for (const c of contacts) console.log(c.senderEmail === YO.email
      ? `No quiere correos sueltos (los de su cuenta sí le llegan): ${c.email}`
      : `OJO, no le llega nada de la app, tampoco la contraseña: ${c.email} (${c.reason?.code}, ${c.blockedAt?.slice(0, 10)})`);
  } else if (orden === "ver" || orden === "enviar") {
    const correos = cargar(ruta);
    const no = await aQuienNo(correos);
    for (const c of correos) {
      if (no.has(c.para)) { console.log(`SE SALTA ${c.nombre}: ${no.get(c.para)}`); continue; }
      if (orden === "ver") { console.log(`\nPara: ${c.nombre} <${c.para}>\nAsunto: ${c.asunto}\n\n${c.texto}\n`); continue; }
      const { messageId } = await pedir("transac_templates_send_transac_email", {
        sender: YO, replyTo: YO, to: [{ email: c.para, name: c.nombre }], subject: c.asunto, textContent: c.texto, htmlContent: aHtml(c.texto),
      });
      if (!messageId) throw new Error(`${c.nombre}: Brevo no ha confirmado el envío. Mirar «entrega» antes de repetir.`);
      console.log(`Aceptado: ${c.nombre}`);
      await esperar(PAUSA);
    }
  } else if (orden === "entrega") {
    const correos = cargar(ruta);
    const evs = await eventos(DIAS);
    for (const c of correos) console.log(`${c.nombre}: ${deJavi(evs, c.para).map((v) => v.event + (v.reason ? ` (${v.reason})` : "")).reverse().join(" → ") || "nada todavía"}`);
  } else if (orden === "bajas") {
    // Lo mismo que lib/correo/bajas-en-brevo.ts, para mientras la app no tenga su clave. Solo toca hola@ y las campañas.
    const gente = leerFuera(ruta);
    if (!Array.isArray(gente) || gente.some((p) => typeof p.quiere !== "boolean" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email ?? ""))) parar('Tiene que ser una lista de { "email", "quiere" }.');
    const todos = await bloqueos();
    let cerradas = 0, abiertas = 0;
    for (const p of gente) {
      const email = p.email.trim().toLowerCase();
      const suyos = todos.filter((b) => b.email === email);
      const enHola = suyos.find((b) => b.senderEmail === YO.email);
      if (!p.quiere && !enHola) {
        await pedir("contacts_create_contact", { email, emailBlacklisted: true, smtpBlacklistSender: [YO.email], updateEnabled: true });
        cerradas++;
      } else if (p.quiere && enHola?.reason?.code === "contactFlaggedAsSpam" && suyos.length === 1) {
        // Los ha vuelto a encender. Quitar un bloqueo quita los de todos los remitentes: con otro más, no se toca.
        await pedir("contacts_update_contact", { identifier: email, emailBlacklisted: false });
        await esperar(PAUSA);
        await pedir("transac_templates_delete_smtp_blocked_contacts_by_email", { email });
        abiertas++;
      } else continue;
      await esperar(PAUSA);
    }
    console.log(`Al día. Miradas: ${gente.length}. Cerradas ahora: ${cerradas}. Abiertas ahora: ${abiertas}.`);
  } else parar("Órdenes: estado · ver <fichero> · enviar <fichero> · entrega <fichero> · bajas <fichero>");
} catch (e) { parar(`No ha salido bien: ${e.message}`); }
