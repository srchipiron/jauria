"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Hand, LoaderCircle, X } from "lucide-react";
import { useDialogo } from "@/lib/dialogo";
import { intentar } from "@/lib/intentar";
import { refrescarConRed } from "@/lib/refrescar";
import { enviarMensaje } from "@/lib/acciones";
import { Hoja } from "@/components/hoja";

const MOTIVOS = ["Gasolina", "Descansar", "Baño", "Beber o comer", "Otra cosa"] as const;

/**
 * «Pedir parada»: para lo que no es una emergencia (la reserva, cansancio, ir al baño). Un toque, se elige el motivo y
 * se escribe en las dudas de la salida, que avisan a quien la sigue. Sin pedir la ubicación: vais juntos y no hay que
 * esperar al GPS. Para lo serio está «Tengo un problema en ruta».
 */
export function PedirParada({
  slug,
  salidaId,
  grande,
}: {
  slug: string;
  salidaId: string;
  /** En el modo en ruta: un botón enorme y, al tocarlo, los motivos a pantalla completa (para guantes). */
  grande?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, empezar] = useTransition();
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const caja = useDialogo(() => setAbierto(false), !!grande && abierto);

  function pedir(motivo: string) {
    setError(null);
    empezar(async () => {
      const texto = motivo === "Otra cosa" ? "✋ Pido parada en cuanto se pueda." : `✋ Pido parada en cuanto se pueda: ${motivo.toLowerCase()}.`;
      const r = await intentar(() => enviarMensaje(slug, "salida", texto, salidaId));
      if (r.error) setError(r.error);
      else {
        setEnviado(texto);
        void refrescarConRed(router);
      }
    });
  }

  const disparador = (
    <button
      type="button"
      onClick={() => {
        setAbierto(true);
        setEnviado(null);
      }}
      className={
        grande
          ? "flex h-full min-h-32 w-full flex-col items-center justify-center gap-2 rounded-3xl border-[3px] border-foreground bg-background px-2 text-2xl font-black leading-tight"
          : "flex h-14 w-full items-center justify-center gap-3 rounded-2xl border-2 bg-card text-lg font-black"
      }
    >
      <Hand className={grande ? "size-10" : "size-6"} />
      Pedir parada
    </button>
  );

  // En el modo en ruta, los motivos ocupan toda la pantalla: botones grandes que se aciertan con guantes.
  const boton = grande
    ? "min-h-24 rounded-2xl border-[3px] border-foreground bg-background px-2 text-2xl font-black disabled:opacity-60"
    : "h-12 rounded-xl border bg-background px-2 font-bold disabled:opacity-60";
  const cuerpo = (
    <>
      {enviado ? (
        <>
          <p className="text-foreground/90">Escrito en las dudas de la salida: «{enviado}». Les llega el aviso a quienes van.</p>
          <button type="button" onClick={() => setEnviado(null)} className={grande ? boton : "h-12 rounded-xl border font-bold"}>
            Pedir otra
          </button>
          {grande ? (
            <button type="button" onClick={() => setAbierto(false)} className="min-h-24 rounded-2xl bg-foreground text-2xl font-black text-background">
              Volver
            </button>
          ) : null}
        </>
      ) : (
        <>
          <p className={grande ? "text-lg" : "text-foreground/90"}>
            Toca el motivo y avisamos a los demás en las dudas de la salida. Si es algo serio, usa «Tengo un problema en ruta».
          </p>
          <div className={grande ? "grid grid-cols-2 gap-3" : "grid grid-cols-2 gap-2"}>
            {MOTIVOS.map((m) => (
              <button key={m} type="button" disabled={enviando} onClick={() => pedir(m)} className={boton}>
                {m}
              </button>
            ))}
          </div>
          {enviando ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Avisando…
            </p>
          ) : null}
        </>
      )}
      {error ? (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );

  if (!grande) {
    return (
      <>
        {disparador}
        <Hoja abierta={abierto} alCerrar={() => setAbierto(false)} titulo={enviado ? "Parada pedida" : "¿Por qué paramos?"}>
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
      aria-label={grande ? "Pedir parada" : undefined}
      className={
        grande
          ? "fixed inset-0 z-50 flex flex-col gap-4 overflow-y-auto bg-background p-4 outline-none pt-[max(1rem,env(safe-area-inset-top))]"
          : "flex flex-col gap-3 rounded-2xl border-2 bg-card p-4"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className={grande ? "text-3xl font-black" : "text-lg font-black"}>{enviado ? "Parada pedida" : "¿Por qué paramos?"}</p>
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
