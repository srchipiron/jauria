"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, LifeBuoy, LoaderCircle, MessageCircle, Phone, X } from "lucide-react";
import { useDialogo } from "@/lib/dialogo";
import { intentar } from "@/lib/intentar";
import { refrescarConRed } from "@/lib/refrescar";
import { enviarMensaje } from "@/lib/acciones";
import { Hoja } from "@/components/hoja";
import { enlaceWhatsApp, telefonoWhatsApp } from "@/lib/formato";
import { palabras, type TipoClub } from "@/lib/tipos";
import type { Asistencia, PapelAMano } from "@/lib/taller";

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
  grande,
  asistencias = [],
  papeles = [],
}: {
  slug: string;
  salidaId: string;
  /** Quien organiza, con su teléfono si lo podemos enseñar (si no, WhatsApp deja elegir a quién). */
  organizador: { nombre: string; telefono: string | null } | null;
  tipo?: TipoClub | null;
  /** Los teléfonos de asistencia en carretera de mis seguros (Mi taller). */
  asistencias?: Asistencia[];
  /** La póliza y el permiso de circulación que guardé en Mi taller, para enseñarlos si hace falta. */
  papeles?: PapelAMano[];
  /** En el modo en ruta: botón más alto y, al tocarlo, las opciones a pantalla completa (para guantes). */
  grande?: boolean;
}) {
  const club = palabras(tipo).club;
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [enviando, empezar] = useTransition();
  const [enviado, setEnviado] = useState<string | null>(null);
  // Lo escrito aunque no se haya podido mandar: sin cobertura se puede leer por teléfono o mandar por WhatsApp o SMS.
  const [escrito, setEscrito] = useState<string | null>(null);
  const [coordenadas, setCoordenadas] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const caja = useDialogo(() => setAbierto(false), !!grande && abierto);

  function avisar(problema: string) {
    setError(null);
    const mandar = (dondeEstoy: string) =>
      empezar(async () => {
        const texto = `🆘 Tengo un problema en ruta: ${problema.toLowerCase()}. ${dondeEstoy}`;
        setEscrito(texto);
        const r = await intentar(() => enviarMensaje(slug, "salida", texto, salidaId));
        if (r.error) setError(r.error);
        else {
          setEnviado(texto);
          void refrescarConRed(router);
        }
      });
    if (!("geolocation" in navigator)) return mandar("No he podido dar mi ubicación.");
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        const [lat, lon] = [pos.coords.latitude.toFixed(5), pos.coords.longitude.toFixed(5)];
        // Sin GPS, el móvil da la zona de la antena: que nadie vaya a buscar a ese punto como si fuera el exacto.
        const margen = Math.round(pos.coords.accuracy);
        const aprox = margen > 200 ? ` (± ${margen < 1000 ? `${margen} m` : `${Math.round(margen / 1000)} km`})` : "";
        setCoordenadas(`${lat}, ${lon}${aprox}`);
        mandar(`${aprox ? `Estoy más o menos aquí${aprox}` : "Estoy aquí"}: https://maps.google.com/?q=${lat},${lon}`);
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

  const disparador = (
    <button
      type="button"
      onClick={() => {
        // Se puede volver a pedir ayuda: lo que se avisó antes no tapa las opciones.
        setEnviado(null);
        setEscrito(null);
        setCoordenadas(null);
        setError(null);
        setAbierto(true);
      }}
      className={`flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-destructive/60 bg-destructive/10 font-black text-destructive ${grande ? "min-h-20 text-xl" : "h-14 text-lg"}`}
    >
      <LifeBuoy className={grande ? "size-7" : "size-6"} />
      Tengo un problema en ruta
    </button>
  );

  const boton = grande
    ? "min-h-20 rounded-2xl border-[3px] border-foreground bg-background px-2 text-xl font-black disabled:opacity-60"
    : "h-12 rounded-xl border bg-card px-2 font-bold disabled:opacity-60";
  const alto = grande ? "min-h-20 rounded-2xl text-xl" : "h-12 rounded-xl";
  const cuerpo = (
    <>
      {enviado ? (
        <p className="text-foreground/90">Les llega el aviso a quienes siguen la salida. Si es urgente, llama.</p>
      ) : (
        <>
          <p className="text-foreground/90">
            Toca lo que pasa: lo escribimos en las dudas de la salida con tu ubicación. Las dudas las lee todo el {club}, no solo quienes van.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PROBLEMAS.map((p) => (
              <button key={p} type="button" disabled={ocupado} onClick={() => avisar(p)} className={boton}>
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
      {coordenadas ? (
        <p className="rounded-xl border p-3">
          Si llamas, di dónde estás:
          <strong className="block text-xl tabular-nums select-all">{coordenadas}</strong>
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <a
          href={enlaceWhatsApp(organizador?.telefono, enviado ?? escrito ?? "🆘 Tengo un problema en ruta.")}
          target="_blank"
          rel="noreferrer"
          className={`flex items-center justify-center gap-2 bg-[#168043] font-bold text-white ${alto}`}
        >
          <MessageCircle className="size-5" />
          {telefono && organizador ? `WhatsApp a ${organizador.nombre}` : "Mandarlo por WhatsApp"}
        </a>
        {telefono && organizador ? (
          <a href={`tel:+${telefono}`} className={`flex items-center justify-center gap-2 border bg-card font-bold ${alto}`}>
            <Phone className="size-5" />
            Llamar a {organizador.nombre}
          </a>
        ) : null}
        {asistencias.map((a) => (
          <a key={a.telefono + (a.moto ?? "")} href={`tel:${a.telefono.replaceAll(" ", "")}`} className={`flex items-center justify-center gap-2 border bg-card px-2 text-center font-bold ${alto}`}>
            <Phone className="size-5 shrink-0" />
            Asistencia {a.compania ? `de ${a.compania}` : "del seguro"}
            {asistencias.length > 1 && a.moto ? ` (${a.moto})` : ""}
          </a>
        ))}
        <a href="tel:112" className={`flex items-center justify-center gap-2 bg-destructive font-bold text-background ${alto}`}>
          <Phone className="size-5" />
          Llamar al 112
        </a>
        {papeles.map((p) => (
          <a key={p.href} href={p.href} target="_blank" rel="noreferrer" className={`flex items-center justify-center gap-2 border bg-card px-2 text-center font-semibold ${alto}`}>
            <FileText className="size-5 shrink-0" />
            {p.nombre}
          </a>
        ))}
      </div>
    </>
  );

  if (!grande) {
    return (
      <>
        {disparador}
        <Hoja abierta={abierto} alCerrar={() => setAbierto(false)} titulo={enviado ? "Avisado en las dudas de la salida" : "¿Qué te pasa?"}>
          {cuerpo}
        </Hoja>
      </>
    );
  }
  if (!abierto) return disparador;
  return (
    <div
      ref={caja}
      tabIndex={-1}
      role={grande ? "dialog" : undefined}
      aria-modal={grande ? true : undefined}
      aria-label={grande ? "Tengo un problema en ruta" : undefined}
      className={
        grande
          ? "fixed inset-0 z-50 flex flex-col gap-4 overflow-y-auto bg-background p-4 outline-none pt-[max(1rem,env(safe-area-inset-top))]"
          : "flex flex-col gap-3 rounded-2xl border-2 border-destructive/60 bg-destructive/10 p-4"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className={`font-black text-destructive ${grande ? "text-3xl" : "text-lg"}`}>{enviado ? "Avisado en las dudas de la salida" : "¿Qué te pasa?"}</p>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          aria-label="Cerrar"
          className={
            grande ? "-m-1 flex size-16 shrink-0 items-center justify-center rounded-2xl border-[3px] border-foreground" : "-m-2 p-2 text-muted-foreground"
          }
        >
          <X className={grande ? "size-8" : "size-5"} />
        </button>
      </div>
      {cuerpo}
    </div>
  );
}
