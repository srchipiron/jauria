"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ShieldCheck, ArrowDown, LoaderCircle, SendHorizontal, SmilePlus, X } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { intentar } from "@/lib/intentar";
import { borrarMensaje, denunciar, enviarMensaje, reaccionar } from "@/lib/acciones";
import { diaDeChat, hora as horaDe, mismoDia, trozosFecha, inicial } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { nombreVisible, REACCIONES, type TipoClub } from "@/lib/tipos";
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
  /** Quién ha reaccionado y con qué (👍 🔥…). */
  reacciones?: { emoji: string; usuario_id: string }[];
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
  /** Para «Fulano está escribiendo…» (sin ellos, no se dice ni se oye). */
  clubId?: string;
  miNombre?: string;
  /** Quien administra Jauría y escribe sin ser del club: sale «Equipo de Jauría», con su nombre y su foto, y lleva a
   * «Novedades» (su carta) en vez de a una ficha del club que no tiene. */
  deJauria?: { id: string; nombre: string; foto_ruta: string | null }[];
};

/** Salida enlazada en un mensaje: se enseña su tarjeta en vez de la dirección pelada. */
type SalidaEnlazada = { id: string; titulo: string; fecha: string };
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ENLACE_A_SALIDA = new RegExp(`https?://[^\\s<>"']*?/c/([a-z0-9-]+)/salidas/(${UUID})(?:[/?#][^\\s<>"']*)?`, "i");

// En el ordenador de desarrollo Realtime está apagado (supabase/config.toml): ahí no se intenta, para no llenar la
// consola de reintentos. En pruebas y en el sitio real, sí.
const conDirecto = () => !/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");

/** Para comparar las reacciones de un mensaje sin importar el orden. */
const claveReacciones = (r: Mensaje["reacciones"]) => (r ?? []).map((x) => `${x.emoji}${x.usuario_id}`).sort().join();

