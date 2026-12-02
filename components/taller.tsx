"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

// El taller de Jauría en la administración (migración 92): un taller de motos en corte con un lobo en su mesa por cada
// agente de Claude. Pantalla encendida si trabaja, «Zzz» si duerme, café humeando si espera. Pide los datos cada 15 s.

export type Agente = { id: string; estado: string; ahora: string | null; ultimo: string | null; enlace: string | null; actualizado: string };
export type DatosDelTaller = {
  agentes: Agente[];
  pizarra: { version: string | null; texto: string | null } | null;
  registro: { agente: string; texto: string; cuando: string }[];
};

const AGENTES = [
  { id: "jefe", apodo: "Juanjo Juntalotodo", corto: "Juanjo", nombre: "El jefe de taller", que: "Habla contigo, junta lo de los demás y lo publica en pruebas.", c: "#ff7a1a" },
  { id: "supervisor", apodo: "Vicenta Vigila", corto: "Vicenta", nombre: "La supervisora", que: "Cada mañana a las 8:43 repasa lo que ha hecho toda la oficina, corrige lo que falla y mejora la forma de trabajar.", c: "#ff5c7a" },
  { id: "nocturno", apodo: "Nico Desvelao", corto: "Nico", nombre: "El auditor de noche", que: "De lunes a sábado a las 3:17: prueba un trozo de la app, arregla hasta tres fallos y hace una mejora.", c: "#5aa9ff" },
  { id: "dia", apodo: "Toñi Arreglatodo", corto: "Toñi", nombre: "El turno de día", que: "Cada 3 horas de 10:13 a 22:13: caza errores, hace una mejora pequeña o repasa lo del día, si te quedan créditos.", c: "#3fd0d4" },
  { id: "domingo", apodo: "Dominga Repasa", corto: "Dominga", nombre: "El auditor del domingo", que: "Los domingos a las 3:17: una semana de club entera y el resumen para ti.", c: "#b48cff" },
  { id: "metricas", apodo: "Esther Estadísticas", corto: "Esther", nombre: "La analista de métricas", que: "Cada mañana a las 7:35 desde tu ordenador: mira cómo se usa la app y propone un arreglo.", c: "#6fd49a" },
  { id: "ayudantes", apodo: "La cuadrilla", corto: "La cuadrilla", nombre: "Los especialistas: Rufino, Socorro, Pepe, Chelo y Celso", que: "Cada uno lleva un apartado de Jauría. Juanjo los llama cuando le pides algo de lo suyo.", c: "#e8c25a" },
];
const ESPECIALISTAS = [
  { apodo: "Rufino Rutas", area: "Salidas, rutas, mapas y hablar en ruta", ejemplos: "«que se pueda repetir una ruta», «el mapa no centra»" },
  { apodo: "Socorro Socios", area: "El club: socios, invitaciones, web del club, noticias, cuotas y documentos", ejemplos: "«que la junta pueda…», «la web del club no enseña…»" },
  { apodo: "Pepe Puntos", area: "La Manada: puntos, rangos, retos, logros y liga", ejemplos: "«un logro nuevo», «estos puntos no cuadran»" },
  { apodo: "Chelo Colorines", area: "Diseño: cómo se ven las pantallas, el móvil, los correos y novedades", ejemplos: "«esto queda feo», «más grande en el móvil»" },
  { apodo: "Celso Cerrojo", area: "Seguridad, privacidad, cuentas y la administración", ejemplos: "«¿esto lo puede ver cualquiera?», «revisa quién entra»" },
];
const ESTADOS: Record<string, string> = { trabajando: "Trabajando", esperando: "Esperando", durmiendo: "Durmiendo" };
const TZ = { timeZone: "Europe/Madrid" } as const;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

