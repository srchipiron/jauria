"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Hand, LoaderCircle, X } from "lucide-react";
import { enviarMensaje } from "@/lib/acciones";

const MOTIVOS = ["Gasolina", "Descansar", "Baño", "Beber o comer", "Otra cosa"] as const;

/**
 * «Pedir parada»: para lo que no es una emergencia (la reserva, cansancio, ir al baño). Un toque, se elige el motivo y
 * se escribe en las dudas de la salida, que avisan a quien la sigue. Sin pedir la ubicación: vais juntos y no hay que
 * esperar al GPS. Para lo serio está «Tengo un problema en ruta».
 */
export function PedirParada({ slug, salidaId }: { slug: string; salidaId: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, empezar] = useTransition();
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function pedir(motivo: string) {
    setError(null);
    empezar(async () => {
      const texto = motivo === "Otra cosa" ? "✋ Pido parada en cuanto se pueda." : `✋ Pido parada en cuanto se pueda: ${motivo.toLowerCase()}.`;
      const r = await enviarMensaje(slug, "salida", texto, salidaId);
      if (r.error) setError(r.error);
      else {
        setEnviado(texto);
        router.refresh();
      }
    });
  }

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => {
          setAbierto(true);
          setEnviado(null);
        }}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl border-2 bg-card text-lg font-black"
      >
        <Hand className="size-6" />
        Pedir parada
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-lg font-black">{enviado ? "Parada pedida" : "¿Por qué paramos?"}</p>
        <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="-m-2 p-2 text-muted-foreground">
          <X className="size-5" />
        </button>
      </div>
      {enviado ? (
        <>
          <p className="text-foreground/90">
            Escrito en las dudas de la salida: «{enviado}». Les llega el aviso a quienes van.
          </p>
          <button type="button" onClick={() => setEnviado(null)} className="h-12 rounded-xl border font-bold">
            Pedir otra
          </button>
        </>
      ) : (
        <>
          <p className="text-foreground/90">Toca el motivo y avisamos a los demás en las dudas de la salida. Si es algo serio, usa «Tengo un problema en ruta».</p>
          <div className="grid grid-cols-2 gap-2">
            {MOTIVOS.map((m) => (
              <button key={m} type="button" disabled={enviando} onClick={() => pedir(m)} className="h-12 rounded-xl border bg-background px-2 font-bold disabled:opacity-60">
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
    </div>
  );
}