/** Mensajes seguidos de la misma persona (menos de 5 minutos y el mismo día) van juntos. */
const juntos = (a: Mensaje | undefined, b: Mensaje | undefined) =>
  Boolean(a && b && a.autor_id === b.autor_id && Math.abs(Date.parse(b.creado_en) - Date.parse(a.creado_en)) < 5 * 60_000 && mismoDia(a.creado_en, b.creado_en));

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
  clubId,
  miNombre,
  deJauria = [],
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

  // Reacciones que estoy poniendo o quitando: mientras, lo que llega del servidor no las pisa.
  const reaccionando = useRef(0);
  // El mensaje con las opciones abiertas (mantener pulsado o el botón pequeño).
  const [abierto, setAbierto] = useState<string | null>(null);
  // Quién está escribiendo ahora (por Realtime, sin guardar nada): id → nombre y hasta cuándo.
  const [escriben, setEscriben] = useState<Record<string, { nombre: string; hasta: number }>>({});
  const directo = useRef<RealtimeChannel | null>(null);
  const ultimoAviso = useRef(0);
  // Salidas enlazadas en los mensajes, para pintar su tarjeta.
  const [salidas, setSalidas] = useState<Record<string, SalidaEnlazada | null>>({});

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
      const { mensajes: nuevos, vivos, reacciones, desdeVivos, hastaVivos } = (await respuesta.json()) as {
        mensajes: Mensaje[];
        vivos: string[] | null;
        reacciones: Record<string, NonNullable<Mensaje["reacciones"]>> | null;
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
        // Las reacciones que han puesto o quitado los demás (salvo si estoy cambiando una mía ahora mismo).
        let cambian = false;
        const alDia =
          reacciones && !reaccionando.current
            ? sinProvisionales.map((a) => {
                const suyas = reacciones[a.id];
                if (!suyas || claveReacciones(suyas) === claveReacciones(a.reacciones)) return a;
                cambian = true;
                return { ...a, reacciones: suyas };
              })
            : sinProvisionales;
        return sinProvisionales.length === antes.length && !extra.length && !cambian ? antes : [...alDia, ...extra];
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
      } else setAviso("No se han podido traer los mensajes de antes. Prueba otra vez.");
    } catch {
      setAviso("No se han podido traer los mensajes de antes. Mira si tienes cobertura.");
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
    avisarQueEscribo(false);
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
    const resultado = await intentar(() => enviarMensaje(slug, canal, limpio, sobre, cita?.id ?? null));
    setEnviando(false);
    if (resultado.error) {
      // No se ha podido: se quita y se devuelve el texto a la caja para no perderlo.
      setMensajes((antes) => antes.filter((m) => m.id !== provisional.id));
      setTexto((t) => t || limpio);
      setRespondiendo((r) => r ?? cita);
      return setAviso(resultado.error);
    }
    await pedirNuevos();
  }

  // Denunciar un mensaje a la junta: con confirmación, que es fácil tocarlo sin querer.
  async function alDenunciar(m: Mensaje) {
    if (!window.confirm(tipo === "grupo" ? "¿Reportar este mensaje a quien lleva el grupo?" : "¿Reportar este mensaje a la junta del club?")) return;
    const resultado = await intentar(() => denunciar(slug, "mensaje", m.id, m.autor_id));
    setAviso(resultado.error ?? resultado.ok ?? null);
  }

  async function alBorrar(id: string) {
    const resultado = await intentar(() => borrarMensaje(slug, id));
    if (resultado.error) return setAviso(resultado.error);
    setMensajes((antes) => antes.filter((m) => m.id !== id));
  }

  // Poner o quitar una reacción: se ve al momento y, si la base de datos no la deja, vuelve como estaba.
  async function alReaccionar(m: Mensaje, emoji: string) {
    setAbierto(null);
    if (m.enviando) return;
    const poner = !(m.reacciones ?? []).some((r) => r.emoji === emoji && r.usuario_id === yo);
    const cambiar = (lista: Mensaje["reacciones"], darla: boolean) =>
      darla ? [...(lista ?? []), { emoji, usuario_id: yo }] : (lista ?? []).filter((r) => !(r.emoji === emoji && r.usuario_id === yo));
    setMensajes((antes) => antes.map((a) => (a.id === m.id ? { ...a, reacciones: cambiar(a.reacciones, poner) } : a)));
    reaccionando.current++;
    const resultado = await intentar(() => reaccionar(m.id, emoji, poner));
    reaccionando.current--;
    if (resultado.error) {
      setMensajes((antes) => antes.map((a) => (a.id === m.id ? { ...a, reacciones: cambiar(a.reacciones, !poner) } : a)));
      setAviso(resultado.error);
    }
  }

  async function alCopiar(m: Mensaje) {
    setAbierto(null);
    try {
      await navigator.clipboard.writeText(m.texto);
    } catch {
      setAviso("No se ha podido copiar.");
    }
  }

  // Las opciones se cierran al tocar fuera o con Escape.
  useEffect(() => {
    if (!abierto) return;
    // Que se vean enteras (sin quedar debajo de la caja de escribir).
    document.querySelector(`[role="group"][data-opciones="${abierto}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const fuera =(e: PointerEvent) => {
      const dentro = (e.target as Element | null)?.closest?.(`[data-opciones="${abierto}"]`);
      if (!dentro) setAbierto(null);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(null);
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  // Mantener pulsado un mensaje (en el móvil) abre sus opciones; con el ratón, el botón pequeño o el botón derecho.
  const pulsando = useRef<{ x: number; y: number; reloj: ReturnType<typeof setTimeout> } | null>(null);
  const tragarToque = useRef(false);
  const soltar = () => {
    if (pulsando.current) clearTimeout(pulsando.current.reloj);
    pulsando.current = null;
  };
  const alPulsar = (m: Mensaje) => (e: React.PointerEvent) => {
    if (m.enviando || e.pointerType === "mouse") return;
    soltar();
    const reloj = setTimeout(() => {
      pulsando.current = null;
      tragarToque.current = true;
      navigator.vibrate?.(12);
      setAbierto(m.id);
    }, 450);
    pulsando.current = { x: e.clientX, y: e.clientY, reloj };
  };
  const alMoverDedo = (e: React.PointerEvent) => {
    const p = pulsando.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) soltar();
  };

  // «Fulano está escribiendo…»: un canal privado de Realtime por conversación (solo entra quien puede leerla).
  useEffect(() => {
    if (!clubId || !conDirecto()) return;
    let quitarCanal: (() => void) | null = null;
    let cerrado = false;
    void (async () => {
      try {
        // Se trae después de pintar el chat: leer y escribir no lo necesita.
        const { crearClienteNavegador } = await import("@/lib/supabase/navegador");
        if (cerrado) return;
        const supabase = crearClienteNavegador();
        await supabase.realtime.setAuth();
        if (cerrado) return;
        const canalRT: RealtimeChannel = supabase
          .channel(`chat:${clubId}:${canal}${sobre ? `:${sobre}` : ""}`, { config: { private: true, broadcast: { self: false } } })
          .on("broadcast", { event: "escribe" }, ({ payload }) => {
            const { id, nombre } = (payload ?? {}) as { id?: string; nombre?: string };
            if (!id || !nombre || id === yo) return;
            setEscriben((antes) => ({ ...antes, [id]: { nombre: String(nombre).slice(0, 40), hasta: Date.now() + 5000 } }));
          })
          .on("broadcast", { event: "para" }, ({ payload }) => {
            const id = (payload as { id?: string } | null)?.id;
            if (id) setEscriben(({ [id]: _fuera, ...resto }) => resto);
          })
          .subscribe((estado) => {
            if (estado === "SUBSCRIBED") directo.current = canalRT;
            // Sin permiso o sin Realtime: no se insiste (el chat sigue igual, sin «está escribiendo»).
            if (estado === "CHANNEL_ERROR") {
              directo.current = null;
              quitarCanal?.();
            }
          });
        quitarCanal = () => {
          quitarCanal = null;
          void supabase.removeChannel(canalRT);
        };
      } catch {
        // Sin Realtime, el chat funciona igual.
      }
    })();
    return () => {
      cerrado = true;
      directo.current = null;
      quitarCanal?.();
    };
  }, [clubId, canal, sobre, yo]);

  // Quien deja de escribir desaparece a los 5 segundos.
  const hayQuienEscribe = Object.keys(escriben).length > 0;
  useEffect(() => {
    if (!hayQuienEscribe) return;
    const reloj = setInterval(() => {
      const ahora = Date.now();
      setEscriben((antes) => {
        const quedan = Object.fromEntries(Object.entries(antes).filter(([, v]) => v.hasta > ahora));
        return Object.keys(quedan).length === Object.keys(antes).length ? antes : quedan;
      });
    }, 1000);
    return () => clearInterval(reloj);
  }, [hayQuienEscribe]);

  function avisarQueEscribo(escribiendo: boolean) {
    const rt = directo.current;
    if (!rt || !miNombre) return;
    if (!escribiendo) {
      ultimoAviso.current = 0;
      void rt.send({ type: "broadcast", event: "para", payload: { id: yo } });
      return;
    }
    if (Date.now() - ultimoAviso.current < 2500) return;
    ultimoAviso.current = Date.now();
    void rt.send({ type: "broadcast", event: "escribe", payload: { id: yo, nombre: miNombre } });
  }

  // Las salidas enlazadas que aún no se conocen se piden de una vez (las que no deja ver la base de datos, no salen).
  const enlazadas = [
    ...new Set(
      mensajes.flatMap((m) => {
        const e = ENLACE_A_SALIDA.exec(m.texto);
        return e && e[1] === slug ? [e[2]!.toLowerCase()] : [];
      }),
    ),
  ];
  const porPedir = enlazadas.filter((id) => !(id in salidas)).join();
  useEffect(() => {
    if (!porPedir) return;
    const ids = porPedir.split(",");
    let vale = true;
    void import("@/lib/supabase/navegador")
      .then(({ crearClienteNavegador }) => crearClienteNavegador().from("salidas").select("id, titulo, fecha").in("id", ids))
      .then(({ data }) => {
        if (!vale) return;
        setSalidas((antes) => ({ ...antes, ...Object.fromEntries(ids.map((id) => [id, (data ?? []).find((s) => s.id === id) ?? null])) }));
        // La tarjeta ocupa más que el enlace: si se estaba abajo del todo, se sigue abajo.
        if (estabaAbajo.current && bajarAlAbrir) requestAnimationFrame(() => fin.current?.scrollIntoView({ block: "end" }));
      })
      // Sin cobertura para traerlo, se queda el enlace.
      .catch(() => {});
    return () => {
      vale = false;
    };
  }, [porPedir, bajarAlAbrir]);

  const visibles = mensajes.filter((m) => !ocultos.includes(m.autor_id));
  // Quién dice cada cosa en una cita (o «Tú»).
  const autorDe = (c: NonNullable<Mensaje["cita"]>) => (c.autor_id === yo ? "Tú" : nombreVisible(c.perfiles));
  const quienes = Object.entries(escriben)
    .filter(([id]) => !ocultos.includes(id))
    .map(([, v]) => v.nombre);
  const escribiendo =
    quienes.length === 0
      ? ""
      : quienes.length === 1
        ? `${quienes[0]} está escribiendo…`
        : quienes.length === 2
          ? `${quienes[0]} y ${quienes[1]} están escribiendo…`
          : "Varios están escribiendo…";
  const ahora = new Date();

  return (
    // En la pantalla del chat (la que baja a lo último), en el ordenador ocupa lo que queda de alto: la caja de escribir
    // queda abajo, como en cualquier chat, y no a media pantalla cuando hay pocos mensajes.
    <div className={`flex flex-col gap-3 ${bajarAlAbrir ? "max-lg:min-h-[calc(100dvh-19rem)] max-lg:[[role=tablist]~&]:min-h-[calc(100dvh-23.5rem)] lg:min-h-[calc(100dvh-16rem)]" : ""}`}>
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
            const cambiaDeDia = !anterior || !mismoDia(anterior.creado_en, m.creado_en);
            // Seguido de la misma persona: sin repetir su nombre ni su cara, y con las esquinas de dentro más cerradas.
            const seguido = juntos(anterior, m);
            const sigueSuyo = juntos(m, visibles[i + 1]);
            const jauria = deJauria.find((d) => d.id === m.autor_id);
            const foto = urlDeFoto(jauria ? jauria.foto_ruta : m.perfiles?.foto_ruta, "pequena");
            const citaOculta = m.cita && ocultos.includes(m.cita.autor_id);
            const enlace = ENLACE_A_SALIDA.exec(m.texto);
            const salida = enlace && enlace[1] === slug ? salidas[enlace[2]!.toLowerCase()] : null;
            const textoSinEnlace = salida && enlace ? m.texto.replace(enlace[0], "").trim() : m.texto;
            const grupos = Object.entries(
              (m.reacciones ?? []).reduce<Record<string, { n: number; mia: boolean }>>((g, r) => {
                const actual = g[r.emoji] ?? { n: 0, mia: false };
                g[r.emoji] = { n: actual.n + 1, mia: actual.mia || r.usuario_id === yo };
                return g;
              }, {}),
            ).sort(([a], [b]) => (REACCIONES as readonly string[]).indexOf(a) - (REACCIONES as readonly string[]).indexOf(b));
            const horaTexto = m.enviando ? "Enviando…" : horaDe(m.creado_en);
            const fecha = salida ? trozosFecha(salida.fecha) : null;
            const esDeJauria = Boolean(jauria);
            // Su perfil no lo ven los del club: el nombre llega aparte.
            const nombre = jauria ? jauria.nombre : nombreVisible(m.perfiles);
            const cara = foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt="" className="size-9 rounded-full border object-cover" />
            ) : (
              <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                {inicial(nombre)}
              </span>
            );
            return (
              <li key={m.id} id={`m-${m.id}`} className={cn("flex flex-col rounded-2xl transition-colors", seguido ? "mt-0.5" : "mt-3")}>
                {cambiaDeDia ? <p className="mb-2 self-center text-sm font-semibold text-muted-foreground">{diaDeChat(m.creado_en, ahora)}</p> : null}
                {mio && esDeJauria && !seguido ? (
                  // Quien escribe desde el equipo de Jauría ve cómo le ven los demás.
                  <p className="mb-0.5 mr-2 inline-flex items-center gap-1 self-end text-sm font-semibold text-primary">
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Te ven como Equipo de Jauría
                  </p>
                ) : mio || seguido ? null : esDeJauria ? (
                  // No es del club: no tiene ficha aquí. Se dice que escribe el equipo de Jauría y lleva a su carta.
                  <Link href="/novedades" tabIndex={-1} className="mb-0.5 ml-12 self-start text-sm font-semibold text-muted-foreground hover:underline">
                    {nombre}{" "}
                    <span className="inline-flex items-center gap-1 text-primary">
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      Equipo de Jauría
                    </span>
                  </Link>
                ) : (
                  <Link href={`/c/${slug}/socios/${m.autor_id}`} tabIndex={-1} className="mb-0.5 ml-12 self-start text-sm font-semibold text-muted-foreground hover:underline">
                    {nombre}
                  </Link>
                )}
                <div className={cn("group flex items-end gap-2", mio && "flex-row-reverse")}>
                  {/* Su cara (o su inicial) lleva a su ficha; solo en el primero de una tanda seguida, junto a su nombre. */}
                  {mio ? null : seguido ? (
                    <span className="w-9 shrink-0 self-start" aria-hidden="true" />
                  ) : esDeJauria ? (
                    <Link href="/novedades" aria-label={`Quién es ${nombre}, del equipo de Jauría`} className="-m-1.5 shrink-0 self-start rounded-full p-1.5">
                      {cara}
                    </Link>
                  ) : (
                    <Link href={`/c/${slug}/socios/${m.autor_id}`} aria-label={`Ver la ficha de ${nombre}`} className="-m-1.5 shrink-0 self-start rounded-full p-1.5">
                      {cara}
                    </Link>
                  )}
                  <div className={cn("flex max-w-[78%] min-w-0 flex-col", mio ? "items-end" : "items-start")}>
                    <div
                      onPointerDown={alPulsar(m)}
                      onPointerMove={alMoverDedo}
                      onPointerUp={soltar}
                      onPointerCancel={soltar}
                      onPointerLeave={soltar}
                      onClickCapture={(e) => {
                        // El toque que acaba de abrir las opciones no sigue un enlace ni abre la cita.
                        if (tragarToque.current) {
                          tragarToque.current = false;
                          e.preventDefault();
                          e.stopPropagation();
                        }
                      }}
                      onContextMenu={(e) => {
                        if (m.enviando) return;
                        e.preventDefault();
                        soltar();
                        setAbierto(m.id);
                      }}
                      className={cn(
                        "relative max-w-full rounded-2xl px-3.5 py-2 [-webkit-touch-callout:none] [@media(pointer:coarse)]:select-none",
                        mio ? "bg-primary text-primary-foreground" : esDeJauria ? "border-2 border-primary bg-card" : "border border-tono/10 bg-card",
                        mio ? cn("rounded-tr-[6px]", sigueSuyo && "rounded-br-[6px]") : cn("rounded-tl-[6px]", sigueSuyo && "rounded-bl-[6px]"),
                        m.enviando && "opacity-60",
                        abierto === m.id && "ring-2 ring-primary/50",
                      )}
                    >
                      {m.responde_a ? (
                        // La cita: toca y lleva al mensaje original (si sigue en la pantalla).
                        <button
                          type="button"
                          onClick={() => m.cita && irAlMensaje(m.cita.id)}
                          className={cn(
                            "mt-0.5 mb-1.5 block w-full rounded-lg border-l-4 px-2.5 py-1.5 text-left text-sm",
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
                      {salida && fecha ? (
                        // Un enlace a una salida del club: su tarjeta (fecha y nombre) en vez de la dirección.
                        <Link
                          href={`/c/${slug}/salidas/${salida.id}`}
                          className="mt-0.5 mb-1.5 flex w-64 max-w-full items-center gap-3 rounded-xl border border-tono/10 bg-card p-2.5 text-card-foreground hover:bg-muted"
                        >
                          <span className="flex w-10 shrink-0 flex-col items-center leading-tight">
                            <span className="text-xs text-muted-foreground">{fecha.semana}</span>
                            <span className="text-2xl font-bold text-primary">{fecha.dia}</span>
                            <span className="text-xs text-muted-foreground">{fecha.mes}</span>
                          </span>
                          <span className="min-w-0">
                            <span className="line-clamp-2 leading-snug font-semibold">{salida.titulo}</span>
                            <span className="block text-sm text-muted-foreground">Salida a las {horaDe(salida.fecha)}</span>
                          </span>
                        </Link>
                      ) : null}
                      {m.audio_ruta || !textoSinEnlace ? (
                        <>
                          {/* Mensaje de voz de la ruta: se escucha aquí (la radio de la salida los pone solos al llegar). Si solo
                              llevaba el enlace a una salida, queda su tarjeta con la hora debajo. */}
                          {m.audio_ruta ? (
                            <audio controls preload="none" src={urlDeFoto(m.audio_ruta) ?? undefined} aria-label={`Mensaje de voz de ${Math.round((m.audio_ms ?? 0) / 1000)} segundos`} className="my-1 h-10 w-56 max-w-full" />
                          ) : null}
                          <span className={cn("block text-right text-xs", mio ? "text-primary-foreground/80" : "text-muted-foreground")}>{horaTexto}</span>
                        </>
                      ) : (
                        <p className="leading-snug break-words whitespace-pre-line">
                          <ConEnlaces>{textoSinEnlace}</ConEnlaces>
                          {/* Hueco para la hora, que va abajo a la derecha sin ocupar una línea más. */}
                          <span aria-hidden="true" className={cn("inline-block", m.enviando ? "w-20" : "w-11")} />
                          <span className={cn("absolute right-3 bottom-1 text-xs", mio ? "text-primary-foreground/80" : "text-muted-foreground")}>{horaTexto}</span>
                        </p>
                      )}
                    </div>
                    {grupos.length ? (
                      <div className={cn("-mt-1 flex flex-wrap gap-1", mio ? "mr-2 justify-end" : "ml-2")}>
                        {grupos.map(([emoji, { n, mia }]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => void alReaccionar(m, emoji)}
                            aria-pressed={mia}
                            aria-label={`${emoji} ${n}. ${mia ? "Quitar tu reacción" : "Reaccionar igual"}`}
                            className={cn(
                              "flex h-7 items-center gap-1 rounded-full border bg-card px-2 text-sm font-semibold tabular-nums",
                              mia ? "border-primary text-primary" : "border-tono/10 text-muted-foreground",
                            )}
                          >
                            <span aria-hidden="true">{emoji}</span>
                            <span aria-hidden="true">{n}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {abierto === m.id ? (
                      <div
                        data-opciones={m.id}
                        role="group"
                        aria-label="Opciones del mensaje"
                        className="z-20 mt-1.5 flex scroll-mb-28 lg:scroll-mb-56 flex-col gap-1 rounded-2xl border border-tono/10 bg-card p-1.5 text-card-foreground shadow-lg"
                      >
                        <div className="flex">
                          {REACCIONES.map((emoji) => {
                            const mia = (m.reacciones ?? []).some((r) => r.emoji === emoji && r.usuario_id === yo);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => void alReaccionar(m, emoji)}
                                aria-pressed={mia}
                                aria-label={`Reaccionar con ${emoji}`}
                                className={cn("flex size-11 items-center justify-center rounded-xl text-2xl hover:bg-muted", mia && "bg-primary/15")}
                              >
                                {emoji}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap border-t border-tono/10 pt-1 text-sm font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setAbierto(null);
                              setRespondiendo(m);
                              caja.current?.focus();
                            }}
                            className="h-11 rounded-xl px-3 hover:bg-muted"
                          >
                            Responder
                          </button>
                          {m.audio_ruta ? null : (
                            <button type="button" onClick={() => void alCopiar(m)} className="h-11 rounded-xl px-3 hover:bg-muted">
                              Copiar
                            </button>
                          )}
                          {mio ? null : (
                            <button
                              type="button"
                              onClick={() => {
                                setAbierto(null);
                                void alDenunciar(m);
                              }}
                              aria-label="Reportar mensaje"
                              className="h-11 rounded-xl px-3 hover:bg-muted"
                            >
                              Reportar
                            </button>
                          )}
                          {mio || modero ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAbierto(null);
                                void alBorrar(m.id);
                              }}
                              aria-label="Borrar mensaje"
                              className="h-11 rounded-xl px-3 text-destructive hover:bg-destructive/10"
                            >
                              Borrar
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {m.enviando ? null : (
                    // Con ratón aparece al pasar por encima. En el móvil no se ve (se mantiene pulsado el mensaje), pero
                    // sigue ahí para el teclado y los lectores de pantalla.
                    <button
                      type="button"
                      data-opciones={m.id}
                      onClick={() => setAbierto((a) => (a === m.id ? null : m.id))}
                      aria-label="Más opciones del mensaje"
                      aria-expanded={abierto === m.id}
                      className="mb-1 flex size-8 shrink-0 items-center justify-center self-start rounded-full text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100 aria-expanded:opacity-100"
                    >
                      <SmilePlus className="size-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <Vacio>{vacio}</Vacio>
      )}
      {/* Siempre con su alto, para que la conversación no salte cuando alguien empieza o deja de escribir. */}
      <p aria-live="polite" className="mt-auto h-5 truncate text-sm text-muted-foreground">
        {escribiendo}
      </p>
      {/* Al bajar a lo último, que no quede debajo de la caja de escribir y del menú de abajo. */}
      <div ref={fin} className="scroll-mb-20 lg:scroll-mb-24" />

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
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
        <form onSubmit={alEnviar} className="flex flex-col gap-1.5 rounded-2xl border border-tono/10 focus-within:border-primary bg-card/95 p-2 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl [:root[data-claro]_&]:border-tono/15 [:root[data-claro]_&]:shadow-[0_6px_16px_-10px_rgba(0,0,0,0.3)]">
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
              onChange={(e) => {
                setTexto(e.target.value);
                avisarQueEscribo(Boolean(e.target.value.trim()));
              }}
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
