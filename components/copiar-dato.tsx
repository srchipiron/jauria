"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Un dato para pagar (teléfono, importe, concepto) con su botón de copiar: menos que teclear en el banco. */
export function CopiarDato({ etiqueta, valor, copia }: { etiqueta: string; valor: string; copia?: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(copia ?? valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el dato está a la vista.
    }
  }
  return (
    <div className="flex items-center gap-3 border-b border-tono/10 py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">{etiqueta}</p>
        <p className="text-lg font-bold break-all tabular-nums">{valor}</p>
      </div>
      <button
        type="button"
        onClick={copiar}
        aria-label={`Copiar ${etiqueta.toLowerCase()}`}
        className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-tono/15 px-3 font-semibold hover:bg-muted"
      >
        {copiado ? <Check className="size-4 text-exito" /> : <Copy className="size-4" />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
