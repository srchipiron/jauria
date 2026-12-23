"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Radio, RadioTower, Volume2 } from "lucide-react";
import { RadioEnLaApp } from "@/components/radio-en-la-app";
import { Button } from "@/components/ui/button";
import type { Mensaje } from "@/components/chat";
import { urlDeFoto } from "@/lib/fotos";
import { medir } from "@/lib/medir";
import { nombreVisible } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Props = {
  slug: string;
  salidaId: string;
  yo: string;
  /** Gente que he bloqueado: sus mensajes no me suenan. */
  ocultos?: string[];
};

/** Cada cuánto se mira si ha llegado algo con la radio encendida. Más rápido que el chat: es para la ruta. */
const CADA_CUANTO_ESCUCHO = 2500;
const MAXIMO_MS = 30_000;
/** Un toque más corto que esto no es «mantener pulsado»: se graba hasta el siguiente toque (más fácil con guantes). */
const TOQUE_CORTO_MS = 350;
/** Un sonido vacío para que el móvil deje sonar los mensajes después sin tocar nada (lo pide el iPhone). */
const SILENCIO = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

/** El formato en que graba este móvil: WebM/Opus en Android y ordenadores, MP4 en el iPhone. */
function formatoDeGrabacion() {
  if (typeof MediaRecorder === "undefined") return null;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

type Escuchado = { id: string; autor: string; quien: string; url: string; segundos: number };

/**
 * La radio de la ruta (fase 1 de hablar en grupo): mantener pulsado para hablar y, con la radio encendida, los
 * mensajes de voz de los demás suenan solos, uno detrás de otro (por el casco si el móvil está conectado al
 * intercomunicador). Son mensajes del chat de dudas de la salida. Como es una web, solo funciona con esta pantalla
 * abierta: mientras la radio está encendida se pide al móvil que no apague la pantalla.
 */
export function RadioDeRuta({ slug, salidaId, yo, ocultos = [] }: Props) {
  const [encendida, setEncendida] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [manosLibres, setManosLibres] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [habla, setHabla] = useState<string | null>(null);
  const [ultimos, setUltimos] = useState<Escuchado[]>([]);

  const altavoz = useRef<HTMLAudioElement | null>(null);
  const cola = useRef<Escuchado[]>([]);
  const ultimo = useRef<string>("");
  const grabadora = useRef<MediaRecorder | null>(null);
  const trozos = useRef<Blob[]>([]);
  const inicio = useRef(0);
  const tope = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pantalla = useRef<WakeLockSentinel | null>(null);
  const ocultosRef = useRef(ocultos);
  ocultosRef.current = ocultos;

  // ---------- Escuchar ----------

  // Lo que suena ahora. No se mira `audio.paused`: con una voz que no carga se queda en «sonando» y la radio callaba
  // para siempre, sin decirlo.
  const sonando = useRef<symbol | null>(null);
  const guarda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const poner = useCallback((voz: Escuchado, intento = 1) => {
    const audio = altavoz.current;
    if (!audio) return;
    const esta = Symbol(voz.id);
    sonando.current = esta;
    setHabla(voz.quien);
    if (guarda.current) clearTimeout(guarda.current);
    const acabar = (bien: boolean) => {
      if (sonando.current !== esta) return;
      if (guarda.current) clearTimeout(guarda.current);
      if (!bien && intento === 1) {
        // Un corte de cobertura: otra vez dentro de un momento. A la segunda, a la siguiente (se queda en la lista).
        guarda.current = setTimeout(() => sonando.current === esta && poner(voz, 2), 2000);
        return;
      }
      sonando.current = null;
      sonarSiguienteRef.current();
    };
    audio.onended = () => acabar(true);
    audio.onerror = () => acabar(false);
    audio.src = voz.url;
    // Si no acaba en lo que dura y un rato más (se ha quedado descargando, ha entrado una llamada), se sigue.
    guarda.current = setTimeout(() => acabar(false), (voz.segundos + 15) * 1000);
    void audio.play().catch(() => acabar(false));
  }, []);
  const sonarSiguiente = useCallback(() => {
    if (!altavoz.current || sonando.current) return;
    const siguiente = cola.current.shift();
    if (siguiente) poner(siguiente);
    else setHabla(null);
  }, [poner]);
  const sonarSiguienteRef = useRef(sonarSiguiente);
  sonarSiguienteRef.current = sonarSiguiente;
  const callar = useCallback(() => {
    sonando.current = null;
    if (guarda.current) clearTimeout(guarda.current);
    altavoz.current?.pause();
  }, []);

  // De una en una, y cada voz una sola vez: con poca cobertura, dos preguntas a la vez traían la misma.
  const mirando = useRef(false);
  const puestas = useRef(new Set<string>());
  const viva = useRef(false);
  // Lo primero que llega tras encender es lo de antes. Si se enciende sin cobertura, «lo primero» es lo que llegue luego.
  const cargada = useRef(false);
  const mirar = useCallback(
    async (callada = false) => {
      if (mirando.current) return;
      mirando.current = true;
      try {
        const desde = ultimo.current ? `&desde=${encodeURIComponent(ultimo.current)}` : "";
        const respuesta = await fetch(`/c/${slug}/chat/mensajes?canal=salida&sobre=${salidaId}${desde}`, { cache: "no-store" });
        if (!respuesta.ok) return;
        const primera = callada || !cargada.current;
        const { mensajes } = (await respuesta.json()) as { mensajes: Mensaje[] };
        cargada.current = true;
        if (mensajes.length) ultimo.current = mensajes[mensajes.length - 1]!.creado_en;
        // Del más antiguo al más nuevo (como llegan).
        const voces: Escuchado[] = mensajes
          .filter((m) => m.audio_ruta && !ocultosRef.current.includes(m.autor_id))
          .map((m) => ({
            id: m.id,
            autor: m.autor_id,
            quien: m.autor_id === yo ? "Tú" : nombreVisible(m.perfiles),
            url: urlDeFoto(m.audio_ruta)!,
            segundos: Math.round((m.audio_ms ?? 0) / 1000),
          }));
        if (!voces.length) return;
        const nuevosPrimero = [...voces].reverse();
        setUltimos((antes) => [...nuevosPrimero, ...antes].filter((v, i, todos) => todos.findIndex((o) => o.id === v.id) === i).slice(0, 6));
        // Al encender, lo de antes no suena: solo lo que llega a partir de ahora (y lo mío nunca).
        if (!primera) {
          if (!viva.current) return;
          const nuevas = voces.filter((v) => v.autor !== yo && !puestas.current.has(v.id));
          for (const v of nuevas) puestas.current.add(v.id);
          cola.current.push(...nuevas);
          sonarSiguiente();
        }
      } catch {
        // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
      } finally {
        mirando.current = false;
      }
    },
    [slug, salidaId, yo, sonarSiguiente],
  );

  const noApagar = useCallback(async () => {
    try {
      const candado = (await navigator.wakeLock?.request("screen")) ?? null;
      if (!viva.current) return void candado?.release().catch(() => undefined);
      pantalla.current = candado;
    } catch {
      // El móvil no lo permite: la radio sigue mientras la pantalla esté encendida.
    }
  }, []);

  function encender() {
    // El primer sonido tiene que salir de un toque: así el móvil deja sonar los siguientes sin tocar nada.
    const audio = altavoz.current ?? new Audio();
    altavoz.current = audio;
    audio.onended = null;
    audio.onerror = null;
    audio.src = SILENCIO;
    void audio.play().catch(() => undefined);
    setAviso(null);
    viva.current = true;
    cargada.current = false;
    setEncendida(true);
    medir("radio_encender");
    void noApagar();
    void mirar();
  }

  function apagar() {
    viva.current = false;
    setEncendida(false);
    cola.current = [];
    callar();
    setHabla(null);
    void pantalla.current?.release().catch(() => undefined);
    pantalla.current = null;
  }

  useEffect(() => {
    if (!encendida) return;
    const reloj = setInterval(() => document.visibilityState === "visible" && void mirar(), CADA_CUANTO_ESCUCHO);
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      void noApagar();
      void mirar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [encendida, mirar, noApagar]);

  // Al salir de la pantalla, se apaga todo (micrófono incluido).
  useEffect(
    () => {
      montada.current = true;
      return () => {
        viva.current = false;
        montada.current = false;
        // Lo que se estaba grabando no se manda a medias.
        if (grabadora.current) grabadora.current.onstop = null;
        grabadora.current?.stream.getTracks().forEach((t) => t.stop());
        callar();
        void pantalla.current?.release().catch(() => undefined);
      };
    },
    [callar],
  );

  // ---------- Hablar ----------

  const mandar = useCallback(
    async (audio: Blob, ms: number) => {
      if (ms < 400) return setAviso("Mantén pulsado el botón mientras hablas (o tócalo una vez para empezar y otra para mandar).");
      setEnviando(true);
      const datos = new FormData();
      datos.set("audio", new File([audio], "voz", { type: audio.type }));
      datos.set("ms", String(ms));
      try {
        const respuesta = await fetch(`/c/${slug}/salidas/${salidaId}/voz`, { method: "POST", body: datos });
        if (!respuesta.ok) {
          const { error } = (await respuesta.json().catch(() => ({}))) as { error?: string };
          setAviso(error ?? "No se ha podido mandar. Inténtalo otra vez.");
        } else {
          setAviso(null);
          medir("radio_hablar", `${Math.round(ms / 1000)} s`);
          // Con la radio puesta, lo que otro haya dicho a la vez también tiene que sonar.
          void mirar(!viva.current);
        }
      } catch {
        setAviso("Sin cobertura: no se ha podido mandar. Inténtalo otra vez.");
      } finally {
        setEnviando(false);
      }
    },
    [slug, salidaId, mirar],
  );

  const parar = useCallback(() => {
    if (tope.current) clearTimeout(tope.current);
    const actual = grabadora.current;
    if (actual && actual.state !== "inactive") actual.stop();
    setManosLibres(false);
  }, []);

  async function empezar() {
    if (pidiendo.current || (grabadora.current && grabadora.current.state !== "inactive")) return;
    const formato = formatoDeGrabacion();
    if (formato === null || !navigator.mediaDevices?.getUserMedia) {
      setManosLibres(false);
      return setAviso("Este móvil o navegador no deja grabar desde una web. Prueba con Chrome en Android o Safari en iPhone.");
    }
    let flujo: MediaStream;
    pidiendo.current = true;
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      setManosLibres(false);
      return setAviso("No has dado permiso para el micrófono. Dáselo a esta página en los ajustes del navegador y vuelve a probar.");
    } finally {
      pidiendo.current = false;
    }
    // Mientras el móvil abría el micrófono (permiso, Bluetooth) se ha soltado el botón o se ha salido: no se graba.
    if (!montada.current || !pulsado.current) return flujo.getTracks().forEach((t) => t.stop());
    const grabacion = formato ? new MediaRecorder(flujo, { mimeType: formato, audioBitsPerSecond: 32_000 }) : new MediaRecorder(flujo);
    trozos.current = [];
    grabacion.ondataavailable = (e) => {
      if (e.data.size) trozos.current.push(e.data);
    };
    grabacion.onstop = () => {
      flujo.getTracks().forEach((t) => t.stop());
      grabadora.current = null;
      setGrabando(false);
      const ms = Math.min(Date.now() - inicio.current, MAXIMO_MS);
      const tipo = (grabacion.mimeType || formato || "audio/webm").split(";")[0]!;
      void mandar(new Blob(trozos.current, { type: tipo }), ms);
    };
    grabadora.current = grabacion;
    inicio.current = Date.now();
    grabacion.start();
    setGrabando(true);
    setAviso(null);
    // Como mucho 30 segundos: luego se manda solo.
    tope.current = setTimeout(parar, MAXIMO_MS);
  }

  // Mantener pulsado: al soltar se manda. Un toque corto deja grabando hasta el siguiente toque (con guantes).
  const pulsadoEn = useRef(0);
  const pulsado = useRef(false);
  const pidiendo = useRef(false);
  const montada = useRef(true);
  function alPulsar(e: React.PointerEvent) {
    e.preventDefault();
    if (manosLibres) return parar();
    pulsadoEn.current = Date.now();
    pulsado.current = true;
    void empezar();
  }
  function conTeclado() {
    if (manosLibres) return parar();
    pulsado.current = true;
    setManosLibres(true);
    void empezar();
  }
  function alSoltar() {
    if (manosLibres) return;
    // Un toque corto deja grabando hasta el siguiente, aunque el micrófono aún se esté abriendo.
    if (Date.now() - pulsadoEn.current < TOQUE_CORTO_MS) return setManosLibres(true);
    pulsado.current = false;
    if (!grabadora.current) return;
    parar();
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/[0.06] p-4">
      {/* Dentro de la app de Android: la radio sigue con el móvil bloqueado. */}
      <RadioEnLaApp salidaId={salidaId} />
      <p className="text-sm text-muted-foreground">
        Conecta el móvil al intercomunicador del casco, ponlo en el soporte y pulsa «Escuchar los mensajes»: lo que digan los demás te sonará solo. Para
        hablar, mantén pulsado el botón (o tócalo una vez para empezar y otra para mandar).
      </p>

      <button
        type="button"
        onPointerDown={alPulsar}
        onPointerUp={alSoltar}
        // Con teclado o lector de pantalla no hay «mantener pulsado»: un toque empieza y otro manda.
        onClick={(e) => e.detail === 0 && conTeclado()}
        onPointerCancel={() => {
          if (manosLibres) return;
          // Aunque el micrófono aún se esté abriendo: si no, se quedaba grabando sin que nadie tocara el botón.
          pulsado.current = false;
          if (grabadora.current) parar();
        }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={enviando}
        aria-label={grabando ? "Grabando: suelta para mandar" : "Mantén pulsado para hablar"}
        className={cn(
          "flex h-40 w-full touch-none flex-col items-center justify-center gap-2 rounded-3xl text-xl font-black select-none disabled:opacity-60",
          grabando ? "animate-pulse bg-destructive text-white" : "brillo bg-primary text-primary-foreground",
        )}
      >
        {enviando ? <LoaderCircle className="size-12 animate-spin" /> : <Mic className="size-12" />}
        {enviando ? "Mandando…" : grabando ? (manosLibres ? "Grabando… toca para mandar" : "Grabando… suelta para mandar") : "Mantén pulsado para hablar"}
      </button>

      {encendida ? (
        <Button type="button" variant="outline" size="lg" onClick={apagar}>
          <Radio />
          {habla ? `Habla ${habla}…` : "Escuchando · Dejar de escuchar"}
        </Button>
      ) : (
        <Button type="button" variant="outline" size="lg" onClick={encender}>
          <RadioTower />
          Escuchar los mensajes
        </Button>
      )}

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}

      {ultimos.length ? (
        <ul aria-label="Últimos mensajes de voz" className="flex flex-col gap-1.5">
          {ultimos.map((v) => (
            <li key={v.id} className="flex items-center gap-2 text-sm">
              <button
                type="button"
                onClick={() => {
                  altavoz.current ??= new Audio();
                  poner(v);
                }}
                aria-label={`Escuchar el mensaje de ${v.quien}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-full border hover:bg-muted"
              >
                <Volume2 className="size-5" />
              </button>
              <span className="font-semibold">{v.quien}</span>
              <span className="text-muted-foreground">{v.segundos} s</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
