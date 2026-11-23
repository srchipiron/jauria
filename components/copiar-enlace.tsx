"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Botones para pasar un enlace: compartir (abre WhatsApp, etc. en el móvil) y copiar. */
export function CopiarEnlace({ enlace, texto }: { enlace: string; texto: string }) {
  const [copiado, setCopiado] = useState(false);
  const [puedeCompartir] = useState(() => typeof navigator !== "undefined" && typeof navigator.share === "function");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso para el portapapeles: el enlace está a la vista para copiarlo a mano.
    }
  }

  async function compartir() {
    try {
      await navigator.share({ text: texto, url: enlace });
    } catch {
      // Lo ha cancelado.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {puedeCompartir ? (
        <Button type="button" size="lg" onClick={compartir}>
          <Share2 />
          Compartir
        </Button>
      ) : null}
      <Button type="button" variant={puedeCompartir ? "outline" : "default"} onClick={copiar}>
        {copiado ? <Check /> : <Copy />}
        {copiado ? "Enlace copiado" : "Copiar enlace"}
      </Button>
    </div>
  );
}
