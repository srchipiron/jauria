"use client";

import { useActionState, startTransition, type ReactNode } from "react";
import { intentar } from "@/lib/intentar";
import type { EstadoAccion } from "@/lib/tipos";

/**
 * Un botón que llama al servidor con su propio dibujo (votar una moto, la papelera de una foto), sin los campos ni el
 * botón ancho de `Formulario`. Como él: pregunta antes si hace falta y, sin cobertura, lo dice en vez de tirar la pantalla.
 */
export function BotonSuelto({
  accion,
  confirmar,
  className,
  claseDelBoton,
  children,
  ...boton
}: {
  accion: (datos: FormData) => Promise<void>;
  confirmar?: string;
  className?: string;
  claseDelBoton?: string;
  children: ReactNode;
  "aria-label"?: string;
  "aria-pressed"?: boolean;
}) {
  const [estado, enviar, enviando] = useActionState<EstadoAccion, FormData>(
    (_previo, datos) =>
      intentar(async () => {
        await accion(datos);
        return {};
      }),
    {},
  );
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmar && !window.confirm(confirmar)) return;
        const datos = new FormData(e.currentTarget);
        startTransition(() => enviar(datos));
      }}
    >
      <button type="submit" disabled={enviando} className={claseDelBoton} {...boton}>
        {children}
      </button>
      {estado.error ? (
        <p role="alert" className="mt-1 rounded bg-background p-1 text-sm text-destructive">
          {estado.error}
        </p>
      ) : null}
    </form>
  );
}
