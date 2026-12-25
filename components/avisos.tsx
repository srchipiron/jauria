"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BellRing, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { encenderAvisosDelMovil } from "@/lib/acciones";
import { cuantosDe, textoDeAviso, tituloDeAviso, type Aviso } from "@/lib/avisos";
import { intentar } from "@/lib/intentar";
import { anotar } from "@/lib/medir";
import { puedeRecibirAvisos, suscribirEsteMovil } from "@/lib/suscribir-avisos";
import type { TipoClub } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const TODOS: Aviso["tipo"][] = ["general", "junta", "salida", "noticia", "comentarios", "salida_nueva", "cancelada", "sin_abrir", "cambiada", "visita_cancelada", "visita_cambiada", "va_sin_cuenta", "solicitud", "altas", "hueco", "socio", "sin_punto", "sede", "falta", "normas", "version", "buzon", "buzon_respuesta", "anio", "abrir", "llegar"];
const Contexto = createContext<Aviso[]>([]);
const EnLaCampana = createContext(0);
/** Para encenderlos desde cualquier pantalla del club. */
const Ajustes = createContext<{ slug: string; pantalla: boolean; encendidos: () => void }>({ slug: "", pantalla: false, encendidos: () => undefined });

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

  // La campana y el icono de la app cuentan lo que ha llegado desde la última vez que abriste «Avisos» en este móvil:
  // con la lista ya mirada, el número se quedaba pegado. Los del menú (chat, salidas…) siguen hasta que abres cada cosa.
  const clave = `jauria:avisos-mirados:${clubId}`;
  const [mirado, setMirado] = useState(0);
  useEffect(() => {
    try {
      setMirado(Number(localStorage.getItem(clave) ?? 0));
    } catch {
      // Sin almacenamiento: cuenta todo, como antes.
    }
  }, [clave]);
  useEffect(() => {
    if (ruta !== `/c/${slug}/avisos` || !avisos.length) return;
    const hasta = Math.max(...avisos.map((a) => Date.parse(a.ultimo)));
    setMirado((antes) => Math.max(antes, hasta));
    try {
      if (hasta > Number(localStorage.getItem(clave) ?? 0)) localStorage.setItem(clave, String(hasta));
    } catch {
      // Sin almacenamiento: vale para esta visita.
    }
  }, [ruta, slug, avisos, clave]);
  const enLaCampana = cuantosDe(avisos.filter((a) => Date.parse(a.ultimo) > mirado), TODOS);

  const total = cuantosDe(avisos, TODOS);
  const anterior = useRef(total);
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (ajustes.icono && enLaCampana > 0) void nav.setAppBadge?.(enLaCampana).catch(() => {});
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
  }, [total, enLaCampana, avisos, ajustes, tipo, slug]);

  const encendidos = useCallback(() => setAjustes((a) => ({ ...a, pantalla: true })), []);
  const paraEncender = useMemo(() => ({ slug, pantalla: ajustes.pantalla, encendidos }), [slug, ajustes.pantalla, encendidos]);

  return (
    <Ajustes.Provider value={paraEncender}>
      <Contexto.Provider value={avisos}>
        <EnLaCampana.Provider value={enLaCampana}>{children}</EnLaCampana.Provider>
      </Contexto.Provider>
    </Ajustes.Provider>
  );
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
  const total = useContext(EnLaCampana);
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

type Permiso = "pedir" | "si" | "no" | "imposible" | null;

/**
 * Encender los avisos del móvil de un toque: el permiso, la casilla y apuntar el móvil. Eran tres pasos sueltos y, si
 * solo se daba el permiso, no llegaba nada: de 23 personas los tenía una (24/12/2026).
 */
function useEncenderAvisos(donde: string) {
  const { slug, pantalla, encendidos } = useContext(Ajustes);
  const [permiso, setPermiso] = useState<Permiso>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!puedeRecibirAvisos()) setPermiso("imposible");
    else setPermiso(Notification.permission === "granted" ? "si" : Notification.permission === "denied" ? "no" : "pedir");
  }, []);

  async function encender() {
    setError(null);
    setOcupado(true);
    try {
      // Lo primero, sin nada antes: el navegador solo deja preguntar justo al tocar.
      const dado = await Notification.requestPermission();
      anotar({ tipo: "accion", nombre: "avisos_movil", detalle: `${dado === "granted" ? "sí" : dado === "denied" ? "no" : "luego"} · ${donde}` });
      setPermiso(dado === "granted" ? "si" : dado === "denied" ? "no" : "pedir");
      if (dado !== "granted") return;
      const r = await intentar(() => encenderAvisosDelMovil(slug));
      if (r.error) return setError(r.error);
      // Si no se deja apuntar ahora, queda encendido y el proveedor lo repite en la próxima visita: aquí se dice.
      if (!(await suscribirEsteMovil())) setError("Queda encendido, pero ahora este móvil no se ha podido apuntar. La próxima vez que abras Jauría lo intento otra vez.");
      encendidos();
    } catch {
      setError("No ha podido ser. Prueba otra vez en un rato.");
    } finally {
      setOcupado(false);
    }
  }

  return { permiso, puestos: permiso === "si" && pantalla, encender, ocupado, error };
}

