"use client";

import { useEffect, useState } from "react";

// Consejos de taller para la espera, uno cada pocos segundos.
const CONSEJOS = [
  "Mientras esperas: ¿cuánto hace que no miras la presión de las ruedas?",
  "Mientras esperas: una cadena limpia y engrasada dura el doble.",
  "Mientras esperas: revisa que el casco no tenga más de cinco años.",
  "Mientras esperas: el líquido de frenos se cambia cada dos años.",
  "Mientras esperas: lleva siempre el contacto de emergencia en tu perfil.",
];

/** Pregunta cada 20 segundos si la app ya ha vuelto; cuando vuelve, recarga sola. */
export function VueltaAutomatica() {
  const [consejo, setConsejo] = useState(0);

  useEffect(() => {
    const reloj = setInterval(async () => {
      try {
        const respuesta = await fetch("/mantenimiento/estado", { cache: "no-store" });
        const { mantenimiento } = (await respuesta.json()) as { mantenimiento: boolean };
        if (!mantenimiento) window.location.reload();
      } catch {
        // Sin conexión un momento: se vuelve a intentar.
      }
    }, 20000);
    const otro = setInterval(() => setConsejo((c) => (c + 1) % CONSEJOS.length), 7000);
    return () => {
      clearInterval(reloj);
      clearInterval(otro);
    };
  }, []);

  return (
    <div className="mt-8 flex max-w-sm flex-col items-center gap-2">
      <p key={consejo} aria-live="polite" className="aparece text-muted-foreground">
        {CONSEJOS[consejo]}
      </p>
      <p className="text-sm text-muted-foreground/80">No hace falta que hagas nada: esta pantalla se recarga sola cuando volvamos.</p>
    </div>
  );
}
