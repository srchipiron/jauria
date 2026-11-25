"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { denunciar } from "@/lib/acciones";
import { cn } from "@/lib/utils";

/**
 * «Denunciar»: un toque abre una caja para decir qué pasa (opcional) y se manda a la junta del club (y a la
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
  tipo: "foto" | "perfil" | "salida" | "noticia" | "encuesta";
  /** Lo que se denuncia (su id). */
  referencia: string;
  denunciado?: string | null;
  /** «esta foto», «este perfil»… para el texto. */
  que?: string;
  className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [resultado, setResultado] = useState<{ error?: string; ok?: string } | null>(null);
  const [enviando, empezar] = useTransition();

  if (resultado?.ok) return <p className={cn("text-sm font-semibold text-exito", className)}>{resultado.ok}</p>;

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className={cn("inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground", className)}>
        <Flag className="size-4" />
        Denunciar {que}
      </button>
    );
  }

  return (
    <div className={cn("flex flex-col gap-2 rounded-xl border bg-card p-3", className)}>
      <label htmlFor={`motivo-${referencia}`} className="text-sm font-semibold">
        ¿Qué pasa con {que}? (opcional)
      </label>
      <textarea
        id={`motivo-${referencia}`}
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        maxLength={500}
        rows={2}
        className="rounded-lg border bg-background p-2 text-base"
        placeholder="Por ejemplo: es ofensivo, no es de aquí…"
      />
      {resultado?.error ? <p className="text-sm text-destructive">{resultado.error}</p> : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={enviando}
          onClick={() => empezar(async () => setResultado(await denunciar(slug, tipo, referencia, denunciado, motivo)))}
          className="h-11 rounded-lg bg-destructive px-4 font-bold text-white disabled:opacity-60"
        >
          Mandar la denuncia
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="h-11 rounded-lg border px-4 font-semibold">
          Cancelar
        </button>
      </div>
    </div>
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
  tipo: "foto" | "perfil" | "salida" | "noticia" | "encuesta";
  referencia: string;
  denunciado?: string | null;
  etiqueta: string;
  className?: string;
}) {
  const [hecho, setHecho] = useState(false);
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={hecho}
      onClick={async () => {
        // Texto que vale igual para un club (le llega a la junta) que para un grupo (a quien lo lleva).
        if (!window.confirm(`¿${etiqueta}? Le llega a quien organiza.`)) return;
        const r = await denunciar(slug, tipo, referencia, denunciado);
        if (r.error) window.alert(r.error);
        else setHecho(true);
      }}
      className={cn("flex size-8 items-center justify-center rounded-full bg-background/85 text-foreground disabled:text-exito", className)}
    >
      <Flag className="size-4" />
    </button>
  );
}
