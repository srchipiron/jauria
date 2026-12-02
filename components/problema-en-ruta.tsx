"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LifeBuoy, LoaderCircle, MessageCircle, Phone, X } from "lucide-react";
import { enviarMensaje } from "@/lib/acciones";
import { enlaceWhatsApp, telefonoWhatsApp } from "@/lib/formato";
import { palabras, type TipoClub } from "@/lib/tipos";

const PROBLEMAS = ["Avería", "Pinchazo", "Sin gasolina", "Me he caído", "Me he perdido", "Otra cosa"] as const;

/**
 * «Tengo un problema en ruta». Un toque, se elige qué pasa y el móvil da la posición: se escribe en las dudas de la
 * salida (les llega el aviso a quienes la siguen) y quedan a mano WhatsApp y la llamada a quien organiza, y el 112.
 * La posición no se guarda aparte: va en el mensaje, como si la escribiera uno mismo.
 */
export function ProblemaEnRuta({
  slug,
  salidaId,
  organizador,
  tipo,
}: {
  slug: string;
  salidaId: string;
  /** Quien organiza, con su teléfono si lo podemos enseñar (si no, WhatsApp deja elegir a quién). */
  organizador: { nombre: string; telefono: string | null } | null;
  tipo?: TipoClub | null;
}) {
  const club = palabras(tipo).club;
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [enviando, empezar] = useTransition();
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function avisar(problema: string) {
    setError(null);
    const mandar = (dondeEstoy: string) =>
      empezar(async () => {
        const texto = `🆘 Tengo un problema en ruta: ${problema.toLowerCase()}. ${dondeEstoy}`;
        const r = await enviarMensaje(slug, "salida", texto, salidaId);
        if (r.error) setError(r.error);
        else {
          setEnviado(texto);
          router.refresh();
        }
      });
    if (!("geolocation" in navigator)) return mandar("No he podido dar mi ubicación.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        mandar(`Estoy aquí: https://maps.google.com/?q=${pos.coords.latitude.toFixed(5)},${pos.coords.longitude.toFixed(5)}`);
      },
      () => {
        setBuscando(false);
        mandar("No he podido dar mi ubicación: llamadme.");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  const ocupado = buscando || enviando;
  const telefono = telefonoWhatsApp(organizador?.telefono);

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl border-2 border-destructive/60 bg-destructive/10 text-lg font-black text-destructive"
      >
        <LifeBuoy className="size-6" />
        Tengo un problema en ruta
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-destructive/60 bg-destructive/10 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-lg font-black text-destructive">{enviado ? "Avisado en las dudas de la salida" : "¿Qué te pasa?"}</p>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="-m-2 p-2 text-muted-foreground">
          <X className="size-5" />
        </button>
      </div>

      {enviado ? (
        <p className="text-foreground/90">Les llega el aviso a quienes siguen la salida. Si es urgente, llama.</p>
      ) : (
        <>
          <p className="text-foreground/90">Toca lo que pasa: lo escribimos en las dudas de la salida con tu ubicación exacta. Las dudas las lee todo el {club}, no solo quienes van.</p>
          <div className="grid grid-cols-2 gap-2">
            {PROBLEMAS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={ocupado}
                onClick={() => avisar(p)}
                className="h-12 rounded-xl border bg-card px-2 font-bold disabled:opacity-60"
              >
                {p}
              </button>
            ))}
          </div>
          {ocupado ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              {buscando ? "Mirando dónde estás…" : "Avisando…"}
            </p>
          ) : null}
        </>
      )}

      {error ? (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <a
          href={enlaceWhatsApp(organizador?.telefono, enviado ?? "🆘 Tengo un problema en ruta.")}
          target="_blank"
          rel="noreferrer"
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#168043] font-bold text-white"
        >
          <MessageCircle className="size-5" />
          {telefono && organizador ? `WhatsApp a ${organizador.nombre}` : "Mandarlo por WhatsApp"}
        </a>
        {telefono && organizador ? (
          <a href={`tel:+${telefono}`} className="flex h-12 items-center justify-center gap-2 rounded-xl border bg-card font-bold">
            <Phone className="size-5" />
            Llamar a {organizador.nombre}
          </a>
        ) : null}
        <a href="tel:112" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-destructive font-bold text-white">
          <Phone className="size-5" />
          Llamar al 112
        </a>
      </div>
    </div>
  );
}
