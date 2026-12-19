"use client";

import { useEffect, useState } from "react";
import { A_DEMANDA, proximoTurno } from "@/lib/taller-turnos";
import { cn } from "@/lib/utils";

// El taller de Jauría en la administración (migración 92): una fila por agente de Claude con cómo está, en qué anda o lo
// último que hizo y cuándo vuelve; debajo, el parte por días. Sin dibujos (pedido por el dueño: «simplificado y
// minimalista»). Pide los datos cada 15 s.

export type Agente = {
  id: string;
  estado: string;
  ahora: string | null;
  ultimo: string | null;
  enlace: string | null;
  actualizado: string;
  apodo?: string | null;
  nombre?: string | null;
  color?: string | null;
  que?: string | null;
};
export type DatosDelTaller = {
  agentes: Agente[];
  pizarra: { version: string | null; texto: string | null } | null;
  registro: { agente: string; texto: string; cuando: string; resultado?: "bien" | "mal" | null }[];
  despedidos?: { id: string; apodo: string | null; baja_en: string; baja_motivo: string | null }[];
};

// Los de partida (con su papel y lo que hacen). La plantilla de verdad sale de la base de datos: la de contrataciones
// despide y contrata, y el taller enseña solo a quien está en plantilla, por orden de llegada.
const AGENTES_DE_PARTIDA = [
  { id: "jefe", apodo: "Juanjo Juntalotodo", corto: "Juanjo", nombre: "El jefe de taller", que: "Habla contigo, junta lo de los demás y lo publica en pruebas.", c: "#ff7a1a" },
  { id: "supervisor", apodo: "Vicenta Vigila", corto: "Vicenta", nombre: "La supervisora", que: "Cada mañana a las 8:43 repasa lo que ha hecho toda la oficina, corrige lo que falla y mejora la forma de trabajar.", c: "#ff5c7a" },
  { id: "nocturno", apodo: "Nico Desvelao", corto: "Nico", nombre: "El auditor de noche", que: "De lunes a sábado a las 3:17: prueba un trozo de la app, arregla hasta tres fallos y hace una mejora.", c: "#5aa9ff" },
  { id: "dia", apodo: "Toñi Arreglatodo", corto: "Toñi", nombre: "El turno de día", que: "A las 10:13, 13:13, 16:13 y 19:13: caza un error o hace una mejora pequeña (o el primer trozo de una grande), si te quedan créditos.", c: "#3fd0d4" },
  { id: "domingo", apodo: "Dominga Repasa", corto: "Dominga", nombre: "El auditor del domingo", que: "Los domingos a las 3:17: una semana de club entera y el resumen para ti.", c: "#b48cff" },
  { id: "mejora", apodo: "Remedios Mejora", corto: "Remedios", nombre: "La que mejora a los agentes", que: "Miércoles y sábados a las 11:23: mira cómo ha trabajado todo el taller, busca lo que se repite y cambia la forma de trabajar de todos para que no vuelva a pasar.", c: "#a3d95b" },
  { id: "ayudantes", apodo: "La cuadrilla", corto: "La cuadrilla", nombre: "Los ayudantes de Juanjo", que: "Juanjo los llama cuando le pides algo grande y lo hacen en paralelo.", c: "#e8c25a" },
  { id: "personal", apodo: "Consuelo Contrata", corto: "Consuelo", nombre: "La de contrataciones", que: "Cada lunes mira quién trabaja y quién no: despide a quien no hace nada y propone y contrata a quien haga falta.", c: "#e86ad8" },
  { id: "rompedor", apodo: "Toni Trampas", corto: "Toni", nombre: "El que intenta romperlo todo", que: "Cada noche a la 1:47 entra con cada papel en el club y el grupo de prueba, intenta romper la app con trampas y abusos y le pasa el informe a Juanjo.", c: "#9b5de5" },
  { id: "publicador", apodo: "Puri Publica", corto: "Puri", nombre: "La de publicar", que: "Cada dos horas de día junta, de una en una y por orden, lo que los demás dejan listo, y lo publica en pruebas. Es la única que publica: así no hay choques.", c: "#e63946" },
];

