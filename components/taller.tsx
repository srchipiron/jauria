"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import localFont from "next/font/local";
import { CAFE, CSS_DEL_TALLER, PUERTA, SOFA, efectoDeVisita, monigoteSentado, escenaDelTaller, monigoteSuelto, pintarEnLienzo, platoDeHoy, recheSuelto } from "@/lib/taller-escena";

// Letra de píxeles (Pixelify Sans, licencia OFL), servida por la app: para los nombres y los bocadillos del taller.
const pixel = localFont({ src: "../app/fuentes/pixelify-sans-latin.woff2", weight: "400 700", display: "swap" });
import { cn } from "@/lib/utils";

// El taller de Jauría en la administración (migración 92): un taller de motos en corte con un lobo en su mesa por cada
// agente de Claude. Pantalla encendida si trabaja, «Zzz» si duerme, café humeando si espera. Pide los datos cada 15 s.

export type Agente = { id: string; estado: string; ahora: string | null; ultimo: string | null; enlace: string | null; actualizado: string };
export type DatosDelTaller = {
  agentes: Agente[];
  pizarra: { version: string | null; texto: string | null } | null;
  registro: { agente: string; texto: string; cuando: string; resultado?: "bien" | "mal" | null }[];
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
  const [fotograma, setFotograma] = useState(0);
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const id = setInterval(() => setFotograma((f) => f + 1), 110);
    return () => clearInterval(id);
  }, []);
  // Juanjo se levanta y va a la mesa de quien acaba de terminar algo: trofeo si salió bien, colleja si salió mal.
  const [visita, setVisita] = useState<{ destino: string; tipo: "bien" | "mal"; fase: "sale" | "ida" | "efecto" | "vuelta" } | null>(null);
  // Vida en el taller: de vez en cuando alguien se levanta, se va al sofá o a por un café y vuelve a su mesa.
  type Paseo = { id: string; destino: "sofa" | "cafe"; fase: "sale" | "ida" | "alli" | "vuelta" };
  const [paseo, setPaseo] = useState<Paseo | null>(null);
  const estadosRef = useRef<Record<string, string>>({});
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const otro = (ms: number) => {
      id = setTimeout(() => {
        const libres = AGENTES.filter((a) => a.id !== "jefe" && estadosRef.current[a.id] !== "trabajando").map((a) => a.id);
        const todos = AGENTES.filter((a) => a.id !== "jefe").map((a) => a.id);
        const lista = libres.length ? libres : todos;
        const quien = lista[Math.floor(Math.random() * lista.length)]!;
        const destino: "sofa" | "cafe" = libres.includes(quien) && Math.random() < 0.65 ? "sofa" : "cafe";
        if (!document.hidden) {
          setPaseo({ id: quien, destino, fase: "sale" });
          const quieto = destino === "sofa" ? 16_000 : 6_000;
          const pasos: [number, Paseo["fase"] | null][] = [[60, "ida"], [1700, "alli"], [1700 + quieto, "vuelta"], [3400 + quieto, null]];
          for (const [ms2, fase] of pasos) setTimeout(() => setPaseo((p) => (p && fase ? { ...p, fase } : null)), ms2);
        }
        otro(28_000 + Math.random() * 20_000);
      }, ms);
    };
    otro(8_000);
    return () => clearTimeout(id);
  }, []);

  // Reche entra de vez en cuando con el plato de pasta del día.
  // Primero llama a la puerta («toc, toc»), abre, entra, habla en la alfombra y se vuelve por donde vino.
  type FaseReche = "llama" | "entra" | "camina" | "habla" | "vuelve" | "cierra";
  const [reche, setReche] = useState<FaseReche | null>(null);
  const llamarReche = () => {
    setReche("llama");
    const pasos: [number, FaseReche | null][] = [[1500, "entra"], [1650, "camina"], [3500, "habla"], [8600, "vuelve"], [10500, "cierra"], [11000, null]];
    for (const [ms, fase] of pasos) setTimeout(() => setReche(fase), ms);
  };
  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const otra = (ms: number) => {
      id = setTimeout(() => {
        if (!document.hidden) llamarReche();
        otra(70_000 + Math.random() * 60_000);
      }, ms);
    };
    otra(25_000);
    return () => clearTimeout(id);
  }, []);

  const ultimoResultado = datos.registro.find((r) => r.resultado && r.agente !== "jefe");

  const visitar = (destino: string, tipo: "bien" | "mal") => {
    setVisita({ destino, tipo, fase: "sale" });
    const pasos: [number, "ida" | "efecto" | "vuelta" | null][] = [[60, "ida"], [1400, "efecto"], [3200, "vuelta"], [4500, null]];
    for (const [ms, fase] of pasos) setTimeout(() => setVisita((v) => (v && fase ? { ...v, fase } : null)), ms);
  };

  useEffect(() => {
    if (!ultimoResultado) return;
    const clave = `${ultimoResultado.cuando}|${ultimoResultado.agente}`;
    let visto: string | null = null;
    try {
      visto = localStorage.getItem("jauria:taller:visita");
      localStorage.setItem("jauria:taller:visita", clave);
    } catch {}
    const reciente = Date.now() - Date.parse(ultimoResultado.cuando) < 6 * 3600_000;
    if (visto !== clave && reciente) visitar(ultimoResultado.agente, ultimoResultado.resultado!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimoResultado?.cuando, ultimoResultado?.agente]);

  useEffect(() => {
    const id = setInterval(() => {
      setTurno((t) => t + 1);
      setAhora(Date.now());
    }, 3500);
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
  const { svg, cabezas, etiquetas, rotulos } = escenaDelTaller(
    AGENTES.map((a) => ({ id: a.id, corto: a.corto, c: a.c, estado: estados[a.id]! })),
    datos.pizarra,
    hora,
    charla[turno % charla.length]!.de,
    { minuto: Number(new Intl.DateTimeFormat("es-ES", { ...TZ, minute: "numeric" }).format(new Date(ahora))), fotograma, sinTextos: true, puertaAbierta: reche === "entra" || reche === "camina" || reche === "vuelve" || reche === "cierra", ausente: [...(visita ? ["jefe"] : []), ...(paseo ? [paseo.id] : [])], sacudido: visita?.fase === "efecto" && visita.tipo === "mal" ? visita.destino : null },
  );
  useEffect(() => {
    if (lienzo.current) pintarEnLienzo(lienzo.current, svg);
  }, [svg]);
  estadosRef.current = estados;
  const paseante = paseo ? AGENTES.find((a) => a.id === paseo.id) : null;
  const posPaseo: [number, number] | null =
    paseo && cabezas[paseo.id]
      ? paseo.fase === "ida" || paseo.fase === "alli"
        ? paseo.destino === "sofa"
          ? SOFA
          : CAFE
        : [cabezas[paseo.id]![0], cabezas[paseo.id]![1] + (78 / 580) * 100]
      : null;
  const jefe = AGENTES[0]!;
  const pie = (id: string, desvio = 0): [number, number] => [cabezas[id]![0] + desvio, cabezas[id]![1] + (78 / 580) * 100];
  const posJuanjo = visita && cabezas[visita.destino] && cabezas.jefe ? (visita.fase === "ida" || visita.fase === "efecto" ? pie(visita.destino, 4.5) : pie("jefe")) : null;
  // Los bocadillos suben como en un chat: el último abajo, los anteriores encima y más apagados.
  const burbujas = [0, 1, 2, 3]
    .filter((k) => k < 3 && turno - k >= 0)
    .map((k) => ({ k, n: turno - k, f: charla[(turno - k) % charla.length]! }))
    .filter(({ f }) => cabezas[f.de]);
  const ir = (id: string) => document.getElementById(`ficha-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <>
      <style>{CSS_DEL_TALLER}</style>
      <div className="overflow-x-auto rounded-md border border-tono/10">
        <div className="taller-escena relative aspect-[900/580] w-full min-w-[720px] overflow-hidden" role="img" aria-label="El taller, con una mesa por agente">
          <canvas ref={lienzo} className="absolute top-0 left-0" style={{ imageRendering: "pixelated" }} />
          {rotulos.map((r) => (
            <span
              key={`${r.pared}-${r.y}`}
              className={cn("t-rotulo", r.pared)}
              style={{ left: `${r.x}%`, top: `${r.y}%`, fontSize: `${r.tam / 9}cqw`, fontWeight: r.peso, color: r.color }}
            >
              {r.texto}
            </span>
          ))}
          {AGENTES.map((a) =>
            etiquetas[a.id] ? (
              <span
                key={`n-${a.id}`}
                className={cn(pixel.className, "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-[#1b1410] bg-[#15120e]/90 px-2 text-[13px] leading-5 font-bold")}
                style={{ left: `${etiquetas[a.id]![0]}%`, top: `${etiquetas[a.id]![1]}%`, color: a.c }}
              >
                {a.corto}
              </span>
            ) : null,
          )}
          <div className="t-chat" aria-live="polite">
            {burbujas.map(({ k, n, f }) => {
              const a = AGENTES.find((x) => x.id === f.de)!;
              return (
                <p
                  key={n}
                  className={cn(pixel.className, "t-burbuja m-0", k === 0 && "nueva")}
                  style={{ left: `${Math.min(80, Math.max(20, cabezas[f.de]![0]))}%`, bottom: `${6 + k * 30}px`, opacity: 1 - k * 0.22 }}
                >
                  <i style={{ background: a.c }} />
                  <span>
                    <b>{a.corto}:</b> {f.texto}
                  </span>
                </p>
              );
            })}
          </div>
          {paseo && paseante && posPaseo ? (
            <div
              className={cn("t-paseo", paseo.fase !== "alli" && "andando")}
              style={{ left: `${posPaseo[0]}%`, top: `${posPaseo[1]}%` }}
              dangerouslySetInnerHTML={{
                __html:
                  paseo.fase === "alli" && paseo.destino === "sofa"
                    ? monigoteSentado(paseante.c, estados[paseante.id]!, paseante.id, fotograma)
                    : monigoteSuelto(paseante.c, paseo.fase === "alli" ? "esperando" : "trabajando", paseante.id),
              }}
            />
          ) : null}
          {visita && posJuanjo ? (
            <div className={cn("t-visita", visita.fase !== "efecto" && "andando")} style={{ left: `${posJuanjo[0]}%`, top: `${posJuanjo[1]}%` }} dangerouslySetInnerHTML={{ __html: monigoteSuelto(jefe.c, "trabajando") }} />
          ) : null}
          {visita?.fase === "efecto" && cabezas[visita.destino] ? (
            <div className="t-efecto" style={{ left: `${cabezas[visita.destino]![0]}%`, top: `${cabezas[visita.destino]![1] - 4}%` }} dangerouslySetInnerHTML={{ __html: efectoDeVisita(visita.tipo) }} />
          ) : null}
          {reche === "llama" ? (
            <span className="t-toc" style={{ left: `${PUERTA[0]}%`, top: `${PUERTA[1] - 15}%` }} aria-hidden="true">
              toc, toc
            </span>
          ) : null}
          {reche && reche !== "llama" && reche !== "cierra" ? (
            <>
              <div
                className={cn("t-reche", reche !== "habla" && "andando")}
                style={reche === "camina" || reche === "habla" ? { left: "50%", top: "71%" } : { left: `${PUERTA[0]}%`, top: `${PUERTA[1]}%` }}
                dangerouslySetInnerHTML={{ __html: recheSuelto(platoDeHoy(), reche === "habla") }}
              />
              {reche === "habla" ? (
                <>
                  <p className={cn(pixel.className, "t-reche-dice m-0")} style={{ left: "50%", top: "50%" }}>
                    <b>Reche:</b> Yo antes era dronero, pero ahora sirvo pasta… Hoy, {platoDeHoy()}. ¿Queréis?
                  </p>
                  <span className="t-grr" style={{ left: "55%", top: "56%" }} aria-hidden="true">grrr… grrrr</span>
                  <span className="t-grr dos" style={{ left: "43%", top: "58%" }} aria-hidden="true">grrrr</span>
                </>
              ) : null}
            </>
          ) : null}
          {AGENTES.map((a) =>
            cabezas[a.id] ? (
              <button
                key={a.id}
                type="button"
                onClick={() => ir(a.id)}
                className="absolute h-[22%] w-[9%] -translate-x-1/2 cursor-pointer rounded-md outline-none"
                style={{ left: `${cabezas[a.id]![0]}%`, top: `${cabezas[a.id]![1]}%` }}
                aria-label={`${a.apodo}, ${a.nombre}: ${ESTADOS[estados[a.id]!]}`}
              />
            ) : null,
          )}
        </div>
      </div>

      {ultimoResultado ? (
        <p className="-mt-3 text-sm text-muted-foreground">
          Lo último de la oficina: {AGENTES.find((a) => a.id === ultimoResultado.agente)?.corto ?? ultimoResultado.agente},{" "}
          {ultimoResultado.resultado === "bien" ? "bien hecho" : "algo salió mal"}.{" "}
          <button type="button" className="underline" onClick={() => visitar(ultimoResultado.agente, ultimoResultado.resultado!)}>
            Ver otra vez qué hace Juanjo
          </button>{" "}
          ·{" "}
          <button type="button" className="underline" onClick={llamarReche} disabled={reche !== null}>
            ¿Hambre? Que venga Reche
          </button>
        </p>
      ) : null}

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
