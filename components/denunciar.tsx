"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { intentar } from "@/lib/intentar";
import { denunciar } from "@/lib/acciones";
import { cn } from "@/lib/utils";
import { vibrar } from "@/lib/vibrar";
import { Hoja } from "@/components/hoja";

/**
 * «Denunciar»: un toque abre una hoja desde abajo para decir qué pasa (opcional) y se manda a la junta del club (y a la
 * administración de Jauría). Para fotos, perfiles, salidas, noticias y encuestas.
 */
export function Denunciar({
  slug,
  tipo,
  referencia,
  denunciado = null,
  que = "esto",
  className,
}: {
  slug: string;
  tipo: "foto" | "perfil" | "salida" | "noticia" | "encuesta" | "peligro";
  /** Lo que se denuncia (su id). */
  referencia: string;
  denunciado?: string | null;
  /** «esta foto», «este perfil»… para el texto. */
  que?: string;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [resultado, setResultado] = useState<{
    error?: string;
    ok?: string;
  } | null>(null);
  const [enviando, empezar] = useTransition();

  return (
    <>
      {resultado?.ok ? (
        <p className={cn("text-sm font-semibold text-exito", className)}>{resultado.ok}</p>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-haspopup="dialog"
          className={cn("inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground", className)}
        >
          <Flag className="size-4" />
          Reportar {que}
        </button>
      )}
      <Hoja abierta={abierto && !resultado?.ok} alCerrar={() => setAbierto(false)} titulo={`Reportar ${que}`}>
        {/* Quien organiza ve quién lo manda (para poder preguntarle): se dice antes, no después (auditoría del 17/12/2026). */}
        <p className="text-muted-foreground">Le llega a quien organiza y a Jauría, para que lo miren. Quien organiza verá que lo mandas tú; la persona reportada, no.</p>
        <label htmlFor={`motivo-${referencia}`} className="font-semibold">
          ¿Qué pasa? (opcional)
        </label>
        <textarea
          id={`motivo-${referencia}`}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={500}
          rows={3}
          className="rounded-xl border border-input bg-background p-3 text-base"
          placeholder="Por ejemplo: es ofensivo, no es de aquí…"
        />
        {resultado?.error ? (
          <p role="alert" className="text-sm text-destructive">
            {resultado.error}
          </p>
        ) : null}
        <button
          type="button"
          disabled={enviando}
          onClick={() =>
            empezar(async () => {
              const r = await intentar(() => denunciar(slug, tipo, referencia, denunciado, motivo));
              setResultado(r);
              vibrar(r.error ? "error" : "hecho");
            })
          }
          className="h-12 rounded-xl bg-destructive px-4 font-bold text-background disabled:opacity-60"
        >
          {enviando ? "Mandando…" : "Mandar el reporte"}
        </button>
      </Hoja>
    </>
  );
}

/** Botón pequeño de denunciar (para una foto de la galería): pide confirmación y lo manda a la junta. */
export function DenunciarRapido({
  slug,
  tipo,
  referencia,
  denunciado = null,
  etiqueta,
  className,
}: {
  slug: string;
  tipo: "foto" | "perfil" | "salida" | "noticia" | "encuesta" | "peligro";
  referencia: string;
  denunciado?: string | null;
  etiqueta: string;
  className?: string;
}) {
  const [hecho, setHecho] = useState(false);
  const [mandando, setMandando] = useState(false);
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={hecho || mandando}
      onClick={async () => {
        // Texto que vale igual para un club (le llega a la junta) que para un grupo (a quien lo lleva).
        if (!window.confirm(`¿${etiqueta}? Le llega a quien organiza, que verá que lo mandas tú.`)) return;
        setMandando(true);
        const r = await intentar(() => denunciar(slug, tipo, referencia, denunciado));
        setMandando(false);
        if (r.error) window.alert(r.error);
        else setHecho(true);
      }}
      className={cn("flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground disabled:text-exito", className)}
    >
      <Flag className="size-4" />
    </button>
  );
}
