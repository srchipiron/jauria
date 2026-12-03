"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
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

/** Lo guardado en este móvil, o «auto» si no hay nada (o no se puede leer, en modo privado). */
function temaGuardado(): Tema {
  try {
    const guardado = localStorage.getItem(CLAVE);
    return guardado === "claro" || guardado === "oscuro" ? guardado : "auto";
  } catch {
    return "auto";
  }
}

export function ElegirTema() {
  // Hasta leer el móvil no se marca ninguna (la pantalla sale del servidor sin saberlo: antes salía «Como el móvil»
  // un instante aunque tuvieras elegido Claro u Oscuro).
  const [tema, setTema] = useState<Tema | null>(null);
  // Cómo tiene puesto el móvil cada uno, para decírselo en «Como el móvil» (Miguel no sabe qué tiene puesto).
  const [movilClaro, setMovilClaro] = useState<boolean | null>(null);

  useEffect(() => {
    setTema(temaGuardado());
    const consulta = window.matchMedia("(prefers-color-scheme: light)");
    const leerMovil = () => setMovilClaro(consulta.matches);
    leerMovil();
    consulta.addEventListener("change", leerMovil);
    // Si se cambia con el botón de arriba (sol o luna), aquí se marca lo nuevo.
    const vigia = new MutationObserver(() => setTema(temaGuardado()));
    vigia.observe(document.documentElement, { attributes: true, attributeFilter: ["data-claro"] });
    return () => {
      consulta.removeEventListener("change", leerMovil);
      vigia.disconnect();
    };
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
          <span className="text-xs leading-snug text-muted-foreground">
            {o.valor === "auto" && movilClaro !== null ? `Tu móvil está ahora en ${movilClaro ? "claro" : "oscuro"}` : o.texto}
          </span>
        </button>
      ))}
    </div>
  );
}

/** El botón de siempre, arriba (como en casi todas las apps): un toque y cambia de claro a oscuro o al revés. Lo que
 * elige se queda en este móvil; para volver a «como el móvil», Perfil → «Cómo se ve». */
export function BotonTema({ conTexto = false, className }: { conTexto?: boolean; className?: string }) {
  const [claro, setClaro] = useState<boolean | null>(null);

  useEffect(() => {
    const leer = () => setClaro(document.documentElement.hasAttribute("data-claro"));
    leer();
    // Si cambia por otro lado (el móvil, o «Cómo se ve» en Perfil), el botón lo sigue.
    const vigia = new MutationObserver(leer);
    vigia.observe(document.documentElement, { attributes: true, attributeFilter: ["data-claro"] });
    return () => vigia.disconnect();
  }, []);

  function cambiar() {
    const nuevo = claro ? "oscuro" : "claro";
    try {
      localStorage.setItem(CLAVE, nuevo);
    } catch {
      // Sin almacenamiento: vale para esta vez.
      document.documentElement.toggleAttribute("data-claro", nuevo === "claro");
    }
    (window as unknown as { jauriaTema?: () => void }).jauriaTema?.();
  }

  const texto = claro ? "Oscuro" : "Claro";
  return (
    <button
      type="button"
      onClick={cambiar}
      aria-label={claro ? "Pasar a oscuro" : "Pasar a claro"}
      title={claro ? "Pasar a oscuro" : "Pasar a claro"}
      className={cn("flex shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold text-muted-foreground hover:bg-tono/5 hover:text-foreground", className)}
    >
      {/* Hasta saber cuál está puesto, un hueco del mismo tamaño (para que no salte nada). */}
      {claro === null ? <span className="size-5" /> : claro ? <Moon className="size-5" /> : <Sun className="size-5" />}
      {conTexto ? texto : null}
    </button>
  );
}
