"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, LocateFixed, LocateOff, Navigation, UserRound, Users, X } from "lucide-react";
import { AvisoDeRezagados, type Vigilar } from "@/components/aviso-de-rezagados";
import { Avatar } from "@/components/avatar";
import { Mapa } from "@/components/mapa";
import { MovilBloqueado } from "@/components/movil-bloqueado";
import type { AvisoEnMapa } from "@/lib/peligros";
import { Button } from "@/components/ui/button";
import { compartirUbicacion, dejarDeCompartirUbicacion } from "@/lib/acciones";
import { APK_CON_UBICACION, numeroDeLaApp } from "@/lib/apk";
import { urlDeFoto } from "@/lib/fotos";
import { medir } from "@/lib/medir";
import { ahoraDelServidor, ponerEnHora } from "@/lib/reloj";
import { enlacesParaLlegar, kilometros, type Punto } from "@/lib/gpx";

export type Persona = { usuario_id: string; nombre: string; foto: string | null; moto: string | null; lat: number; lon: number; actualizada_en: string };

type Props = {
  slug: string;
  salidaId: string;
  /** Id de quien mira, para distinguirse en el mapa. */
  yo: string;
  /** Está apuntado a la salida: puede compartir su ubicación. */
  puedoCompartir: boolean;
  /** Iría a la salida pero el club no tiene el plan al día (desde mayo de 2027): se explica en vez del botón. */
  sinPlan?: boolean;
  punto: Punto | null;
  ruta: Punto[] | null;
  /**
   * Para quien lleva la salida y quien cierra: avisa encima del mapa (y con una vibración) de quien se queda sin señal
   * o lejos de quien abre. `guia` es quien abre; `grupo`, el enlace a «El grupo en ruta» si lo puede abrir.
   */
  vigilar?: Vigilar | null;
  /** Avisos de peligro de los socios cerca de la ruta. */
  avisos?: AvisoEnMapa[];
  /** El nombre de la salida, para el aviso fijo de la app de Android cuando comparte con el móvil bloqueado. */
  titulo?: string;
  /** Alto del mapa (en «Modo en ruta», casi toda la pantalla). */
  alto?: string;
};

// Casi en directo: tu posición sale cada 15 segundos y el mapa mira las de los demás cada 10.
const CADA_CUANTO_ENVIO = 15_000;
const CADA_CUANTO_MIRO = 10_000;
/** Compartiendo y sin que salga ninguna posición en este rato: se avisa. */
const SIN_SALIR_MS = 90_000;
/** Sin señal desde hace más de esto, se pinta en gris (se ha quedado sin cobertura, ha cerrado la app o se ha perdido). */
const SIN_SENAL_MS = 5 * 60_000;
const sinSenal = (iso: string) => ahoraDelServidor() - new Date(iso).getTime() > SIN_SENAL_MS;
/** «Ha dejado de compartir» se deja a la vista este rato y luego se quita, para no llenar la lista. */
const SE_FUE_MS = 60 * 60_000;

/** Quien ha dejado de compartir a propósito, visto desde esta pantalla: su nombre y cuándo se notó. */
type SeFue = { usuario_id: string; nombre: string; en: string };

/**
 * Quién ha dejado de compartir entre una vuelta y la siguiente (idea del foro del 10/12/2026: que parar a propósito
 * no parezca una incidencia). Solo cuenta quien desaparece con la señal todavía fresca: al dejar de compartir (o con
 * «Ya estoy en casa») su posición se borra al momento. Quien se queda sin cobertura no desaparece, se queda en gris.
 */
export function quienesSeFueron(antes: Persona[], ahora: Persona[], yo: string, previos: SeFue[], ahoraMs = Date.now()): SeFue[] {
  const siguen = new Set(ahora.map((p) => p.usuario_id));
  const idos = antes
    .filter((p) => p.usuario_id !== yo && !siguen.has(p.usuario_id) && ahoraMs - new Date(p.actualizada_en).getTime() <= SIN_SENAL_MS)
    .map((p) => ({ usuario_id: p.usuario_id, nombre: p.nombre, en: new Date(ahoraMs).toISOString() }));
  const nuevos = new Set(idos.map((p) => p.usuario_id));
  return [
    ...idos,
    ...previos.filter((p) => !siguen.has(p.usuario_id) && !nuevos.has(p.usuario_id) && ahoraMs - new Date(p.en).getTime() < SE_FUE_MS),
  ];
}

