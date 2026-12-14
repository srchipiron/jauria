"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const A_LA_VISTA = 6;

/**
 * «Lo que trae» de la portada: el nombre en negrita y lo que hace al lado. En el móvil salen las seis primeras y el
 * resto al tocar (como la tabla de `TablaFrente`), porque la portada medía 18 pantallas; en el ordenador, todas.
 */
export function LoQueTrae({ funciones }: { funciones: { titulo: string; texto: string }[] }) {
  const [entera, setEntera] = useState(false);
  const resto = funciones.length - A_LA_VISTA;
  return (
    <>
      <dl className="grid lg:grid-cols-2 lg:gap-x-12">
        {funciones.map(({ titulo, texto }, i) => (
          <div
            key={titulo}
            className={cn("flex-col gap-0.5 border-b border-tono/10 py-3 sm:flex-row sm:gap-4", i >= A_LA_VISTA && !entera ? "hidden lg:flex" : "flex")}
          >
            <dt className="font-bold sm:w-52 sm:shrink-0">{titulo}</dt>
            <dd className="text-muted-foreground">{texto}</dd>
          </div>
        ))}
      </dl>
      {resto > 0 ? (
        <button
          type="button"
          onClick={() => setEntera((v) => !v)}
          aria-expanded={entera}
          className="flex min-h-12 w-full items-center justify-between border-b border-tono/10 py-2 text-left text-lg font-bold text-primary lg:hidden"
        >
          {entera ? "Ver menos" : `Ver todo lo que trae (${resto} cosas más)`}
          <ChevronDown className={cn("size-5 transition-transform", entera && "rotate-180")} />
        </button>
      ) : null}
    </>
  );
}
