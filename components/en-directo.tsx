"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LocateFixed, LocateOff } from "lucide-react";
import { Mapa } from "@/components/mapa";
import { Button } from "@/components/ui/button";
import { compartirUbicacion, dejarDeCompartirUbicacion } from "@/lib/acciones";
import type { Punto } from "@/lib/gpx";

export type Persona = { usuario_id: string; nombre: string; lat: number; lon: number; actualizada_en: string };

type Props = {
  slug: string;
  salidaId: string;
  /** Id de quien mira, para distinguirse en el mapa. */
  yo: string;
  /** Está apuntado a la salida: puede compartir su ubicación. */
  puedoCompartir: boolean;
  punto: Punto | null;
  ruta: Punto[] | null;
};

const CADA_CUANTO_ENVIO = 60_000;
const CADA_CUANTO_MIRO = 30_000;

function hace(iso: string) {
  const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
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

export function EnDirecto({ slug, salidaId, yo, puedoCompartir, punto, ruta }: Props) {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [compartiendo, setCompartiendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const vigilancia = useRef<number | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  const ultima = useRef<Punto | null>(null);
  // Cuándo dio el GPS esa posición: una de hace más de 2 minutos no se manda como si fuera de ahora.
  const cuando = useRef(0);
  const pantalla = useRef<WakeLockSentinel | null>(null);
  const recordado = `jauria:en-directo:${salidaId}`;

  const mirar = useCallback(async () => {
    try {
      const respuesta = await fetch(`/c/${slug}/salidas/${salidaId}/ubicaciones`, { cache: "no-store" });
      if (respuesta.ok) setPersonas((await respuesta.json()) as Persona[]);
    } catch {
      // Sin cobertura un momento: se vuelve a intentar en la siguiente vuelta.
    }
  }, [slug, salidaId]);

  const noApagar = useCallback(async () => {
    try {
      pantalla.current = (await navigator.wakeLock?.request("screen")) ?? null;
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

  const enviar = useCallback(async () => {
    if (!ultima.current || document.visibilityState !== "visible" || Date.now() - cuando.current > 2 * 60_000) return;
    // En un túnel o en el monte el envío falla: se deja pasar y se reintenta en el siguiente minuto.
    const resultado = await compartirUbicacion(salidaId, ultima.current[0], ultima.current[1]).catch(() => null);
    if (!resultado) return;
    if (resultado.error) return void parar(resultado.error);
    void mirar();
  }, [salidaId, parar, mirar]);

  const empezar = useCallback(() => {
    if (!("geolocation" in navigator)) return setAviso("Este móvil o navegador no deja compartir la ubicación.");
    if (vigilancia.current !== null) return;
    setAviso(null);
    setCompartiendo(true);
    recordar(recordado, true);
    vigilancia.current = navigator.geolocation.watchPosition(
      (posicion) => {
        const primera = !ultima.current;
        cuando.current = posicion.timestamp || Date.now();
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

  // El mapa solo se repinta cuando cambia alguien, no en cada vuelta de la pantalla.
  const enElMapa = useMemo(() => personas.map((p) => ({ nombre: p.nombre, lat: p.lat, lon: p.lon, yo: p.usuario_id === yo })), [personas, yo]);

  return (
    <div className="flex flex-col gap-3">
      <Mapa punto={punto} ruta={ruta} personas={enElMapa} />

      {puedoCompartir ? (
        compartiendo ? (
          <Button type="button" variant="outline" onClick={() => void parar()}>
            <LocateOff />
            Dejar de compartir mi ubicación
          </Button>
        ) : (
          <Button type="button" size="lg" onClick={empezar}>
            <LocateFixed />
            Compartir mi ubicación
          </Button>
        )
      ) : null}

      {aviso ? (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {aviso}
        </p>
      ) : null}
      {compartiendo ? (
        <p role="status" className="rounded-lg bg-exito/10 p-3 text-sm text-exito">
          Estás compartiendo tu ubicación. Se renueva cada minuto mientras tengas esta pantalla abierta; si cierras la app o bloqueas el móvil, se para.
        </p>
      ) : null}

      {personas.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {personas.map((p) => (
            <li key={p.usuario_id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="truncate font-semibold">
                {p.nombre}
                {p.usuario_id === yo ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground">{hace(p.actualizada_en)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Nadie está compartiendo su ubicación ahora mismo.</p>
      )}
      <p className="text-sm text-muted-foreground">Solo la ven quienes van a esta salida y quien la organiza. Al dejar de compartir, se borra.</p>
    </div>
  );
}
