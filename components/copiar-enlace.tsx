"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Botones para pasar un enlace: compartir (abre WhatsApp, etc. en el móvil) y copiar. */
export function CopiarEnlace({ enlace, texto, secundario = false }: { enlace: string; texto: string; /** Si ya hay otro botón principal encima. */ secundario?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  const [fallo, setFallo] = useState(false);
  // Se mira en el navegador, no en el servidor: así la pantalla sale igual en los dos.
  useEffect(() => setPuedeCompartir(typeof navigator.share === "function"), []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso para el portapapeles: el enlace está a la vista para copiarlo a mano.
      setFallo(true);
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
        <Button type="button" size={secundario ? undefined : "lg"} variant={secundario ? "outline" : "default"} onClick={compartir}>
          <Share2 />
          Compartir
        </Button>
      ) : null}
      <Button type="button" variant={puedeCompartir || secundario ? "outline" : "default"} onClick={copiar}>
        {copiado ? <Check /> : <Copy />}
        {copiado ? "Enlace copiado" : "Copiar enlace"}
      </Button>
      {fallo ? <p className="text-sm text-muted-foreground">No se ha podido copiar solo: mantén el dedo sobre el enlace de abajo para copiarlo.</p> : null}
    </div>
  );
}
