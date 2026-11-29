"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Flag, LoaderCircle, SendHorizontal, Trash2 } from "lucide-react";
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
  const ultimo = useRef(iniciales[iniciales.length - 1]?.creado_en ?? "");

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
      if (nuevos.length) ultimo.current = nuevos[nuevos.length - 1]!.creado_en;
      const siguen = vivos ? new Set(vivos) : null;
      setMensajes((antes) => {
        // Fuera los que se han borrado (de los últimos 60; los más antiguos y los recién escritos no se tocan) y dentro
        // los nuevos. Si el servidor no ha podido mirarlo (`vivos` nulo), no se quita nada.
        const quedan = siguen
          ? antes.filter((a) => siguen.has(a.id) || (desdeVivos !== null && a.creado_en < desdeVivos) || (hastaVivos !== null && a.creado_en > hastaVivos))
          : antes;
        const anadir = nuevos.filter((n) => !quedan.some((a) => a.id === n.id));
        return quedan.length === antes.length && !anadir.length ? antes : [...quedan, ...anadir];
      });
    } catch {
      // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
    }
  }, [slug, canal, sobre]);

  // Cada pocos segundos, y al volver a la pantalla. Las dudas de una salida y los comentarios de una noticia van
  // más despacio: se escribe poco y esas pantallas se quedan abiertas mucho rato (gasta menos datos y batería).
  useEffect(() => {
    const reloj = setInterval(() => {
      if (document.visibilityState === "visible") void pedirNuevos();
    }, canal === "salida" || canal === "noticia" ? 15000 : 4000);
    const alVolver = () => document.visibilityState === "visible" && void pedirNuevos(true);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [pedirNuevos, canal]);

  // Lo último, a la vista. En la pantalla del chat, también al abrirla; dentro de otra pantalla (una salida),
  // solo cuando llega algo nuevo, para no arrastrar la página hasta abajo nada más entrar.
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      if (!bajarAlAbrir) return;
    }
    fin.current?.scrollIntoView({ block: "end" });
  }, [mensajes.length, bajarAlAbrir]);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    setAviso(null);
    const resultado = await enviarMensaje(slug, canal, limpio, sobre);
    setEnviando(false);
    if (resultado.error) return setAviso(resultado.error);
    setTexto("");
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

  let diaAnterior = "";
  return (
    <div className="flex flex-col gap-3">
      {mensajes.some((m) => !ocultos.includes(m.autor_id)) ? (
        <ol aria-label="Mensajes" className="flex flex-col gap-2">
          {mensajes.filter((m) => !ocultos.includes(m.autor_id)).map((m) => {
            const mio = m.autor_id === yo;
            const suDia = dia.format(new Date(m.creado_en));
            const cambiaDeDia = suDia !== diaAnterior;
            diaAnterior = suDia;
            const foto = urlDeFoto(m.perfiles?.foto_ruta, "pequena");
            return (
              <li key={m.id} className="flex flex-col gap-2">
                {cambiaDeDia ? <p className="my-1 self-center rounded-full bg-muted px-3 py-0.5 text-xs font-semibold text-muted-foreground first-letter:uppercase">{suDia}</p> : null}
                <div className={cn("flex items-end gap-2", mio && "flex-row-reverse")}>
                  {/* Su cara (o su inicial) lleva a su ficha. El toque es más grande que el dibujo, para el dedo. */}
                  {mio ? null : (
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
                  <div className={cn("max-w-[80%] rounded-2xl px-3.5 py-2", mio ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-white/[0.07] bg-card")}>
                    {mio ? null : (
                      <Link href={`/c/${slug}/socios/${m.autor_id}`} tabIndex={-1} className="block text-xs font-bold text-primary hover:underline">
                        {nombreVisible(m.perfiles)}
                      </Link>
                    )}
                    {m.audio_ruta ? (
                      // Mensaje de voz de la ruta: se escucha aquí (la radio de la salida los pone solos al llegar).
                      <audio controls preload="none" src={urlDeFoto(m.audio_ruta) ?? undefined} aria-label={`Mensaje de voz de ${Math.round((m.audio_ms ?? 0) / 1000)} segundos`} className="my-1 h-10 w-56 max-w-full" />
                    ) : (
                      <p className="leading-snug break-words whitespace-pre-line">
                        <ConEnlaces>{m.texto}</ConEnlaces>
                      </p>
                    )}
                    <p className={cn("mt-0.5 flex items-center justify-end gap-2 text-[0.7rem]", mio ? "text-primary-foreground/70" : "text-muted-foreground")}>
                      {hora.format(new Date(m.creado_en))}
                      {mio ? null : (
                        <button type="button" onClick={() => void alDenunciar(m)} aria-label="Denunciar mensaje" className="-m-2 p-2 opacity-60 hover:opacity-100">
                          <Flag className="size-3.5" />
                        </button>
                      )}
                      {mio || modero ? (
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

      <form onSubmit={alEnviar} className="sticky bottom-24 z-10 flex items-end gap-2 rounded-2xl border border-white/10 bg-card/95 p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={invitacion}
          aria-label={invitacion}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground/70"
        />
        <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar" className="brillo flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-40">
          {enviando ? <LoaderCircle className="size-5 animate-spin" /> : <SendHorizontal className="size-5" />}
        </button>
      </form>
    </div>
  );
}
