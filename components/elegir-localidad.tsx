"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";

export type Localidad = { nombre: string; provincia: string; lat: number; lon: number };

/**
 * Elegir un pueblo o ciudad de verdad (de la lista de `/api/localidades`): se escribe, salen los que encajan y se toca
 * uno. Manda `localidad` y `provincia` (ocultos) para el formulario. Quien escribe su pueblo entero y sigue sin tocar la
 * lista no se queda atascado (pasó el 21/12/2026): va también lo escrito y el servidor lo da por bueno si solo hay uno. El punto exacto lo afina luego cada club en «Web del club».
 */
export function ElegirLocalidad({ id = "localidad", ayuda, alElegir }: { id?: string; ayuda?: string; alElegir?: (l: Localidad) => void }) {
  const [texto, setTexto] = useState("");
  const [elegida, setElegida] = useState<Localidad | null>(null);
  const [lista, setLista] = useState<Localidad[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [marcada, setMarcada] = useState(0);
  const idLista = useId();
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (elegida || texto.trim().length < 2) {
      setLista([]);
      return;
    }
    const corta = new AbortController();
    const reloj = setTimeout(async () => {
      try {
        const r = await fetch(`/api/localidades?q=${encodeURIComponent(texto.trim())}`, { signal: corta.signal });
        const datos = (await r.json()) as Localidad[];
        setLista(datos);
        setMarcada(0);
        setAbierta(true);
      } catch {
        // Cortada o sin conexión: se queda la lista de antes.
      }
    }, 180);
    return () => {
      clearTimeout(reloj);
      corta.abort();
    };
  }, [texto, elegida]);

  // Al tocar fuera, se cierra.
  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierta(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, []);

  const tecleado = texto.trim();
  const elegir = (l: Localidad) => {
    setElegida(l);
    setTexto(`${l.nombre} (${l.provincia})`);
    setAbierta(false);
    alElegir?.(l);
  };

  return (
    <div ref={contenedor} className="relative">
      <Input
        id={id}
        role="combobox"
        aria-expanded={abierta && lista.length > 0}
        aria-controls={idLista}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Escribe y elige: Níjar, Vera…"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setElegida(null);
        }}
        onFocus={() => lista.length && setAbierta(true)}
        onKeyDown={(e) => {
          if (!abierta || !lista.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setMarcada((m) => (m + 1) % lista.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setMarcada((m) => (m - 1 + lista.length) % lista.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            elegir(lista[marcada]!);
          } else if (e.key === "Escape") {
            setAbierta(false);
          }
        }}
      />
      <input type="hidden" name="localidad" value={elegida?.nombre ?? ""} />
      <input type="hidden" name="provincia" value={elegida?.provincia ?? ""} />
      <input type="hidden" name="localidad_escrita" value={elegida ? "" : tecleado} />
      {abierta && !elegida ? (
        <ul id={idLista} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-xl border border-tono/10 bg-card shadow-lg">
          {lista.length ? (
            lista.map((l, i) => (
              <li
                key={`${l.nombre}|${l.provincia}`}
                role="option"
                aria-selected={i === marcada}
                // Con «click» y no al posar el dedo: así se puede arrastrar la lista sin elegir el primero que se roza.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => elegir(l)}
                className={`flex min-h-12 cursor-pointer items-center gap-2 px-4 py-2 ${i === marcada ? "bg-primary/15" : ""}`}
              >
                <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>
                  {l.nombre} <span className="text-muted-foreground">· {l.provincia}</span>
                </span>
              </li>
            ))
          ) : (
            <li className="px-4 py-3 text-sm text-muted-foreground">No lo encontramos. Prueba con el nombre del municipio.</li>
          )}
        </ul>
      ) : null}
      {ayuda ? <p className="mt-1.5 text-sm text-muted-foreground">{ayuda}</p> : null}
    </div>
  );
}
