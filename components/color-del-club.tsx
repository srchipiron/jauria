"use client";

import { useEffect, useRef, useState } from "react";
import { colorDelLogo } from "@/lib/color-del-logo";
import { COLORES_DE_CLUB } from "@/lib/tipos";

/**
 * El color del club o del grupo, en «Web del club». Al subir el logo, la app mira qué color manda en él y lo deja
 * elegido (se avisa debajo); se cambia como siempre, tocando otro. Mientras se elige, la pantalla ya se ve de ese color.
 */
export function ColorDelClub({ actual, leyenda }: { actual: string; leyenda: string }) {
  const deSiempre = COLORES_DE_CLUB.some((c) => c.valor === actual.toLowerCase());
  const [elegido, setElegido] = useState(deSiempre ? actual.toLowerCase() : "otro");
  const [otro, setOtro] = useState(deSiempre ? "#f97316" : actual);
  const [delLogo, setDelLogo] = useState<"puesto" | "sin-color" | null>(null);
  const caja = useRef<HTMLFieldSetElement>(null);

  // El logo se elige en el mismo formulario: `SelectorDeFotos` avisa con «fotos-elegidas».
  useEffect(() => {
    const formulario = caja.current?.form;
    if (!formulario) return;
    const alElegir = async (evento: Event) => {
      const { nombre, ficheros } = (evento as CustomEvent<{ nombre: string; ficheros: Blob[] }>).detail;
      if (nombre !== "logo" || !ficheros[0]) return;
      const color = await colorDelLogo(ficheros[0]);
      if (!color) return setDelLogo("sin-color");
      if (COLORES_DE_CLUB.some((c) => c.valor === color)) setElegido(color);
      else {
        setElegido("otro");
        setOtro(color);
      }
      setDelLogo("puesto");
    };
    formulario.addEventListener("fotos-elegidas", alElegir);
    return () => formulario.removeEventListener("fotos-elegidas", alElegir);
  }, []);

  // La pantalla se tiñe ya del color elegido, para verlo antes de guardar.
  const color = elegido === "otro" ? otro : elegido;
  useEffect(() => {
    const fondo = caja.current?.closest<HTMLElement>(".fondo-club");
    fondo?.style.setProperty("--primary", color);
  }, [color]);
  // Al salir sin guardar, vuelve el color guardado (el menú y lo demás no se vuelven a pintar solos).
  const guardado = useRef(actual);
  useEffect(() => {
    guardado.current = actual;
  }, [actual]);
  useEffect(() => {
    const fondo = caja.current?.closest<HTMLElement>(".fondo-club");
    return () => fondo?.style.setProperty("--primary", guardado.current);
  }, []);

  return (
    <fieldset ref={caja}>
      <legend className="mb-1.5 text-sm font-medium">{leyenda}</legend>
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
        {COLORES_DE_CLUB.map(({ valor, nombre }) => (
          <label key={valor} className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-input p-2 text-xs font-medium has-checked:border-foreground has-checked:bg-muted">
            <input
              type="radio"
              name="color"
              value={valor}
              checked={elegido === valor}
              onChange={() => (setElegido(valor), setDelLogo(null))}
              className="sr-only"
            />
            <span className="size-8 rounded-full" style={{ background: valor }} />
            {nombre}
          </label>
        ))}
      </div>
      <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-lg border border-input p-3 has-checked:border-foreground has-checked:bg-muted">
        <input
          type="radio"
          name="color"
          value="otro"
          checked={elegido === "otro"}
          onChange={() => (setElegido("otro"), setDelLogo(null))}
          className="size-5 shrink-0 accent-(--primary)"
        />
        <span className="flex-1 font-semibold">Otro color</span>
        <input
          type="color"
          name="color_otro"
          value={otro}
          onChange={(e) => (setOtro(e.target.value), setElegido("otro"), setDelLogo(null))}
          aria-label="Elegir otro color"
          className="h-9 w-14 cursor-pointer rounded border border-input bg-transparent"
        />
      </label>
      <p aria-live="polite" className="mt-2 text-sm text-muted-foreground empty:hidden">
        {delLogo === "puesto"
          ? "Color sacado de vuestro logo. Si no os convence, tocad otro."
          : delLogo === "sin-color"
            ? "Vuestro logo es en blanco y negro: dejamos el color que teníais. Elegid el que queráis."
            : null}
      </p>
    </fieldset>
  );
}