/** En «Avisos»: los enciende en este móvil, o dice por qué no se puede. */
export function PermisoDePantalla() {
  const { permiso, puestos, encender, ocupado, error } = useEncenderAvisos("avisos");
  if (permiso === null) return null;
  if (puestos && error) return <p role="alert" className="text-sm font-semibold">{error}</p>;
  if (puestos) return <p className="text-sm font-semibold text-exito">Este móvil ya te avisa, también con la app cerrada.</p>;
  if (permiso === "no")
    return <p className="text-sm text-muted-foreground">Este móvil tiene bloqueados los avisos de Jauría. Se desbloquean en los ajustes del navegador o de la app.</p>;
  if (permiso === "imposible")
    return <p className="text-sm text-muted-foreground">Este navegador no avisa en la pantalla. En el iPhone hace falta instalar la app primero («Cómo instalarla»).</p>;
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" size="lg" onClick={() => void encender()} disabled={ocupado} className="w-full">
        {ocupado ? <LoaderCircle className="animate-spin" /> : <BellRing />}
        Avisarme en este móvil
      </Button>
      {error ? <p role="alert" className="text-sm font-semibold text-destructive">{error}</p> : null}
    </div>
  );
}

const CLAVE_LUEGO = "jauria:avisos-luego";
const DIAS_SIN_PREGUNTAR = 30;

/**
 * «¿Te aviso en el móvil?», donde viene a cuento: al ir a una salida y en el inicio. Solo si este móvil puede y aún no
 * los tiene. Con «Ahora no» no vuelve a salir en 30 días en ningún sitio.
 */
export function AvisameEnElMovil({ donde, className }: { donde: "inicio" | "salida"; className?: string }) {
  const { permiso, puestos, encender, ocupado, error } = useEncenderAvisos(donde);
  const [luego, setLuego] = useState(true);
  const [reciente, setReciente] = useState(false);
  useEffect(() => {
    try {
      const cuando = Number(localStorage.getItem(CLAVE_LUEGO) ?? 0);
      setLuego(Date.now() - cuando < DIAS_SIN_PREGUNTAR * 86_400_000);
    } catch {
      setLuego(false);
    }
  }, []);

  if (reciente && puestos)
    return (
      <p role="status" className={cn("border-l-4 py-2 pl-4 font-semibold", error ? "border-primary" : "border-exito text-exito", className)}>
        {error ?? (ocupado ? "Un momento…" : "Hecho: te aviso en este móvil. Lo que no quieras se quita en la campana.")}
      </p>
    );
  if (luego || puestos || permiso === null || permiso === "no" || permiso === "imposible") return null;

  return (
    <section aria-label="Avisos en el móvil" className={cn("flex flex-col gap-3 rounded-xl border border-tono/15 bg-card p-4", className)}>
      <div>
        <h2 className="text-lg font-bold">¿Te aviso en el móvil?</h2>
        <p className="mt-1 text-foreground/85">
          {donde === "salida"
            ? "Si cambia el día, la hora o el sitio, si se cancela o si alguien escribe en las dudas. También con la app cerrada."
            : "Salidas nuevas, cambios y mensajes, también con la app cerrada."}
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={() => {
            setReciente(true);
            void encender();
          }}
          disabled={ocupado}
          className="flex-1"
        >
          {ocupado ? <LoaderCircle className="animate-spin" /> : <BellRing />}
          Sí, avísame
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            anotar({ tipo: "accion", nombre: "avisos_movil", detalle: `ahora no · ${donde}` });
            setLuego(true);
            try {
              localStorage.setItem(CLAVE_LUEGO, String(Date.now()));
            } catch {
              // Sin almacenamiento: vuelve a salir en la próxima visita.
            }
          }}
        >
          Ahora no
        </Button>
      </div>
      {error ? <p role="alert" className="text-sm font-semibold text-destructive">{error}</p> : null}
    </section>
  );
}
