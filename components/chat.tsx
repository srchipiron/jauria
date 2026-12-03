"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, Flag, LoaderCircle, Reply, SendHorizontal, Trash2, X } from "lucide-react";
import { borrarMensaje, denunciar, enviarMensaje } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { nombreVisible, type TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";
import { Vacio } from "@/components/tarjetas";
import { ConEnlaces } from "@/components/texto";

export type Mensaje = {
  id: string;
  texto: string;
  creado_en: string;
  autor_id: string;
  perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null;
  /** Mensaje de voz de la ruta (solo en el chat de una salida). */
  audio_ruta?: string | null;
  audio_ms?: number | null;
  /** A qué mensaje responde, y ese mensaje (si sigue existiendo). */
  responde_a?: string | null;
  cita?: { id: string; texto: string; autor_id: string; audio_ruta: string | null; perfiles: { nombre: string; mote: string | null } | null } | null;
  /** Escrito en este móvil y todavía no confirmado por el servidor. */
  enviando?: boolean;
};

type Props = {
  slug: string;
  canal: "general" | "junta" | "salida" | "noticia";
  /** En el canal `salida`: de qué salida es. */
  salidaId?: string;
  /** En el canal `noticia`: de qué noticia son los comentarios. */
  noticiaId?: string;
  /** Qué decir cuando todavía no hay nada. */
  vacio?: string;
  /** Texto de la caja de escribir. */
  invitacion?: string;
  /** Bajar a lo último nada más abrir (sí en la pantalla del chat; no dentro de otra pantalla). */
  bajarAlAbrir?: boolean;
  iniciales: Mensaje[];
  yo: string;
  /** Puede retirar mensajes de otros (quien gestiona socios). */
  modero: boolean;
  /** Gente que he bloqueado: sus mensajes no se enseñan. */
  ocultos?: string[];
  /** Club o grupo de amigos: a quién se manda una denuncia. */
  tipo?: TipoClub;
};

const hora = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dia = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" });

/** Conversación de un canal: enseña los mensajes, pide los nuevos cada pocos segundos y deja escribir. */
export function Chat({
  slug,
  canal,
  salidaId,
  noticiaId,
  vacio = "Todavía no hay mensajes. Rompe el hielo.",
  invitacion = "Escribe un mensaje",
  bajarAlAbrir = true,
  iniciales,
  yo,
  modero,
  ocultos = [],
  tipo,
}: Props) {
  const sobre = canal === "salida" ? salidaId : canal === "noticia" ? noticiaId : undefined;
  const [mensajes, setMensajes] = useState(iniciales);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const ultimo = useRef(iniciales[iniciales.length - 1]?.creado_en ?? "");
  // Responder: el mensaje citado mientras se escribe la respuesta.
  const [respondiendo, setRespondiendo] = useState<Mensaje | null>(null);
  // Mensajes nuevos que han llegado mientras se leía más arriba (en vez de arrastrar la pantalla hasta abajo).
  const [sinLeer, setSinLeer] = useState(0);
  // «Ver mensajes anteriores»: si quedan más, y si se están pidiendo.
  const [hayAnteriores, setHayAnteriores] = useState(iniciales.length >= 60);
  const [cargandoAnteriores, setCargandoAnteriores] = useState(false);
  // Cuándo hubo movimiento por última vez (para preguntar más despacio si la conversación está parada).
  const movimiento = useRef(Date.now());

  // Mirar qué mensajes se han borrado cuesta una consulta más: se hace una vuelta de cada dos (y al volver).
  const vueltas = useRef(0);
  const pedirNuevos = useCallback(async (mirarBorrados = false) => {
    const conVivos = mirarBorrados || vueltas.current++ % 2 === 0;
    try {
      const respuesta = await fetch(
        `/c/${slug}/chat/mensajes?canal=${canal}${conVivos ? "&vivos=1" : ""}${sobre ? `&sobre=${sobre}` : ""}${ultimo.current ? `&desde=${encodeURIComponent(ultimo.current)}` : ""}`,
        { cache: "no-store" },
      );
      if (!respuesta.ok) return;
      const { mensajes: nuevos, vivos, desdeVivos, hastaVivos } = (await respuesta.json()) as {
        mensajes: Mensaje[];
        vivos: string[] | null;
        desdeVivos: string | null;
        hastaVivos: string | null;
      };
      if (nuevos.length) {
        ultimo.current = nuevos[nuevos.length - 1]!.creado_en;
        movimiento.current = Date.now();
      }
      const siguen = vivos ? new Set(vivos) : null;
      setMensajes((antes) => {
        // Fuera los que se han borrado (de los últimos 60; los más antiguos y los recién escritos no se tocan) y dentro
        // los nuevos. Si el servidor no ha podido mirarlo (`vivos` nulo), no se quita nada.
        const quedan = siguen
          ? antes.filter((a) => a.enviando || siguen.has(a.id) || (desdeVivos !== null && a.creado_en < desdeVivos) || (hastaVivos !== null && a.creado_en > hastaVivos))
          : antes;
        // Los míos que estaban «enviando» se cambian por los de verdad cuando llegan.
        const sinProvisionales = nuevos.length ? quedan.filter((a) => !(a.enviando && nuevos.some((n) => n.autor_id === a.autor_id && n.texto === a.texto))) : quedan;
        const extra = nuevos.filter((n) => !sinProvisionales.some((a) => a.id === n.id));
        return sinProvisionales.length === antes.length && !extra.length ? antes : [...sinProvisionales, ...extra];
      });
    } catch {
      // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
    }
  }, [slug, canal, sobre]);

  // Cada pocos segundos, y al volver a la pantalla. Las dudas de una salida y los comentarios de una noticia van
  // más despacio: se escribe poco y esas pantallas se quedan abiertas mucho rato (gasta menos datos y batería).
  useEffect(() => {
    // Si la conversación lleva un rato parada (2 minutos sin nada), se pregunta la mitad de veces.
    const cada = canal === "salida" || canal === "noticia" ? 15000 : 4000;
    let vuelta = 0;
    const reloj = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const parada = Date.now() - movimiento.current > 120_000;
      if (parada && vuelta++ % 2 === 1) return;
      void pedirNuevos();
    }, cada);
    const alVolver = () => document.visibilityState === "visible" && void pedirNuevos(true);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [pedirNuevos, canal]);

  // Lo último, a la vista. En la pantalla del chat, también al abrirla; dentro de otra pantalla (una salida),
  // solo cuando llega algo nuevo, para no arrastrar la página hasta abajo nada más entrar.
  // Si se está leyendo más arriba, no se arrastra la pantalla: sale «↓ N mensajes nuevos».
  const primeraVez = useRef(true);
  const cuantos = useRef(mensajes.length);
  const abajo = () => {
    const f = fin.current;
    if (!f) return true;
    return f.getBoundingClientRect().top < window.innerHeight + 160;
  };
  const estabaAbajo = useRef(true);
  useEffect(() => {
    const alMover = () => {
      estabaAbajo.current = abajo();
      if (estabaAbajo.current) setSinLeer(0);
    };
    window.addEventListener("scroll", alMover, { passive: true });
    return () => window.removeEventListener("scroll", alMover);
  }, []);
  useEffect(() => {
    const antes = cuantos.current;
    cuantos.current = mensajes.length;
    if (primeraVez.current) {
      primeraVez.current = false;
      if (bajarAlAbrir) fin.current?.scrollIntoView({ block: "end" });
      return;
    }
    if (mensajes.length <= antes) return;
    const ultimoEsMio = mensajes[mensajes.length - 1]?.autor_id === yo;
    if (ultimoEsMio || estabaAbajo.current) fin.current?.scrollIntoView({ block: "end", behavior: "smooth" });
    else setSinLeer((n) => n + (mensajes.length - antes));
  }, [mensajes, bajarAlAbrir, yo]);

  async function verAnteriores() {
    const primero = mensajes.find((m) => !m.enviando);
    if (!primero || cargandoAnteriores) return;
    setCargandoAnteriores(true);
    try {
      const r = await fetch(`/c/${slug}/chat/mensajes?canal=${canal}${sobre ? `&sobre=${sobre}` : ""}&antes=${encodeURIComponent(primero.creado_en)}`, { cache: "no-store" });
      if (r.ok) {
        const { mensajes: viejos, hayMas } = (await r.json()) as { mensajes: Mensaje[]; hayMas: boolean };
        // Arriba, sin mover lo que se está leyendo (se conserva la distancia al final de la página).
        const desdeAbajo = document.documentElement.scrollHeight - window.scrollY;
        cuantos.current += viejos.length;
        setMensajes((antes) => [...viejos.filter((v) => !antes.some((a) => a.id === v.id)), ...antes]);
        setHayAnteriores(hayMas);
        requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight - desdeAbajo }));
      }
    } finally {
      setCargandoAnteriores(false);
    }
  }

  function irAlMensaje(id: string) {
    const el = document.getElementById(`m-${id}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("resaltado");
    setTimeout(() => el.classList.remove("resaltado"), 1600);
  }

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    setAviso(null);
    // Sale al momento (en gris, «enviando»); cuando el servidor lo confirma, se cambia por el de verdad.
    const cita = respondiendo;
    const provisional: Mensaje = {
      id: `enviando-${Date.now()}`,
      texto: limpio,
      creado_en: new Date().toISOString(),
      autor_id: yo,
      perfiles: null,
      responde_a: cita?.id ?? null,
      cita: cita ? { id: cita.id, texto: cita.texto, autor_id: cita.autor_id, audio_ruta: cita.audio_ruta ?? null, perfiles: cita.perfiles } : null,
      enviando: true,
    };
    setMensajes((antes) => [...antes, provisional]);
    setTexto("");
    setRespondiendo(null);
    movimiento.current = Date.now();
    const resultado = await enviarMensaje(slug, canal, limpio, sobre, cita?.id ?? null);
    setEnviando(false);
    if (resultado.error) {
      // No se ha podido: se quita y se devuelve el texto a la caja para no perderlo.
      setMensajes((antes) => antes.filter((m) => m.id !== provisional.id));
      setTexto(limpio);
      setRespondiendo(cita);
      return setAviso(resultado.error);
    }
    await pedirNuevos();
  }

  // Denunciar un mensaje a la junta: con confirmación, que es fácil tocarlo sin querer.
  async function alDenunciar(m: Mensaje) {
    if (!window.confirm(tipo === "grupo" ? "¿Denunciar este mensaje a quien lleva el grupo?" : "¿Denunciar este mensaje a la junta del club?")) return;
    const resultado = await denunciar(slug, "mensaje", m.id, m.autor_id);
    setAviso(resultado.error ?? resultado.ok ?? null);
  }

  async function alBorrar(id: string) {
    const resultado = await borrarMensaje(slug, id);
    if (resultado.error) return setAviso(resultado.error);
    setMensajes((antes) => antes.filter((m) => m.id !== id));
  }

  const visibles = mensajes.filter((m) => !ocultos.includes(m.autor_id));
  // Quién dice cada cosa en una cita (o «Tú»).
  const autorDe = (c: NonNullable<Mensaje["cita"]>) => (c.autor_id === yo ? "Tú" : nombreVisible(c.perfiles));

  return (
    <div className="flex flex-col gap-3">
      {hayAnteriores && visibles.length ? (
        <button
          type="button"
          onClick={() => void verAnteriores()}
          disabled={cargandoAnteriores}
          className="self-center rounded-full border px-4 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground disabled:opacity-60"
        >
          {cargandoAnteriores ? "Cargando…" : "Ver mensajes anteriores"}
        </button>
      ) : null}
      {visibles.length ? (
        <ol aria-label="Mensajes" className="flex flex-col">
          {visibles.map((m, i) => {
            const mio = m.autor_id === yo;
            const anterior = visibles[i - 1];
            const suDia = dia.format(new Date(m.creado_en));
            const cambiaDeDia = !anterior || dia.format(new Date(anterior.creado_en)) !== suDia;
            // Seguido de la misma persona (menos de 5 minutos, mismo día): sin repetir su cara ni su nombre.
            const seguido = !cambiaDeDia && anterior?.autor_id === m.autor_id && Date.parse(m.creado_en) - Date.parse(anterior.creado_en) < 5 * 60_000;
            const siguiente = visibles[i + 1];
            const sigueSuyo = siguiente?.autor_id === m.autor_id && Date.parse(siguiente.creado_en) - Date.parse(m.creado_en) < 5 * 60_000 && dia.format(new Date(siguiente.creado_en)) === suDia;
            const foto = urlDeFoto(m.perfiles?.foto_ruta, "pequena");
            const citaOculta = m.cita && ocultos.includes(m.cita.autor_id);
            return (
              <li key={m.id} id={`m-${m.id}`} className={cn("flex flex-col gap-2 rounded-2xl transition-colors", seguido ? "mt-0.5" : "mt-2")}>
                {cambiaDeDia ? <p className="my-1 self-center rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-muted-foreground first-letter:uppercase">{suDia}</p> : null}
                <div className={cn("group flex items-end gap-2", mio && "flex-row-reverse")}>
                  {/* Su cara (o su inicial) lleva a su ficha; solo en el último de una tanda seguida. */}
                  {mio ? null : sigueSuyo ? (
                    <span className="w-9 shrink-0" aria-hidden="true" />
                  ) : (
                    <Link href={`/c/${slug}/socios/${m.autor_id}`} aria-label={`Ver la ficha de ${nombreVisible(m.perfiles)}`} className="-m-1.5 shrink-0 rounded-full p-1.5">
                      {foto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={foto} alt="" className="size-9 rounded-full border object-cover" />
                      ) : (
                        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                          {nombreVisible(m.perfiles).charAt(0).toUpperCase()}
                        </span>
                      )}
                    </Link>
                  )}
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-3.5 py-2",
                      mio ? "bg-primary text-primary-foreground" : "border border-tono/[0.07] bg-card",
                      mio ? "rounded-br-md" : !sigueSuyo && "rounded-bl-md",
                      m.enviando && "opacity-60",
                    )}
                  >
                    {mio || seguido ? null : (
                      <Link href={`/c/${slug}/socios/${m.autor_id}`} tabIndex={-1} className="block text-xs font-bold text-primary hover:underline">
                        {nombreVisible(m.perfiles)}
                      </Link>
                    )}
                    {m.responde_a ? (
                      // La cita: toca y lleva al mensaje original (si sigue en la pantalla).
                      <button
                        type="button"
                        onClick={() => m.cita && irAlMensaje(m.cita.id)}
                        className={cn(
                          "mt-1 mb-1.5 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left text-sm",
                          mio ? "border-primary-foreground/60 bg-black/15" : "border-primary bg-muted/60",
                        )}
                      >
                        {m.cita && !citaOculta ? (
                          <>
                            <span className="block text-xs font-bold">{autorDe(m.cita)}</span>
                            <span className="line-clamp-2 opacity-85">{m.cita.audio_ruta ? "🎙️ Mensaje de voz" : m.cita.texto}</span>
                          </>
                        ) : (
                          <span className="italic opacity-75">Mensaje borrado</span>
                        )}
                      </button>
                    ) : null}
                    {m.audio_ruta ? (
                      // Mensaje de voz de la ruta: se escucha aquí (la radio de la salida los pone solos al llegar).
                      <audio controls preload="none" src={urlDeFoto(m.audio_ruta) ?? undefined} aria-label={`Mensaje de voz de ${Math.round((m.audio_ms ?? 0) / 1000)} segundos`} className="my-1 h-10 w-56 max-w-full" />
                    ) : (
                      <p className="leading-snug break-words whitespace-pre-line">
                        <ConEnlaces>{m.texto}</ConEnlaces>
                      </p>
                    )}
                    <p className={cn("mt-0.5 flex items-center justify-end gap-2 text-[0.7rem]", mio ? "text-primary-foreground/70" : "text-muted-foreground")}>
                      {m.enviando ? "Enviando…" : hora.format(new Date(m.creado_en))}
                      {m.enviando ? null : (
                        <button
                          type="button"
                          onClick={() => {
                            setRespondiendo(m);
                            caja.current?.focus();
                          }}
                          aria-label="Responder"
                          className="-m-2 p-2 opacity-70 hover:opacity-100"
                        >
                          <Reply className="size-3.5" />
                        </button>
                      )}
                      {mio || m.enviando ? null : (
                        <button type="button" onClick={() => void alDenunciar(m)} aria-label="Denunciar mensaje" className="-m-2 p-2 opacity-60 hover:opacity-100">
                          <Flag className="size-3.5" />
                        </button>
                      )}
                      {(mio || modero) && !m.enviando ? (
                        <button type="button" onClick={() => void alBorrar(m.id)} aria-label="Borrar mensaje" className="-m-2 p-2 opacity-70 hover:opacity-100">
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <Vacio>{vacio}</Vacio>
      )}
      <div ref={fin} />

      {aviso ? (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}

      {/* En el móvil queda por encima del menú de abajo; en el ordenador no hay menú abajo y, con el mismo hueco, al bajar del
          todo tapaba el último mensaje (el hueco era mayor que el margen de abajo de la pantalla). */}
      <div className="sticky bottom-24 z-10 flex flex-col gap-2 lg:bottom-6">
        {sinLeer > 0 ? (
          <button
            type="button"
            onClick={() => {
              setSinLeer(0);
              fin.current?.scrollIntoView({ block: "end", behavior: "smooth" });
            }}
            className="flex items-center gap-1.5 self-center rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-lg"
          >
            <ArrowDown className="size-4" />
            {sinLeer === 1 ? "1 mensaje nuevo" : `${sinLeer} mensajes nuevos`}
          </button>
        ) : null}
        <form onSubmit={alEnviar} className="flex flex-col gap-1.5 rounded-2xl border border-tono/10 bg-card/95 p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          {respondiendo ? (
            <div className="flex items-center gap-2 rounded-xl border-l-4 border-primary bg-muted/60 px-3 py-1.5 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-primary">Respondiendo a {respondiendo.autor_id === yo ? "ti" : nombreVisible(respondiendo.perfiles)}</span>
                <span className="line-clamp-1 text-muted-foreground">{respondiendo.audio_ruta ? "🎙️ Mensaje de voz" : respondiendo.texto}</span>
              </span>
              <button type="button" onClick={() => setRespondiendo(null)} aria-label="No responder" className="-m-1 p-2 text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
          ) : null}
          <div className="flex items-end gap-2">
            <textarea
              ref={caja}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
                if (e.key === "Escape") setRespondiendo(null);
              }}
              rows={1}
              maxLength={2000}
              placeholder={invitacion}
              aria-label={invitacion}
              className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none rounded-xl bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground/70"
            />
            <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar" className="brillo flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-40">
              {enviando ? <LoaderCircle className="size-5 animate-spin" /> : <SendHorizontal className="size-5" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
