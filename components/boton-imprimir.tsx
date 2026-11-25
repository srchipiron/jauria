"use client";

import { Printer } from "lucide-react";

/** Abre el diálogo de imprimir del móvil o del ordenador (desde ahí también se guarda en PDF). */
export function BotonImprimir({ texto = "Imprimir o guardar en PDF" }: { texto?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-imprimir inline-flex h-12 items-center justify-center gap-2 rounded-full border px-5 font-semibold hover:bg-muted"
    >
      <Printer className="size-5 text-primary" />
      {texto}
    </button>
  );
}
