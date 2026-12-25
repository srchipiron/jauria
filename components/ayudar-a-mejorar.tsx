"use client";

import { useEffect, useState } from "react";
import { CLAVE_SIN_MEDIR } from "@/lib/medir";

/** Interruptor de Perfil: si se apaga, este móvil deja de mandar métricas de uso. Encendido de partida. */
export function AyudarAMejorar() {
  const [encendido, setEncendido] = useState(true);

  useEffect(() => {
    try {
      setEncendido(window.localStorage.getItem(CLAVE_SIN_MEDIR) !== "1");
    } catch {
      // Sin almacenamiento en el móvil: se queda como está.
    }
  }, []);

  function cambiar() {
    const nuevo = !encendido;
    setEncendido(nuevo);
    try {
      if (nuevo) window.localStorage.removeItem(CLAVE_SIN_MEDIR);
      else window.localStorage.setItem(CLAVE_SIN_MEDIR, "1");
    } catch {
      // Nada.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span className="font-semibold">Ayudar a mejorar Jauría</span>
        <button
          type="button"
          role="switch"
          aria-checked={encendido}
          aria-label="Ayudar a mejorar Jauría"
          onClick={cambiar}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${encendido ? "bg-primary" : "bg-muted"}`}
        >
          <span className={`absolute top-1 size-6 rounded-full bg-white transition-[left] ${encendido ? "left-7" : "left-1"}`} />
        </button>
      </label>
      <p className="text-sm text-muted-foreground">
        Si está encendido, la app apunta qué pantallas abres, lo que tardan en cargar, los fallos que salen y cuánto se usan los mensajes de voz y la ubicación en
        directo. Nunca tus mensajes, tus fotos ni dónde estás. Se guarda 90 días y solo lo ve el equipo de Jauría, para arreglar lo que falla y mejorar
        la app. Vale para este móvil.
      </p>
    </div>
  );
}
