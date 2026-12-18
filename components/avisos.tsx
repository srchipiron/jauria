"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { cuantosDe, textoDeAviso, tituloDeAviso, type Aviso } from "@/lib/avisos";
import { puedeRecibirAvisos, suscribirEsteMovil } from "@/lib/suscribir-avisos";
import type { TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const TODOS: Aviso["tipo"][] = ["general", "junta", "salida", "noticia", "comentarios", "salida_nueva", "cancelada", "cambiada", "solicitud", "altas", "hueco", "socio", "sin_punto", "sede", "falta", "normas", "version", "buzon", "buzon_respuesta"];
const Contexto = createContext<Aviso[]>([]);

/** Lo que hay sin ver en el club (vacío fuera de las pantallas del socio). */
export function useAvisos() {
  return useContext(Contexto);
}

type Props = {
  slug: string;
  /** Id del club: se manda al pedir los avisos para no buscarlo cada vez. */
  clubId: string;
  iniciales: Aviso[];
  /** Poner el número en el icono de la app instalada. */
  icono: boolean;
  /** Aviso en la pantalla del móvil cuando llega algo con la app abierta pero en segundo plano. */
  pantalla: boolean;
  /** Club o grupo de amigos: cambia el título de los avisos del chat. */
  tipo?: TipoClub;
  children: React.ReactNode;
};

/**
 * Mantiene al día los avisos: los vuelve a pedir al cambiar de pantalla (la pantalla abierta ya se ha marcado como
 * vista) y cada 30 segundos. Pone el número en el icono de la app y, si se ha pedido, avisa en la pantalla.
 * Con el aviso en pantalla encendido y permitido, apunta además el móvil a los avisos con la app cerrada (v0.65.0).
 */
export function ProveedorDeAvisos({ slug, clubId, iniciales, icono, pantalla, tipo, children }: Props) {
  const [avisos, setAvisos] = useState(iniciales);
  const [ajustes, setAjustes] = useState({ icono, pantalla });
  const ruta = usePathname();

  useEffect(() => setAvisos(iniciales), [iniciales]);
  useEffect(() => setAjustes({ icono, pantalla }), [icono, pantalla]);

  const pedir = useCallback(async () => {
    try {
      const respuesta = await fetch(`/c/${slug}/avisos/lista?club=${clubId}`, { cache: "no-store" });
      if (!respuesta.ok) return;
      const datos = (await respuesta.json()) as { avisos: Aviso[]; icono: boolean; pantalla: boolean };
      setAvisos(datos.avisos);
      setAjustes({ icono: datos.icono, pantalla: datos.pantalla });
    } catch {
      // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
    }
  }, [slug, clubId]);

  // También al abrir: el marco y la pantalla se preparan a la vez, así que lo que trae el marco puede contar como
  // sin ver la conversación que se acaba de abrir.
  useEffect(() => {
    void pedir();
  }, [ruta, pedir]);

  useEffect(() => {
    // Con el aviso en pantalla encendido se sigue preguntando en segundo plano (el navegador lo espacia).
    const reloj = setInterval(() => {
      if (ajustes.pantalla || document.visibilityState === "visible") void pedir();
    }, 30000);
    const alVolver = () => document.visibilityState === "visible" && void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [pedir, ajustes.pantalla]);

  // Una vez por visita: si el aviso en pantalla está encendido y permitido, el móvil queda apuntado a los avisos con
  // la app cerrada (y si en este móvil entra otra cuenta, pasan a ella).
  const apuntado = useRef(false);
  useEffect(() => {
    if (!ajustes.pantalla || apuntado.current) return;
    apuntado.current = true;
    void suscribirEsteMovil();
  }, [ajustes.pantalla]);

  const total = cuantosDe(avisos, TODOS);
  const anterior = useRef(total);
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (ajustes.icono && total > 0) void nav.setAppBadge?.(total).catch(() => {});
    else void nav.clearAppBadge?.().catch(() => {});

    if (ajustes.pantalla && total > anterior.current && document.visibilityState === "hidden" && avisos[0]) {
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(tituloDeAviso(avisos[0], tipo), { body: textoDeAviso(avisos[0]), icon: "/iconos/icono-192.png", tag: `club-${slug}` });
        }
      } catch {
        // Algunos móviles solo avisan con la app de las tiendas o con avisos push: no pasa nada.
      }
    }
    anterior.current = total;
  }, [total, avisos, ajustes, tipo, slug]);

  return <Contexto.Provider value={avisos}>{children}</Contexto.Provider>;
}

/** Numerito rojo encima de un icono. */
export function Contador({ n, className }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute -top-1.5 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[0.7rem] leading-none font-black text-white ring-2 ring-background",
        className,
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Campana de la cabecera: lleva a la lista de avisos y enseña cuántos hay. */
export function Campana({ slug }: { slug: string }) {
  const total = cuantosDe(useAvisos(), TODOS);
  return (
    <Link
      href={`/c/${slug}/avisos`}
      aria-label={total ? `Avisos: ${total} sin ver` : "Avisos"}
      // Solo la campana (nueva cara, 5/12/2026): es el icono que todo el mundo reconoce; el nombre lo dice `aria-label`.
      className="relative flex size-12 shrink-0 items-center justify-center rounded-xl text-foreground/80 hover:bg-tono/5 hover:text-foreground"
    >
      <Bell className="size-6" />
      <Contador n={total} className="top-1 right-0.5" />
    </Link>
  );
}

/** Pide permiso al móvil para avisar en la pantalla, y dice si ya lo tiene. */
export function PermisoDePantalla() {
  const [estado, setEstado] = useState<"pedir" | "si" | "no" | "imposible" | null>(null);
  useEffect(() => {
    if (!("Notification" in window) || !puedeRecibirAvisos()) setEstado("imposible");
    else setEstado(Notification.permission === "granted" ? "si" : Notification.permission === "denied" ? "no" : "pedir");
  }, []);

  if (estado === null) return null;
  if (estado === "si") return <p className="text-sm font-semibold text-exito">Este móvil ya deja avisar en la pantalla.</p>;
  if (estado === "no")
    return <p className="text-sm text-muted-foreground">Este móvil tiene bloqueados los avisos de Jauría. Se desbloquean en los ajustes del navegador o de la app.</p>;
  if (estado === "imposible")
    return <p className="text-sm text-muted-foreground">Este navegador no avisa en la pantalla. En el iPhone hace falta instalar la app primero («Cómo instalarla»).</p>;
  return (
    <button
      type="button"
      onClick={() =>
        void Notification.requestPermission().then((p) => {
          setEstado(p === "granted" ? "si" : p === "denied" ? "no" : "pedir");
          if (p === "granted") void suscribirEsteMovil();
        })
      }
      className="h-11 rounded-xl border border-primary px-4 text-sm font-bold text-primary hover:bg-primary/10"
    >
      Permitir avisos en este móvil
    </button>
  );
}
