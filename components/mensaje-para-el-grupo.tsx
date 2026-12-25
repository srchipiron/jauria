"use client";

import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo, Textarea } from "@/components/ui/input";

/**
 * El mensaje para el grupo de WhatsApp, ya escrito y para retocar, y qué hacer cuando ya está mandado. En pruebas, seis
 * clubes y grupos habían sacado su enlace y entre todos había entrado una persona (25/12/2026): sacarlo no bastaba.
 */
export function MensajeParaElGrupo({ mensaje, enlace, aDondeInvitar }: { mensaje: string; enlace: string; /** La invitación a nombre de una persona, para quien se atasque. */ aDondeInvitar: string }) {
  const [texto, setTexto] = useState(mensaje);
  const [mandado, setMandado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  // Se mira en el navegador, no en el servidor: así la pantalla sale igual en los dos.
  useEffect(() => setPuedeCompartir(typeof navigator.share === "function"), []);
  const entero = `${texto.trim()}\n${enlace}`.trim();

  async function copiar() {
    try {
      await navigator.clipboard.writeText(entero);
      setFallo(false);
      setCopiado(true);
      setMandado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setFallo(true);
    }
  }

  async function compartir() {
    try {
      await navigator.share({ text: entero });
      setMandado(true);
    } catch {
      // Lo ha cancelado.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Campo etiqueta="El mensaje" htmlFor="mensaje-grupo" ayuda="Cámbialo como quieras. El enlace va detrás.">
        <Textarea id="mensaje-grupo" rows={11} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </Campo>
      <Button asChild size="lg">
        <a href={`https://wa.me/?text=${encodeURIComponent(entero)}`} target="_blank" rel="noreferrer" onClick={() => setMandado(true)}>
          <MessageCircle />
          Enviar por WhatsApp
        </a>
      </Button>
      <div className={puedeCompartir ? "grid grid-cols-2 gap-3" : "grid"}>
        <Button type="button" variant="outline" onClick={copiar}>
          {copiado ? <Check /> : <Copy />}
          {copiado ? "Copiado" : "Copiar"}
        </Button>
        {puedeCompartir ? (
          <Button type="button" variant="outline" onClick={compartir}>
            <Share2 />
            Otra app
          </Button>
        ) : null}
      </div>
      {fallo ? <p className="text-sm text-muted-foreground">No se ha podido copiar solo: mantén el dedo sobre el mensaje y luego sobre el enlace para copiarlos a mano.</p> : null}
      <p data-testid="enlace-entrada" className="text-sm break-all text-muted-foreground select-all">
        {enlace}
      </p>

      {mandado ? (
        <section aria-labelledby="y-ahora" className="border-l-4 border-exito py-1 pl-4">
          <h2 id="y-ahora" className="text-lg font-bold">
            Cuando lo hayas mandado
          </h2>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5">
            <li>Fija el mensaje arriba del grupo, para que no se pierda entre los demás.</li>
            <li>Te avisamos en Jauría cuando entre alguien.</li>
            <li>
              Si alguien se atasca,{" "}
              <a href={aDondeInvitar} className="font-semibold text-primary underline underline-offset-2">
                mándale una invitación a su nombre
              </a>
              .
            </li>
          </ol>
        </section>
      ) : null}
    </div>
  );
}