const ESTADOS: Record<string, string> = { trabajando: "Trabajando", esperando: "Esperando", durmiendo: "Descansando", parado: "Parado", callado: "Sin noticias" };
/** Quien dice «trabajando» pero lleva 3 horas sin apuntar nada, seguramente se quedó así al cortarse su turno. */
const CALLADO_MS = 3 * 3_600_000;
const ORDEN_ESTADO: Record<string, number> = { trabajando: 0, esperando: 1, callado: 2, parado: 3, durmiendo: 4 };
function estadoDe(d: Agente | null, ahora: number) {
  const e = d && ESTADOS[d.estado] ? d.estado : "durmiendo";
  if (e === "trabajando" && d?.actualizado && ahora - new Date(d.actualizado).getTime() > CALLADO_MS) return "callado";
  return e;
}
const TZ = "Europe/Madrid";
const sinTarea = (s?: string | null) => !s || /^(nada en marcha|sin noticias)/i.test(s.trim());

function haceTanto(iso: string, ahora: number) {
  const min = Math.round((ahora - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(min)) return "";
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

function plantilla(filas: Agente[]) {
  const lista = filas.length ? filas : AGENTES_DE_PARTIDA.map((a) => ({ id: a.id }) as Agente);
  return lista.map((f) => {
    const base = AGENTES_DE_PARTIDA.find((a) => a.id === f.id);
    const apodo = f.apodo || base?.apodo || f.id;
    return {
      id: f.id,
      apodo,
      corto: base?.corto ?? apodo.split(" ")[0]!,
      papel: base?.nombre ?? f.nombre ?? "",
      que: base?.que ?? f.que ?? "",
      c: f.color || base?.c || "#c8b8a6",
      dato: filas.length ? f : null,
    };
  });
}

export function Taller({ inicial }: { inicial: DatosDelTaller }) {
  const [datos, setDatos] = useState(inicial);
  const [ahora, setAhora] = useState(() => Date.now());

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

  // Primero quien trabaja, luego quien espera; dentro de cada estado, el orden de llegada.
  const gente = plantilla(datos.agentes)
    .map((g, i) => ({ ...g, estado: estadoDe(g.dato, ahora), i }))
    .sort((a, b) => (ORDEN_ESTADO[a.estado] ?? 9) - (ORDEN_ESTADO[b.estado] ?? 9) || a.i - b.i);
  const trabajan = gente.filter((g) => g.estado === "trabajando");
  const siguiente = gente
    .filter((g) => g.estado !== "trabajando")
    .map((g) => ({ g, t: proximoTurno(g.id, new Date(ahora)) }))
    .filter((x) => x.t)
    .sort((a, b) => a.t!.faltan - b.t!.faltan)[0];

  return (
    <div className="flex flex-col gap-8">
      {/* Lo de un vistazo: quién trabaja y quién entra después. */}
      <p className="text-lg">
        {trabajan.length ? (
          <>
            <b>{trabajan.length === 1 ? "1 trabajando" : `${trabajan.length} trabajando`}:</b> {trabajan.map((g) => g.corto).join(", ")}.
          </>
        ) : (
          <b>Ahora no trabaja nadie.</b>
        )}
        {siguiente ? <span className="text-muted-foreground"> Entra {siguiente.g.corto} {siguiente.t!.largo}.</span> : null}
      </p>

      <p className="text-sm text-muted-foreground">
        {datos.pizarra?.version ? `En pruebas: v${datos.pizarra.version}` : "Sin versión apuntada"}
        {datos.pizarra?.texto ? ` · ${datos.pizarra.texto}` : ""}
      </p>

      {/* Una fila por agente: quién, cómo está, en qué anda o lo último que hizo, y cuándo vuelve. */}
      <ul aria-label="Quién es quién" className="divide-y divide-tono/10 border-y border-tono/10">
        {gente.map((g) => {
          const d = g.dato;
          const estado = g.estado;
          const t = proximoTurno(g.id, new Date(ahora));
          const turno = A_DEMANDA[g.id] ?? (t ? `Entra ${t.largo}` : null);
          const enlace = d?.enlace?.startsWith("https://") ? d.enlace : null;
          const trabaja = estado === "trabajando";
          return (
            <li key={g.id} id={`mesa-${g.id}`} className="grid gap-1 py-3 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-6">
              <div className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-2 size-2.5 shrink-0 rounded-full" style={{ background: g.c }} />
                <div className="min-w-0">
                  <p className="font-bold">{g.apodo}</p>
                  <p className="text-sm text-muted-foreground">{g.papel}</p>
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5 pl-5 text-sm lg:pl-0">
                <p className={cn("font-semibold", trabaja ? "text-exito" : "text-muted-foreground")}>
                  {ESTADOS[estado]}
                  {d?.actualizado ? <span className="font-normal"> · {haceTanto(d.actualizado, ahora)}</span> : null}
                  {!trabaja && turno ? <span className="font-normal"> · {turno}</span> : null}
                </p>
                {trabaja && !sinTarea(d?.ahora) ? <p>{d!.ahora}</p> : null}
                {!sinTarea(d?.ultimo) ? (
                  <p className="text-muted-foreground">
                    Lo último: {d!.ultimo}
                    {enlace ? (
                      <>
                        {" · "}
                        <a href={enlace} target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-2">ver</a>
                      </>
                    ) : null}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="parte">
        <h2 id="parte" className="mb-3 text-lg font-bold">El parte</h2>
        <Parte registro={datos.registro} gente={gente} />
      </section>

      {datos.despedidos?.length ? (
        <p className="text-sm text-muted-foreground">
          Ya no están: {datos.despedidos.map((d) => `${d.apodo ?? d.id}${d.baja_motivo ? ` (${d.baja_motivo})` : ""}`).join(" · ")}.
        </p>
      ) : null}
    </div>
  );
}

function Parte({ registro, gente }: { registro: DatosDelTaller["registro"]; gente: ReturnType<typeof plantilla> }) {
  if (!registro.length) return <p className="text-muted-foreground">Todavía nadie ha apuntado nada.</p>;
  const dia = (d: Date) => new Intl.DateTimeFormat("es-ES", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const ahora = new Date();
  const hoy = dia(ahora);
  const ayer = dia(new Date(ahora.getTime() - 864e5));
  const grupos: { titulo: string; filas: (DatosDelTaller["registro"][number] & { f: Date })[] }[] = [];
  for (const r of registro) {
    const f = new Date(r.cuando);
    if (Number.isNaN(f.getTime())) continue;
    const k = dia(f);
    const titulo = k === hoy ? "Hoy" : k === ayer ? "Ayer" : new Intl.DateTimeFormat("es-ES", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(f);
    if (grupos.at(-1)?.titulo !== titulo) grupos.push({ titulo, filas: [] });
    grupos.at(-1)!.filas.push({ ...r, f });
  }
  return (
    <div className="flex flex-col gap-5">
      {grupos.map((g) => (
        <div key={g.titulo}>
          <h3 className="rotulo mb-1 first-letter:uppercase">{g.titulo}</h3>
          <ul className="divide-y divide-tono/10 border-y border-tono/10">
            {g.filas.map((r, i) => {
              const a = gente.find((x) => x.id === r.agente);
              return (
                <li key={i} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2 py-2.5 text-sm">
                  <time className="text-muted-foreground tabular-nums">
                    {new Intl.DateTimeFormat("es-ES", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(r.f)}
                  </time>
                  <span>
                    <b>{a?.corto ?? r.agente}</b> {r.texto}
                    {r.resultado === "bien" ? <span className="ml-1.5 font-semibold text-exito">· bien</span> : null}
                    {r.resultado === "mal" ? <span className="ml-1.5 font-semibold text-destructive">· falló</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
