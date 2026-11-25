"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MAXIMO_DE_OPCIONES } from "@/lib/tipos";

/** Las opciones de una encuesta nueva: empieza con dos y se añaden las que hagan falta (hasta el tope). */
export function OpcionesDeEncuesta() {
  const [claves, setClaves] = useState([1, 2]);
  const [siguiente, setSiguiente] = useState(3);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Opciones</legend>
      {claves.map((clave, i) => (
        <div key={clave} className="flex items-center gap-2">
          <Input name="opcion" maxLength={80} aria-label={`Opción ${i + 1}`} placeholder={`Opción ${i + 1}`} required={i < 2} />
          {i >= 2 ? (
            <button
              type="button"
              onClick={() => setClaves((antes) => antes.filter((c) => c !== clave))}
              aria-label={`Quitar la opción ${i + 1}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          ) : null}
        </div>
      ))}
      {claves.length < MAXIMO_DE_OPCIONES ? (
        <button
          type="button"
          onClick={() => {
            setClaves((antes) => [...antes, siguiente]);
            setSiguiente((n) => n + 1);
          }}
          className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-primary"
        >
          <Plus className="size-5" />
          Añadir otra opción
        </button>
      ) : (
        <p className="text-sm text-muted-foreground">Como mucho, {MAXIMO_DE_OPCIONES} opciones.</p>
      )}
    </fieldset>
  );
}
