"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPinCheck, Moon, Navigation, Phone } from "lucide-react";
import { SinLaApp } from "@/components/sin-la-app";
import { useDialogo } from "@/lib/dialogo";
import { refrescarConRed } from "@/lib/refrescar";

/** «1 h 12 min», o «Sale en 25 min» si aún no es la hora. */
function transcurrido(fecha: string, ahora: number) {
  const min = Math.floor((ahora - new Date(fecha).getTime()) / 60_000);
  if (min < 0) return `Sale en ${-min < 60 ? `${-min} min` : `${Math.floor(-min / 60)} h ${-min % 60} min`}`;
  return `En ruta · ${min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`}`;
}

/** Que la pantalla no se apague mientras el modo esté abierto (si el móvil lo deja; si no, nada). */
function usePantallaEncendida() {
  useEffect(() => {
    let candado: WakeLockSentinel | null = null;
    let vivo = true;
    async function pedir() {
      try {
        const nuevo = (await navigator.wakeLock?.request("screen")) ?? null;
        if (vivo) candado = nuevo;
        else void nuevo?.release();
      } catch {
        // Sin batería suficiente, sin permiso o un navegador que no lo tiene: la pantalla se apaga como siempre.
      }
    }
    // Al volver a la pestaña el móvil suelta el candado: se pide otra vez.
    const alVolver = () => {
      if (document.visibilityState === "visible") void pedir();
    };
    void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", alVolver);
      void candado?.release().catch(() => {});
    };
  }, []);
}

type Props = {
  ficha: string;
  titulo: string;
  fecha: string;
  /** «Estoy aquí» (o lo que toque: ya has llegado, o ya no se puede marcar). */
  llegada: ReactNode;
  /** «Pedir parada», si quien mira puede escribir en las dudas de la salida. */
  parada: ReactNode | null;
  /** «Tengo un problema en ruta» (avisar con la ubicación, WhatsApp, 112). */
  problema: ReactNode | null;
  /** Llamar a quien lleva la ruta: solo si la base de datos deja ver su teléfono. */
  llamar: { nombre: string; enlace: string; quien: string } | null;
  /** El directo: la ruta y dónde va cada uno. */
  mapa: ReactNode;
  /** Para quien lleva la salida o cierra: el aviso de quien se queda atrás, arriba, tanto en los botones como en el mapa. */
  vigilar?: ReactNode | null;
  /** Pone al día la hoja para ir sin cobertura (no pinta nada). */
  sinCobertura?: ReactNode;
};

/**
 * Modo en ruta: la salida a pantalla completa, con cuatro botones enormes que se aciertan con guantes y el móvil en
 * el soporte del manillar. Todo lo que hacen ya existía en la ficha («Estoy aquí», «Pedir parada», el directo): aquí
 * solo cambia el tamaño. La pantalla no se apaga y cada toque vibra un poco para saber que ha entrado.
 */
export function ModoEnRuta({ ficha, titulo, fecha, llegada, parada, problema, llamar, mapa, vigilar = null, sinCobertura = null }: Props) {
  const router = useRouter();
  const [ahora, setAhora] = useState(() => Date.now());
  const [verMapa, setVerMapa] = useState(false);
  // El directo se monta la primera vez que se abre el mapa (con su hueco ya a la vista) y luego se queda montado.
  const [mapaAbierto, setMapaAbierto] = useState(false);
  // Modo bolsillo (v0.65.0): la pantalla en negro pero encendida. Bloqueado, el móvil deja de dar la posición a la web;
  // así sigue mandándola (y vibrando si alguien se queda atrás) gastando muy poca batería.
  const [bolsillo, setBolsillo] = useState(false);
  usePantallaEncendida();
  const caja = useDialogo();

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    // Cada dos minutos se pregunta otra vez: cuando la salida termina (o ya estás en casa), se vuelve sola a la ficha.
    const mirar = setInterval(() => void refrescarConRed(router), 120_000);
    return () => {
      clearInterval(reloj);
      clearInterval(mirar);
    };
  }, [router]);

  // Un toque corto en cada botón: con guantes no se nota si ha entrado.
  function vibrar(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest("button, a")) navigator.vibrate?.(15);
  }

  // Al enseñar el mapa, el plano tiene que medir su hueco (estaba escondido).
  useEffect(() => {
    if (verMapa) requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }, [verMapa]);

  const losa = "flex min-h-32 w-full items-center justify-center gap-3 rounded-3xl border-[3px] border-foreground bg-background px-3 text-2xl font-black leading-tight";

  return (
    <div
      ref={caja}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Modo en ruta: ${titulo}`}
      onClickCapture={vibrar}
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-background text-foreground outline-none"
    >
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-lg font-bold text-exito" aria-live="polite" suppressHydrationWarning>
            <span className="size-3 shrink-0 rounded-full bg-exito" aria-hidden="true" />
            {transcurrido(fecha, ahora)}
          </p>
          {verMapa ? (
            <button type="button" onClick={() => setVerMapa(false)} className="flex h-14 items-center gap-2 rounded-2xl border-[3px] border-foreground px-4 text-lg font-black">
              <ArrowLeft className="size-6" />
              Botones
            </button>
          ) : (
            <Link href={ficha} replace className="flex h-14 items-center rounded-2xl border-[3px] border-foreground px-5 text-lg font-black">
              Terminar
            </Link>
          )}
        </div>
        {/* Con el mapa abierto, el título se va: el hueco es para el plano. */}
        <h1 className={verMapa ? "sr-only" : "text-3xl leading-tight font-black text-balance"}>{titulo}</h1>

        {vigilar}
        {sinCobertura}

        {/* El directo se queda montado aunque no se vea: así, si compartes tu ubicación, se sigue mandando al volver a los botones. */}
        {mapaAbierto ? <div className={verMapa ? "flex flex-col gap-3" : "hidden"}>{mapa}</div> : null}
        {verMapa ? null : (
          <div className="grid gap-3">
            {llegada}
            {parada || llamar ? (
              <div className={`grid gap-3 ${parada && llamar ? "grid-cols-2" : ""}`}>
                {parada}
                {llamar ? (
                  <a href={llamar.enlace} className={`${losa} flex-col gap-2`}>
                    <Phone className="size-10" />
                    <span className="flex flex-col">
                      {llamar.quien}
                      <span className="text-lg font-bold text-foreground/80">{llamar.nombre}</span>
                    </span>
                  </a>
                ) : null}
              </div>
            ) : null}
            <button type="button" onClick={() => {
                setMapaAbierto(true);
                setVerMapa(true);
              }} className={losa}>
              <Navigation className="size-10 shrink-0" />
              Ver el mapa
            </button>
            {problema}
            <button
              type="button"
              onClick={() => {
                setMapaAbierto(true);
                setBolsillo(true);
              }}
              className="flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl border-[3px] border-foreground/40 px-3 text-xl font-black"
            >
              <Moon className="size-7 shrink-0" />
              Pantalla negra para el bolsillo
            </button>
            {/* Sin la app de Android, con el móvil bloqueado no se manda la ubicación: se dice aquí, donde se rueda. */}
            <SinLaApp para="ubicacion" slug={ficha.split("/")[2]} />
          </div>
        )}
      </div>
      {bolsillo ? <Bolsillo alSalir={() => setBolsillo(false)} /> : null}
    </div>
  );
}

