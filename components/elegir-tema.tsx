"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Claro, oscuro o como el móvil. Se guarda en este móvil (`jauria:tema`) y lo aplica el guion del marco
// (`window.jauriaTema`, en app/layout.tsx), que también lo lee antes de pintar la pantalla.
const CLAVE = "jauria:tema";
type Tema = "auto" | "claro" | "oscuro";

const OPCIONES: { valor: Tema; titulo: string; texto: string }[] = [
  { valor: "auto", titulo: "Como el móvil", texto: "Claro u oscuro según lo tengas puesto" },
  { valor: "claro", titulo: "Claro", texto: "Fondo de papel, para el sol" },
  { valor: "oscuro", titulo: "Oscuro", texto: "Fondo de asfalto, gasta menos" },
];

export function ElegirTema() {
  const [tema, setTema] = useState<Tema>("auto");

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE);
      if (guardado === "claro" || guardado === "oscuro") setTema(guardado);
    } catch {
      // Sin almacenamiento (modo privado): se queda «como el móvil».
    }
  }, []);

  function elegir(nuevo: Tema) {
    setTema(nuevo);
    try {
      if (nuevo === "auto") localStorage.removeItem(CLAVE);
      else localStorage.setItem(CLAVE, nuevo);
    } catch {
      // Sin almacenamiento: vale para esta vez.
    }
    (window as unknown as { jauriaTema?: () => void }).jauriaTema?.();
  }

  return (
    <div role="radiogroup" aria-label="Cómo se ve Jauría" className="grid grid-cols-3 gap-2">
      {OPCIONES.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={tema === o.valor}
          onClick={() => elegir(o.valor)}
          className={cn(
            "flex min-h-20 flex-col items-start justify-center rounded-lg border-2 px-3 py-2 text-left transition-colors",
            tema === o.valor ? "border-primary bg-card" : "border-tono/10 hover:bg-muted",
          )}
        >
          <span className="font-bold">{o.titulo}</span>
          <span className="text-xs leading-snug text-muted-foreground">{o.texto}</span>
        </button>
      ))}
    </div>
  );
}