/** Distancia en línea recta, para decir «a 2,3 km de ti». */
function distancia(a: Punto, b: Punto) {
  const km = kilometros([a, b]);
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString("es-ES", { maximumFractionDigits: 1 })} km`;
}

function hace(iso: string) {
  const minutos = Math.round((ahoraDelServidor() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return "ahora mismo";
  if (minutos < 60) return `hace ${minutos} min`;
  return `hace ${Math.floor(minutos / 60)} h ${minutos % 60} min`;
}

/**
 * Por dónde va cada uno durante la salida. Quien quiere pulsa «Compartir mi ubicación»: el móvil pide permiso y,
 * mientras esta pantalla siga abierta, manda la posición cada minuto. Una web no puede seguir mandándola con
 * la app cerrada o el móvil bloqueado, así que se pide al móvil que no apague la pantalla mientras se comparte.
 */
/** Recordar en esta pestaña que se está compartiendo. En el modo privado de algunos iPhone falla: se ignora. */
function recordar(clave: string, si: boolean) {
  try {
    if (si) sessionStorage.setItem(clave, "1");
    else sessionStorage.removeItem(clave);
  } catch {
    // Sin almacenamiento: solo no se recordará al volver a la pantalla.
  }
}

export function EnDirecto({ slug, salidaId, yo, puedoCompartir, sinPlan = false, punto, ruta, vigilar = null, avisos, alto = "h-96" }: Props) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const antes = useRef<Persona[]>([]);
  const [seFueron, setSeFueron] = useState<SeFue[]>([]);
  // Cuándo llegaron las posiciones: con eso se cuentan los minutos sin señal.
  const [vistasEn, setVistasEn] = useState(0);
  // A quién se ha tocado (su tarjeta) y el encuadre pedido con «Centrar en mí» / «Ver a todos».
  const [elegido, setElegido] = useState<string | null>(null);
  const [vista, setVista] = useState<{ puntos: Punto[]; ts: number } | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  // La app de Android la manda ella sola con el móvil bloqueado (components/movil-bloqueado.tsx).
  const [laApp, setLaApp] = useState(false);
  // Dentro de la app de Android que sabe hacerlo, «Compartir mi ubicación» lo hace ella (sigue con el móvil bloqueado).
  const [conLaApp, setConLaApp] = useState(false);
  useEffect(() => setConLaApp((numeroDeLaApp() ?? 0) >= APK_CON_UBICACION), []);
  const [aviso, setAviso] = useState<string | null>(null);
  const vigilancia = useRef<number | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  const ultima = useRef<Punto | null>(null);
  // Cuándo la dio el GPS, con el reloj de este móvil: una de hace más de 2 minutos no se manda como si fuera de ahora.
  // No vale la hora que trae la posición: si el reloj va adelantado, todas parecían viejas y no se mandaba ninguna.
  const cuando = useRef(0);
  const pantalla = useRef<WakeLockSentinel | null>(null);
  const recordado = `jauria:en-directo:${salidaId}`;

  const mirar = useCallback(async () => {
    try {
      const respuesta = await fetch(`/c/${slug}/salidas/${salidaId}/ubicaciones`, { cache: "no-store" });
      if (respuesta.ok) {
        ponerEnHora(respuesta);
        const ahora = (await respuesta.json()) as Persona[];
        const previas = antes.current;
        antes.current = ahora;
        setSeFueron((previos) => quienesSeFueron(previas, ahora, yo, previos, ahoraDelServidor()));
        setPersonas(ahora);
        setVistasEn(ahoraDelServidor());
      }
    } catch {
      // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
    }
  }, [slug, salidaId, yo]);

  const noApagar = useCallback(async () => {
    try {
      const candado = (await navigator.wakeLock?.request("screen")) ?? null;
      // Si se ha parado mientras lo daba, se suelta: si no, la pantalla se quedaba encendida.
      if (vigilancia.current === null) return void candado?.release().catch(() => undefined);
      pantalla.current = candado;
    } catch {
      // El móvil no lo permite (ahorro de batería, navegador antiguo): se comparte igual mientras siga encendida.
    }
  }, []);

  const soltar = useCallback(() => {
    if (vigilancia.current !== null) navigator.geolocation.clearWatch(vigilancia.current);
    if (reloj.current) clearInterval(reloj.current);
    void pantalla.current?.release().catch(() => undefined);
    vigilancia.current = null;
    reloj.current = null;
    pantalla.current = null;
    ultima.current = null;
  }, []);

  const parar = useCallback(
    async (motivo?: string) => {
      soltar();
      recordar(recordado, false);
      setCompartiendo(false);
      if (motivo) setAviso(motivo);
      // Sin cobertura no pasa nada: la posición se borra sola a las pocas horas.
      await dejarDeCompartirUbicacion(salidaId).catch(() => null);
      void mirar();
    },
    [soltar, recordado, salidaId, mirar],
  );

  const mandando = useRef(false);
  // La última vez que salió de verdad: si pasa un minuto y medio sin salir ninguna, se dice (nadie te está viendo moverte).
  const mandadaEn = useRef(0);
  const [sinSalir, setSinSalir] = useState(false);
  const enviar = useCallback(async () => {
    if (document.visibilityState === "visible") setSinSalir(Date.now() - mandadaEn.current > SIN_SALIR_MS);
    if (mandando.current || !ultima.current || document.visibilityState !== "visible" || Date.now() - cuando.current > 2 * 60_000) return;
    // En un túnel o en el monte el envío falla: se deja pasar y se reintenta en el siguiente minuto.
    // De uno en uno: al salir del túnel no salen de golpe todos los que se quedaron esperando.
    mandando.current = true;
    const resultado = await compartirUbicacion(salidaId, ultima.current[0], ultima.current[1]).catch(() => null);
    mandando.current = false;
    if (!resultado) return;
    if (resultado.error) return void parar(resultado.error);
    mandadaEn.current = Date.now();
    setSinSalir(false);
    void mirar();
  }, [salidaId, parar, mirar]);

  const empezar = useCallback(() => {
    if (!("geolocation" in navigator)) return setAviso("Este móvil o navegador no deja compartir la ubicación.");
    if (vigilancia.current !== null) return;
    setAviso(null);
    setCompartiendo(true);
    mandadaEn.current = Date.now();
    setSinSalir(false);
    medir("ubicacion_compartir");
    recordar(recordado, true);
    vigilancia.current = navigator.geolocation.watchPosition(
      (posicion) => {
        const primera = !ultima.current;
        cuando.current = Date.now();
        setAviso(null);
        ultima.current = [Math.round(posicion.coords.latitude * 1e5) / 1e5, Math.round(posicion.coords.longitude * 1e5) / 1e5];
        if (primera) void enviar();
      },
      (error) => {
        // Sin permiso, se para. Un corte de señal (túnel, monte) no: el GPS sigue buscando.
        if (error.code === error.PERMISSION_DENIED) {
          void parar("No has dado permiso de ubicación. Dáselo a esta página en los ajustes del navegador y vuelve a pulsar.");
        } else {
          setAviso("Buscando señal de GPS… En cuanto la haya, se vuelve a mandar tu posición.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 60_000 },
    );
    reloj.current = setInterval(() => void enviar(), CADA_CUANTO_ENVIO);
    void noApagar();
  }, [recordado, enviar, parar, noApagar]);

  // Si la app de Android se pone a mandarla, la pantalla deja de hacerlo (sin borrar la posición: la sigue la app).
  const alCambiarLaApp = useCallback(
    (activa: boolean) => {
      setLaApp(activa);
      if (activa && vigilancia.current !== null) {
        soltar();
        recordar(recordado, false);
        setCompartiendo(false);
      }
      void mirar();
    },
    [soltar, recordado, mirar],
  );

  // Mira las posiciones al abrir, cada medio minuto y al volver a la pantalla (que es cuando hay que volver a pedir que no se apague).
  useEffect(() => {
    void mirar();
    const cada = setInterval(() => document.visibilityState === "visible" && void mirar(), CADA_CUANTO_MIRO);
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      void mirar();
      if (vigilancia.current !== null) void noApagar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(cada);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [mirar, noApagar]);

  // Si ya estaba compartiendo y ha recargado o vuelto a esta pantalla, sigue sin tener que pulsar otra vez.
  useEffect(() => {
    let estabaCompartiendo = false;
    try {
      estabaCompartiendo = Boolean(sessionStorage.getItem(recordado));
    } catch {
      // Sin almacenamiento (modo privado): empieza parado.
    }
    if (puedoCompartir && estabaCompartiendo) empezar();
    // Al irse a otra pantalla de la app, se deja de compartir y se borra la posición (al recargar no pasa por aquí).
    return () => {
      const estaba = vigilancia.current !== null;
      soltar();
      if (estaba) {
        recordar(recordado, false);
        void dejarDeCompartirUbicacion(salidaId).catch(() => null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sin cobertura no llega nada nuevo, pero el tiempo pasa: «ahora mismo» tiene que envejecer.
  const [pulso, setPulso] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPulso((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  // El mapa solo se repinta cuando cambia alguien (o a quién se ha tocado), no en cada vuelta de la pantalla.
  const enElMapa = useMemo(
    () =>
      personas.map((p) => ({
        id: p.usuario_id,
        nombre: p.nombre,
        lat: p.lat,
        lon: p.lon,
        foto: urlDeFoto(p.foto, "pequena"),
        yo: p.usuario_id === yo,
        apagado: sinSenal(p.actualizada_en),
        elegido: p.usuario_id === elegido,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pulso`: para que se apague quien se queda sin señal.
    [personas, yo, elegido, pulso],
  );
  const yoEnElMapa = personas.find((p) => p.usuario_id === yo);
  const miPunto: Punto | null = yoEnElMapa ? [yoEnElMapa.lat, yoEnElMapa.lon] : ultima.current;
  const persona = personas.find((p) => p.usuario_id === elegido) ?? null;

  return (
    <div className="flex flex-col gap-3">
      {vigilar ? (
        <AvisoDeRezagados
          personas={personas}
          vistasEn={vistasEn}
          yo={yo}
          vigilar={vigilar}
          alTocar={(p) => {
            medir("ubicacion_tocar_persona", "rezagado");
            setElegido(p.usuario_id);
            setVista({ puntos: [[p.lat, p.lon]], ts: Date.now() });
          }}
        />
      ) : null}
      <Mapa punto={punto} ruta={ruta} avisos={avisos} personas={enElMapa} alTocarPersona={(id) => {
          medir("ubicacion_tocar_persona", "mapa");
          setElegido(id);
        }} vista={vista} className={alto} />

      {personas.length ? (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="h-11" disabled={!miPunto} onClick={() => miPunto && setVista({ puntos: [miPunto], ts: Date.now() })}>
            <Crosshair />
            Centrar en mí
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => setVista({ puntos: [...personas.map((p) => [p.lat, p.lon] as Punto), ...(punto ? [punto] : [])], ts: Date.now() })}
          >
            <Users />
            Ver a todos
          </Button>
        </div>
      ) : null}

      {persona ? (
        // Quién es la persona tocada, cuándo dio señal, a qué distancia y cómo llegar hasta ella o ver su ficha (su teléfono).
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/50 bg-primary/[0.06] p-4">
          <div className="flex items-center gap-3">
            <Avatar nombre={persona.nombre} foto={persona.foto} className="size-14 text-lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold">
                {persona.nombre}
                {persona.usuario_id === yo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
              </p>
              {persona.moto ? <p className="truncate text-sm text-muted-foreground">{persona.moto}</p> : null}
              <p className={sinSenal(persona.actualizada_en) ? "text-sm font-semibold text-amber-300" : "text-sm text-muted-foreground"}>
                Señal {hace(persona.actualizada_en)}
                {miPunto && persona.usuario_id !== yo ? ` · a ${distancia(miPunto, [persona.lat, persona.lon])} de ti` : ""}
              </p>
            </div>
            <button type="button" onClick={() => setElegido(null)} aria-label="Cerrar" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted">
              <X className="size-5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild variant="outline" className="h-11">
              <Link href={`/c/${slug}/socios/${persona.usuario_id}`}>
                <UserRound />
                Ver su ficha
              </Link>
            </Button>
            {persona.usuario_id !== yo ? (
              <Button asChild className="h-11">
                <a href={enlacesParaLlegar([persona.lat, persona.lon]).google} target="_blank" rel="noreferrer">
                  <Navigation />
                  Ir hasta él
                </a>
              </Button>
            ) : null}
          </div>
          {persona.usuario_id !== yo ? (
            <p className="text-sm text-muted-foreground">
              Su teléfono sale en su ficha si lo enseña (y siempre a quien organiza). «Ir hasta él» abre Google Maps; también{" "}
              <a href={enlacesParaLlegar([persona.lat, persona.lon]).waze} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
                con Waze
              </a>
              .
            </p>
          ) : null}
        </div>
      ) : null}

      {puedoCompartir && !laApp && (!conLaApp || compartiendo) ? (
        compartiendo ? (
          <Button type="button" variant="outline" onClick={() => void parar()}>
            <LocateOff />
            Dejar de compartir mi ubicación
          </Button>
        ) : (
          <>
            <Button type="button" size="lg" onClick={empezar}>
              <LocateFixed />
              Compartir mi ubicación
            </Button>
            <p className="text-sm text-muted-foreground">Solo la ven quienes van a esta salida y quien la organiza. Se borra al dejar de compartir y, como mucho, a las 6 horas.</p>
          </>
        )
      ) : null}

      {sinPlan ? <p className="text-sm text-muted-foreground">Compartir la ubicación en directo va con el plan de Jauría. El mapa y la ruta, sí.</p> : null}
      {puedoCompartir ? <MovilBloqueado slug={slug} salidaId={salidaId} alCambiar={alCambiarLaApp} /> : null}

      {aviso ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
      {compartiendo && sinSalir ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          Tu posición no está saliendo (sin cobertura o sin GPS): los demás ven dónde estabas. En cuanto se pueda, sigue sola.
        </p>
      ) : compartiendo ? (
        <p role="status" className="border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
          Estás compartiendo tu ubicación. Se renueva cada 15 segundos mientras tengas esta pantalla abierta; si cierras la app o bloqueas el móvil, se para.
        </p>
      ) : null}

      {personas.length ? (
        <ul aria-label="Quién comparte su ubicación" className="divide-y rounded-xl border bg-card">
          {personas.map((p) => (
            <li key={p.usuario_id}>
              {/* Tocar a alguien lo centra en el mapa y abre su tarjeta. */}
              <button
                type="button"
                onClick={() => {
                  medir("ubicacion_tocar_persona", "lista");
                  setElegido(p.usuario_id);
                  setVista({ puntos: [[p.lat, p.lon]], ts: Date.now() });
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted"
              >
                <Avatar nombre={p.nombre} foto={p.foto} className={sinSenal(p.actualizada_en) ? "size-9 text-sm opacity-50 grayscale" : "size-9 text-sm"} />
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {p.nombre}
                  {p.usuario_id === yo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                </span>
                <span className={sinSenal(p.actualizada_en) ? "shrink-0 text-sm font-semibold text-amber-300" : "shrink-0 text-sm text-muted-foreground"}>
                  {hace(p.actualizada_en)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nadie está compartiendo su ubicación ahora mismo.</p>
      )}
      {seFueron.length ? (
        // Sin alarma ni vibración: es que ha parado él, no que se haya perdido.
        <ul aria-label="Han dejado de compartir" className="flex flex-col gap-1 text-sm text-muted-foreground">
          {seFueron.map((p) => (
            <li key={p.usuario_id}>
              {p.nombre} ha dejado de compartir ({hace(p.en)})
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-sm text-muted-foreground">Solo la ven quienes van a esta salida y quien la organiza. Al dejar de compartir, se borra.</p>
    </div>
  );
}