/**
 * La pantalla en negro (en los móviles con pantalla OLED, apagada de verdad píxel a píxel) sin bloquear el móvil. Se
 * sale manteniendo el dedo un segundo, para que no se quite sola dentro del bolsillo.
 */
function Bolsillo({ alSalir }: { alSalir: () => void }) {
  const [pulsando, setPulsando] = useState(false);
  const caja = useDialogo(alSalir);
  useEffect(() => {
    if (!pulsando) return;
    const reloj = setTimeout(() => {
      navigator.vibrate?.(30);
      alSalir();
    }, 1000);
    return () => clearTimeout(reloj);
  }, [pulsando, alSalir]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pantalla negra para el bolsillo"
      onPointerDown={() => setPulsando(true)}
      onPointerUp={() => setPulsando(false)}
      onPointerLeave={() => setPulsando(false)}
      onPointerCancel={() => setPulsando(false)}
      onKeyDown={(e) => e.key === "Enter" && alSalir()}
      tabIndex={-1}
      ref={caja}
      className="fixed inset-0 z-50 flex touch-none items-end justify-center bg-black p-6 outline-none pb-[max(2rem,env(safe-area-inset-bottom))] select-none"
    >
      <p className="max-w-xs text-center text-base leading-snug text-[#8a8a8a]">
        Sigues en la salida: si compartes tu ubicación, se sigue mandando. No bloquees el móvil. <strong className="font-bold">Mantén el dedo para volver.</strong>
      </p>
    </div>
  );
}

/** Lo que sale en el sitio de «Estoy aquí» cuando ya está marcado o ya no toca. */
export function LlegadaHecha({ texto }: { texto: string }) {
  return (
    <p className="flex min-h-24 items-center justify-center gap-3 rounded-3xl border-[3px] border-exito px-4 text-center text-2xl font-black text-exito">
      <MapPinCheck className="size-9 shrink-0" />
      {texto}
    </p>
  );
}
