"use client";

import { useEffect, useRef, useState } from "react";
import { Campo, Input } from "@/components/ui/input";
import { appDelEnlace, enlaceQueSeTrae, type RutaDeEnlace, type SitioCerca, type SitioDeEnlace } from "@/lib/enlace-de-ruta";
import { leerCoordenadas, type Punto } from "@/lib/gpx";

export const SOLO_CERCA = "Google no dice el punto exacto en ese enlace. Te hemos llevado cerca: toca el sitio en el mapa.";

/**
 * Un sitio pegado: sus coordenadas, o el enlace de Google Maps que se manda por WhatsApp. Al leerlo, `alLeer` con el punto
 * y, si el enlace lo trae, su nombre.
 */
export function PegarSitio({
  id,
  etiqueta = "O pega las coordenadas o un enlace",
  autoFocus,
  punto,
  alLeer,
  alAcercar,
  alMirar,
}: {
  id: string;
  etiqueta?: string;
  autoFocus?: boolean;
  /** El que hay puesto: si cambia mientras se mira el enlace, manda el que se ha marcado. */
  punto: Punto | null;
  alLeer: (punto: Punto, nombre: string | null) => void;
  /** Google no trae el punto exacto: solo lleva el mapa allí. */
  alAcercar: (cerca: Punto, nombre: string | null) => void;
  /** Si está, es quien lo usa el que no deja guardar mientras se mira (este campo puede estar escondido). */
  alMirar?: (mirando: boolean) => void;
}) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [mirando, setMirando] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const alLeerAhora = useRef({ alLeer, alAcercar });
  alLeerAhora.current = { alLeer, alAcercar };
  const puntoAhora = useRef(punto);
  puntoAhora.current = punto;
  const enlace = enlaceQueSeTrae(texto);

  useEffect(() => {
    if (!enlace) return;
    if (appDelEnlace(enlace) !== "Google Maps") return setAviso("Ese enlace es de una ruta, no de un sitio.");
    // Sin AbortSignal.any: los iPhone algo viejos no lo tienen.
    const corte = new AbortController();
    let vivo = true;
    const deAntes = puntoAhora.current;
    const tope = setTimeout(() => corte.abort(), 15_000);
    setMirando(true);
    const reloj = setTimeout(async () => {
      try {
        const r = await fetch(`/api/enlace-de-ruta?enlace=${encodeURIComponent(enlace)}`, { signal: corte.signal });
        const leido = (await r.json()) as (SitioDeEnlace | SitioCerca | RutaDeEnlace) & { error?: string };
        if (!vivo) return;
        if (puntoAhora.current !== deAntes) setAviso("Has marcado otro sitio mientras lo mirábamos: se queda ese.");
        else if (r.ok && "sitio" in leido) alLeerAhora.current.alLeer(leido.sitio, leido.nombre);
        else if (r.ok && "cerca" in leido) {
          alLeerAhora.current.alAcercar(leido.cerca, leido.nombre);
          setAviso(SOLO_CERCA);
        }
        else setAviso(r.ok ? "Ese enlace es de una ruta, no de un sitio." : r.status === 422 ? "Ese enlace no dice dónde está el sitio. En Google Maps, mantén pulsado el sitio y copia sus coordenadas." : (leido.error ?? "No hemos podido mirarlo."));
      } catch {
        if (vivo) setAviso("No hemos podido mirar ese enlace. Prueba en un momento.");
      } finally {
        clearTimeout(tope);
        if (vivo) setMirando(false);
      }
    }, 400);
    return () => {
      vivo = false;
      clearTimeout(reloj);
      clearTimeout(tope);
      corte.abort();
      setMirando(false);
    };
  }, [enlace]);

  // Si se guardara ahora, el sitio pegado no iría.
  const avisar = useRef(alMirar);
  avisar.current = alMirar;
  useEffect(() => (avisar.current ? avisar.current(mirando) : campo.current?.setCustomValidity(mirando ? "Espera un momento: estamos mirando dónde está ese sitio." : "")), [mirando]);

  return (
    <Campo etiqueta={etiqueta} htmlFor={id} ayuda="Como salen al mantener pulsado un sitio en Google Maps (36.8381, -2.4597), o el enlace de Google Maps que te hayan mandado.">
      <Input
        ref={campo}
        id={id}
        inputMode="text"
        placeholder="36.8381, -2.4597"
        maxLength={4000}
        value={texto}
        autoFocus={autoFocus}
        onChange={(e) => {
          setTexto(e.target.value);
          setAviso(null);
          const leidas = leerCoordenadas(e.target.value);
          if (leidas) alLeer(leidas, null);
        }}
      />
      <p role="status" className={mirando || aviso ? "mt-1.5 text-sm font-semibold" : "sr-only"}>
        {mirando ? "Mirando dónde está…" : aviso}
      </p>
    </Campo>
  );
}