function haceCuanto(iso: string, ahora: number) {
  const t = Date.parse(iso);
  if (!t) return "";
  const m = Math.round((ahora - t) / 60000);
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

// Un monigote con casco de moto del color de su mesa, sentado de lado frente a su pantalla.
function monigote(c: string, dormido: boolean, hablando: boolean) {
  const ojos = dormido
    ? `<path d="M-8 -4h5M3 -4h5" stroke="#2a221b" stroke-width="2"/>`
    : `<circle cx="-6" cy="-4" r="2.2" fill="#2a221b"/><circle cx="6" cy="-4" r="2.2" fill="#2a221b"/>`;
  const boca = hablando ? `<ellipse cx="0" cy="5" rx="4" ry="3.2" fill="#5a2a1e"/>` : `<path d="M-4 4 Q0 7 4 4" stroke="#5a2a1e" stroke-width="2" fill="none"/>`;
  return `<rect x="20" y="0" width="8" height="66" rx="3" fill="#3a3129"/>
  <path d="M-16 50 Q-18 14 0 10 Q18 14 16 50 Z" fill="${c}"/>
  <path class="t-manos" d="M-8 22 Q-30 32 -50 38" stroke="${c}" stroke-width="9" stroke-linecap="round" fill="none"/>
  <circle class="t-manos" cx="-52" cy="38" r="5" fill="#e9bf96"/>
  <circle cx="0" cy="-8" r="15" fill="#e9bf96"/>
  <path d="M-17 -5 Q-17 -31 0 -31 Q17 -31 17 -5 Z" fill="${c}"/>
  <path d="M-15 -13 Q0 -17 15 -13" stroke="#15120e" stroke-width="4" opacity=".55" fill="none"/>
  ${ojos}${boca}`;
}

function escena(estados: Record<string, string>, pizarra: DatosDelTaller["pizarra"], hora: number, quienHabla: string | null) {
  const noche = hora < 7 || hora >= 21;
  const cielo = noche ? ["#0b1430", "#1d2a4f"] : hora < 9 || hora >= 19 ? ["#f2a35e", "#5b6fa8"] : ["#8ec6ff", "#d7ecff"];
  const paso = 1200 / AGENTES.length;
  const escala = Math.min(1, paso / 205);
  const mesas = AGENTES.map((a, i) => {
    const x = paso * i + paso / 2;
    const est = estados[a.id] ?? "durmiendo";
    const on = est === "trabajando";
    const dormido = est === "durmiendo";
    const hablando = quienHabla === a.id;
    return `<g class="taller-${est}" transform="translate(${x} 520) scale(${escala}) translate(0 -520)">
            <g transform="translate(42 ${dormido ? 376 : 368}) rotate(${dormido ? 14 : 0})">${monigote(a.c, dormido, hablando)}</g>
      <rect x="-82" y="342" width="84" height="58" rx="4" fill="#0f0d0b" stroke="#4a4038" stroke-width="3"/>
      <rect x="-77" y="347" width="74" height="47" rx="2" fill="${on ? a.c : "#1b1713"}" class="${on ? "t-brillo" : ""}" opacity="${on ? 0.85 : 1}"/>
      ${on ? [0, 1, 2].map((k) => `<rect x="-71" y="${354 + k * 12}" width="${30 + ((k * 29 + i * 13) % 34)}" height="5" fill="#15120e" opacity=".55"/>`).join("") : ""}
      <rect x="-46" y="400" width="12" height="16" fill="#4a4038"/>
      <rect x="-104" y="416" width="200" height="14" rx="2" fill="#6b4f36"/><rect x="-104" y="428" width="200" height="6" fill="#4a3624"/>
      <rect x="-94" y="434" width="10" height="90" fill="#4a3624"/><rect x="76" y="434" width="10" height="90" fill="#4a3624"/>
      <rect x="-30" y="410" width="30" height="6" rx="2" fill="#2a221b"/>
      <g transform="translate(-100 402)"><rect width="14" height="14" rx="2" fill="#f1ebe2"/><path d="M14 4 q6 0 6 5 q0 4 -6 4" stroke="#f1ebe2" stroke-width="2" fill="none"/>
        <g class="t-vapor" opacity="${est === "esperando" ? 0.7 : 0}"><path d="M4 -4 q-3 -6 1 -12 M9 -4 q-3 -6 1 -12" stroke="#f1ebe2" stroke-width="2" fill="none"/></g></g>
      ${dormido ? `<text class="t-z" x="62" y="330" font-size="26" font-weight="800" fill="#cfc6b8">Z</text><text class="t-z t-z2" x="72" y="310" font-size="20" font-weight="800" fill="#cfc6b8">z</text>` : ""}
      <text x="0" y="551" text-anchor="middle" font-size="24" font-weight="800" fill="${a.c}">${esc(a.corto)}</text>
    </g>`;
  }).join("");
  const estrellas = noche
    ? Array.from({ length: 14 }, (_, k) => `<circle cx="${640 + ((k * 37) % 220)}" cy="${50 + ((k * 53) % 110)}" r="${k % 3 ? 1.2 : 2}" fill="#fff" opacity=".8"/>`).join("")
    : "";
  return `<svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0;width:100%;height:100%">
    <defs><linearGradient id="t-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cielo[0]}"/><stop offset="1" stop-color="${cielo[1]}"/></linearGradient>
    <pattern id="t-ladrillo" width="60" height="28" patternUnits="userSpaceOnUse"><rect width="60" height="28" fill="#2a221b"/><path d="M0 27.5H60M30 0V14M0 14H60M0 14V28M60 14V28" stroke="#211b15" stroke-width="2"/></pattern></defs>
    <rect width="1200" height="560" fill="url(#t-ladrillo)"/>
    <rect x="620" y="36" width="300" height="160" fill="url(#t-cielo)"/>${estrellas}
    ${noche ? `<circle cx="870" cy="80" r="18" fill="#f1ebe2"/>` : `<circle cx="860" cy="84" r="24" fill="#ffe7a3"/>`}
    <path d="M620 36H920V196H620Z M770 36V196 M620 116H920" stroke="#4a4038" stroke-width="8" fill="none"/>
    <rect x="60" y="34" width="420" height="190" rx="4" fill="#1d2a22" stroke="#6b4f36" stroke-width="10"/>
    <text x="84" y="82" font-size="30" font-weight="800" fill="#f1ebe2" style="font-family:var(--font-titular,inherit)">EN PRUEBAS: V${esc(pizarra?.version || "—")}</text>
    <foreignObject x="84" y="96" width="376" height="120"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#d9e6dc;font-size:20px;line-height:1.25">${esc(pizarra?.texto || "Nada en la pizarra todavía")}</div></foreignObject>
    <g transform="translate(1000 214)">
      <circle cx="20" cy="40" r="34" fill="#1b1713" stroke="#3a3129" stroke-width="8"/><circle cx="140" cy="40" r="34" fill="#1b1713" stroke="#3a3129" stroke-width="8"/>
      <circle cx="20" cy="40" r="8" fill="#7d8794"/><circle cx="140" cy="40" r="8" fill="#7d8794"/>
      <path d="M20 40 L70 0 L118 0 L140 40 M70 0 L90 40 L118 0" stroke="#ff7a1a" stroke-width="8" fill="none" stroke-linejoin="round"/>
      <path d="M62 -6 h44 l-6 -14 h-30z" fill="#ff7a1a"/><path d="M118 0 l14 -26" stroke="#7d8794" stroke-width="6"/></g>
    <rect y="300" width="1200" height="2" fill="#3a3129"/><rect y="524" width="1200" height="36" fill="#100d0a"/>
    ${mesas}</svg>`;
}

const CSS = `
@keyframes t-teclea{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes t-zz{0%{opacity:0;transform:translate(0,0)}30%{opacity:1}100%{opacity:0;transform:translate(14px,-30px)}}
@keyframes t-humo{0%{opacity:0;transform:translateY(0)}40%{opacity:.7}100%{opacity:0;transform:translateY(-16px)}}
@keyframes t-parpadeo{0%,100%{opacity:.9}50%{opacity:.6}}
.taller-trabajando .t-manos{animation:t-teclea .35s infinite}
.taller-trabajando .t-brillo{animation:t-parpadeo 2.4s infinite}
.taller-durmiendo .t-z{animation:t-zz 2.6s infinite}
.taller-durmiendo .t-z2{animation-delay:1.3s}
.taller-esperando .t-vapor{animation:t-humo 2s infinite}
@media(prefers-reduced-motion:reduce){.taller-escena *{animation:none!important}}`;

type Frase = { de: string; texto: string };

// La charla del taller: Vicenta (la supervisora) pregunta a cada uno y cada uno contesta con lo que tiene entre manos;
// luego se comenta lo último del parte. Sale de lo que apuntan los agentes, nada inventado.
function charlaDe(porId: Record<string, Agente | undefined>, registro: DatosDelTaller["registro"]): Frase[] {
  const frases: Frase[] = [];
  for (const a of AGENTES) {
    const d = porId[a.id];
    const dice = d?.ahora || d?.ultimo;
    if (!d || !dice) continue;
    if (a.id !== "supervisor") frases.push({ de: "supervisor", texto: `${a.corto}, ¿cómo lo llevas?` });
    frases.push({ de: a.id, texto: d.estado === "durmiendo" ? `Zzz… ${dice}` : dice });
  }
  for (const r of registro.slice(0, 3)) frases.push({ de: r.agente, texto: r.texto });
  return frases.length ? frases : [{ de: "jefe", texto: "Aquí estamos, esperando faena." }];
}

export function Taller({ inicial }: { inicial: DatosDelTaller }) {
  const [datos, setDatos] = useState(inicial);
  const [ahora, setAhora] = useState(() => Date.now());
  const [turno, setTurno] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTurno((t) => t + 1), 4500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let vivo = true;
    const pedir = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/admin/taller/datos", { cache: "no-store" });
        if (r.ok && vivo) setDatos(await r.json());
      } catch {}
      if (vivo) setAhora(Date.now());
    };
    const id = setInterval(pedir, 15000);
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", pedir);
    };
  }, []);

  const porId = Object.fromEntries(datos.agentes.map((a) => [a.id, a]));
  const estados = Object.fromEntries(AGENTES.map((a) => [a.id, ESTADOS[porId[a.id]?.estado ?? ""] ? porId[a.id]!.estado : "durmiendo"]));
  const hora = Number(new Intl.DateTimeFormat("es-ES", { ...TZ, hour: "numeric", hourCycle: "h23" }).format(new Date(ahora)));
  const charla = useMemo(() => charlaDe(porId, datos.registro), [datos]); // eslint-disable-line react-hooks/exhaustive-deps
  const frase = charla[turno % charla.length]!;
  const quien = AGENTES.findIndex((a) => a.id === frase.de);
  const paso = 1200 / AGENTES.length;
  const escala = Math.min(1, paso / 205);
  const izquierda = Math.min(84, Math.max(16, ((paso * Math.max(0, quien) + paso / 2 + 42 * escala) / 1200) * 100));
  const abajo = ((560 - (520 - (520 - 330) * escala)) / 560) * 100;
  const ir = (id: string) => document.getElementById(`ficha-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <>
      <style>{CSS}</style>
      <div className="overflow-x-auto rounded-md border border-tono/10">
      <div className="taller-escena relative aspect-[1200/560] w-full min-w-[760px] overflow-hidden" role="img" aria-label="El taller, con una mesa por agente">
        <div dangerouslySetInnerHTML={{ __html: escena(estados, datos.pizarra, hora, quien >= 0 ? frase.de : null) }} />
        {quien >= 0 ? (
          <p
            key={turno}
            aria-live="polite"
            className="pointer-events-none absolute z-10 w-max max-w-[30%] -translate-x-1/2 rounded-xl bg-[#f4ecdc] px-3 py-1.5 text-xs leading-snug text-[#2a2119] shadow-lg aparece sm:text-sm"
            style={{ left: `${izquierda}%`, bottom: `${abajo}%` }}
          >
            <b style={{ color: AGENTES[quien]!.c === "#e8c25a" ? "#8a6a10" : AGENTES[quien]!.c }}>{AGENTES[quien]!.corto}: </b>
            {frase.texto.length > 90 ? `${frase.texto.slice(0, 88)}…` : frase.texto}
            <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 bg-[#f4ecdc]" />
          </p>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 grid" style={{ top: "53%", gridTemplateColumns: `repeat(${AGENTES.length}, minmax(0, 1fr))` }}>
          {AGENTES.map((a) => (
            <button key={a.id} type="button" onClick={() => ir(a.id)} className="h-full rounded-md focus-visible:outline-2 focus-visible:outline-primary" aria-label={`${a.apodo}, ${a.nombre}: ${ESTADOS[estados[a.id]!]}`} />
          ))}
        </div>
      </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {AGENTES.map((a) => {
          const d = porId[a.id];
          const est = estados[a.id]!;
          return (
            <article key={a.id} id={`ficha-${a.id}`} className="scroll-mt-4 rounded-md border border-tono/10 bg-card p-4" style={{ borderLeft: `4px solid ${a.c}` }}>
              <h2 className="text-xl font-extrabold" style={{ color: a.c }}>{a.apodo}</h2>
              <p className="text-sm font-semibold">{a.nombre}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{a.que}</p>
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold">
                <span className={cn("size-2.5 rounded-full", est === "trabajando" ? "bg-exito" : est === "esperando" ? "bg-amber-300" : "bg-muted-foreground/60")} />
                {ESTADOS[est]}
              </p>
              <dl className="mt-3 grid gap-2">
                <div>
                  <dt className="text-sm text-muted-foreground">Ahora</dt>
                  <dd>{d?.ahora || "Nada en marcha."}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Lo último que terminó</dt>
                  <dd>{d?.ultimo || "Sin noticias todavía."}</dd>
                  {d?.enlace?.startsWith("https://") ? (
                    <dd>
                      <a href={d.enlace} className="text-primary underline" target="_blank" rel="noreferrer">Ver su informe</a>
                    </dd>
                  ) : null}
                </div>
              </dl>
              {d?.actualizado ? <p className="mt-3 text-sm text-muted-foreground">Apuntado {haceCuanto(d.actualizado, ahora)}</p> : null}
            </article>
          );
        })}
      </section>

      <section>
        <h2 className="titular mb-1 text-2xl">¿Qué le pido a quién?</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Todo se lo pides a Juanjo, el jefe de taller,, en tu conversación de siempre con Claude. Él lo hace o se lo pasa al especialista de ese apartado, y lo verás trabajar aquí.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ESPECIALISTAS.map((e) => (
            <article key={e.apodo} className="rounded-md border border-tono/10 bg-card p-4" style={{ borderLeft: "4px solid #e8c25a" }}>
              <h3 className="text-lg font-extrabold text-[#e8c25a]">{e.apodo}</h3>
              <p className="text-sm font-semibold">{e.area}</p>
              <p className="mt-1 text-sm text-muted-foreground">Por ejemplo: {e.ejemplos}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="titular mb-3 text-2xl">El parte del día</h2>
        {datos.registro.length ? (
          <ul className="border-t border-tono/10">
            {datos.registro.map((r, i) => {
              const a = AGENTES.find((x) => x.id === r.agente);
              return (
                <li key={`${r.cuando}-${i}`} className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 border-b border-tono/10 py-2.5 sm:grid-cols-[max-content_max-content_1fr]">
                  <time className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {new Intl.DateTimeFormat("es-ES", { ...TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(r.cuando))}
                  </time>
                  <b className="whitespace-nowrap" style={{ color: a?.c }}>{a?.apodo ?? r.agente}</b>
                  <span className="col-span-full sm:col-span-1">{r.texto}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-muted-foreground">Todavía nadie ha apuntado nada.</p>
        )}
      </section>
    </>
  );
}
