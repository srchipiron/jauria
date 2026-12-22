"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import { CircleAlert, CircleCheck, CupSoda, LoaderCircle } from "lucide-react";
import { intentar } from "@/lib/intentar";
import { vibrar } from "@/lib/vibrar";
import type { EstadoAccion } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Props = {
  accion: (previo: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;
  nombre: string;
  precio: string;
  foto: string | null;
  quedan: number | null;
};

/**
 * Un producto de la nevera: la tarjeta entera es el botón. Se toca y queda apuntado (sin preguntar: si fue sin
 * querer, «Deshacer» está justo debajo, en «Lo que llevas»). Pensado para gente con poca maña con el móvil: grande,
 * con foto, y la respuesta en la propia tarjeta.
 */
export function ProductoDeNevera({ accion, nombre, precio, foto, quedan }: Props) {
  const [estado, enviar, enviando] = useActionState((previo: EstadoAccion, datos: FormData) => intentar(() => accion(previo, datos)), {});
  const [visto, setVisto] = useState<EstadoAccion | null>(null);
  const agotado = quedan !== null && quedan <= 0;

  useEffect(() => {
    if (estado.ok) vibrar("hecho");
    else if (estado.error) vibrar("error");
    if (!estado.ok && !estado.error) return;
    const t = setTimeout(() => setVisto(estado), 4000);
    return () => clearTimeout(t);
  }, [estado]);

  const mensaje = visto === estado ? null : (estado.ok ?? estado.error ?? null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => enviar(datos));
      }}
    >
      <button
        type="submit"
        disabled={enviando || agotado}
        aria-label={`Me he tomado ${nombre}, ${precio}`}
        className={cn(
          "canto flex w-full flex-col overflow-hidden rounded-xl text-left transition active:scale-[0.98] disabled:opacity-60",
          estado.ok && mensaje ? "ring-2 ring-exito" : "",
        )}
      >
        <span className="relative flex aspect-square w-full items-center justify-center bg-muted">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <CupSoda className="size-12 text-muted-foreground" aria-hidden />
          )}
          {enviando ? (
            <span className="siempre-oscuro absolute inset-0 flex items-center justify-center bg-black/50">
              <LoaderCircle className="size-10 animate-spin text-white" />
            </span>
          ) : null}
        </span>
        <span className="flex flex-col gap-0.5 p-3">
          <span className="text-base font-semibold leading-tight">{nombre}</span>
          <span className="text-lg font-bold text-primary">{precio}</span>
          <span className="text-sm text-muted-foreground">{agotado ? "No queda" : quedan !== null && quedan <= 3 ? `Quedan ${quedan}` : "Toca si coges uno"}</span>
        </span>
      </button>
      {mensaje ? (
        <p role={estado.error ? "alert" : "status"} className={cn("mt-2 flex items-start gap-1.5 text-sm", estado.error ? "text-destructive" : "text-exito")}>
          {estado.error ? <CircleAlert className="mt-0.5 size-4 shrink-0" /> : <CircleCheck className="mt-0.5 size-4 shrink-0" />}
          {mensaje}
        </p>
      ) : null}
    </form>
  );
}
