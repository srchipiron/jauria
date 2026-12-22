"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { intentar } from "@/lib/intentar";
import { guardarSecciones } from "@/lib/acciones-web";
import type { EstadoAccion, SeccionWeb } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Apartado = { clave: SeccionWeb; nombre: string };
type Fila = Apartado & { visible: boolean };

type Props = {
  slug: string;
  /** Todos los apartados que puede tener esta web, en el orden de siempre. */
  apartados: Apartado[];
  /** Los que salen ahora, en su orden. */
  visibles: SeccionWeb[];
};

function filasDe(apartados: Apartado[], visibles: SeccionWeb[]): Fila[] {
  const primero = visibles.map((clave) => apartados.find((a) => a.clave === clave)).filter((a): a is Apartado => Boolean(a));
  const resto = apartados.filter((a) => !visibles.includes(a.clave));
  return [...primero.map((a) => ({ ...a, visible: true })), ...resto.map((a) => ({ ...a, visible: false }))];
}

/**
 * «Cómo se ve tu web»: cada apartado con su interruptor y sus flechas. Todo cambia en la pantalla y se guarda de una
 * vez con «Guardar el orden».
 */
export function OrdenDeLaWeb({ slug, apartados, visibles }: Props) {
  const [filas, setFilas] = useState(() => filasDe(apartados, visibles));
  const [estado, setEstado] = useState<EstadoAccion>({});
  const [guardando, empezar] = useTransition();

  function mover(i: number, salto: -1 | 1) {
    setEstado({});
    setFilas((antes) => {
      const j = i + salto;
      if (j < 0 || j >= antes.length) return antes;
      const nuevas = [...antes];
      [nuevas[i], nuevas[j]] = [nuevas[j]!, nuevas[i]!];
      return nuevas;
    });
  }

  function cambiar(i: number) {
    setEstado({});
    setFilas((antes) => antes.map((f, j) => (j === i ? { ...f, visible: !f.visible } : f)));
  }

  function guardar(deSiempre: boolean) {
    empezar(async () => {
      const lista = deSiempre ? null : filas.filter((f) => f.visible).map((f) => f.clave);
      const respuesta = await intentar(() => guardarSecciones(slug, lista));
      if (deSiempre && respuesta.ok) setFilas(filasDe(apartados, apartados.map((a) => a.clave)));
      setEstado(respuesta);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2">
        {filas.map((f, i) => (
          <li
            key={f.clave}
            data-testid={`apartado-${f.clave}`}
            className={cn("flex items-center gap-2 rounded-xl border p-2 pl-3", f.visible ? "border-input bg-card" : "border-dashed opacity-60")}
          >
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                role="switch"
                checked={f.visible}
                onChange={() => cambiar(i)}
                aria-label={`Enseñar «${f.nombre}»`}
                className="size-6 shrink-0 accent-(--primary)"
              />
              <span className="min-w-0">
                <span className="block leading-tight font-semibold break-words">{f.nombre}</span>
                <span className="text-sm text-muted-foreground">{f.visible ? "Sale en la web" : "Escondido"}</span>
              </span>
            </label>
            <Button type="button" variant="outline" size="sm" className="w-11 shrink-0 px-0" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir «${f.nombre}»`}>
              <ArrowUp />
            </Button>
            <Button type="button" variant="outline" size="sm" className="w-11 shrink-0 px-0" disabled={i === filas.length - 1} onClick={() => mover(i, 1)} aria-label={`Bajar «${f.nombre}»`}>
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ol>

      {estado.error ? (
        <p role="alert" className="flex items-start gap-2 border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          {estado.error}
        </p>
      ) : null}
      {estado.ok ? (
        <p role="status" className="flex items-start gap-2 border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          {estado.ok}
        </p>
      ) : null}

      <Button type="button" size="lg" disabled={guardando} onClick={() => guardar(false)}>
        {guardando ? <LoaderCircle className="animate-spin" /> : null}
        Guardar el orden
      </Button>
      <Button type="button" variant="ghost" disabled={guardando} onClick={() => guardar(true)}>
        <RotateCcw />
        Volver al orden de siempre
      </Button>
    </div>
  );
}
