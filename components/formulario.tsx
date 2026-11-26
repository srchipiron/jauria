"use client";

import { useActionState, useEffect, useRef, startTransition, type FormEvent, type ReactNode } from "react";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { Button, type buttonVariants } from "@/components/ui/button";
import type { VariantProps } from "class-variance-authority";
import type { EstadoAccion } from "@/lib/tipos";
import { medir, normalizarRuta } from "@/lib/medir";
import { cn } from "@/lib/utils";

type Props = {
  accion: (previo: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;
  boton: string;
  children?: ReactNode;
  className?: string;
  variante?: VariantProps<typeof buttonVariants>["variant"];
  tamano?: VariantProps<typeof buttonVariants>["size"];
  /** Vaciar los campos cuando ha ido bien (por defecto, sí). */
  vaciar?: boolean;
};

/**
 * Formulario que llama a una acción del servidor y enseña su respuesta (error o «hecho»).
 * Si hay error, lo escrito no se pierde.
 */
export function Formulario({ accion, boton, children, className, variante, tamano, vaciar = true }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, {});
  const formulario = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && vaciar) formulario.current?.reset();
  }, [estado, vaciar]);

  // Para saber qué formularios dan problemas: la pantalla y el texto del error (un mensaje genérico, sin datos de nadie).
  useEffect(() => {
    if (estado.error) medir("formulario_error", `${normalizarRuta(window.location.pathname).ruta} · ${estado.error}`);
  }, [estado]);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    startTransition(() => enviar(datos));
  }

  return (
    <form ref={formulario} onSubmit={alEnviar} className={cn("flex flex-col gap-4", className)}>
      {children}
      {estado.error ? (
        <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {estado.error}
        </p>
      ) : null}
      {estado.ok ? (
        <p role="status" className="flex items-start gap-2 rounded-lg bg-exito/10 p-3 text-sm text-exito">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {estado.ok}
        </p>
      ) : null}
      <Button type="submit" variant={variante} size={tamano} disabled={enviando} className="w-full">
        {enviando ? <LoaderCircle className="animate-spin" /> : null}
        {boton}
      </Button>
    </form>
  );
}
