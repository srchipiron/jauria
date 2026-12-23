"use client";

import { useEffect, useState } from "react";

// Consejos de taller para la espera, uno cada pocos segundos.
const CONSEJOS = [
  "Mientras tanto: ¿cuánto hace que no miras la presión de las ruedas?",
  "Mientras tanto: una cadena limpia y engrasada dura el doble.",
  "Mientras tanto: revisa que el casco no tenga más de cinco años.",
  "Mientras tanto: el líquido de frenos se cambia cada dos años.",
  "Mientras tanto: lleva siempre el contacto de emergencia en tu perfil.",
];

/**
 * Pregunta cada 20 segundos si la app ya ha vuelto y, en cuanto vuelve, entra sola.
 * Si la pantalla se abre sin que la app esté parada (para verla o enseñarla), no pregunta ni recarga nada.
 */
export function VueltaAutomatica({ enMantenimiento }: { enMantenimiento: boolean }) {
  const [consejo, setConsejo] = useState(0);

  useEffect(() => {
    const otro = setInterval(() => setConsejo((c) => (c + 1) % CONSEJOS.length), 7000);
    if (!enMantenimiento) return () => clearInterval(otro);
    const reloj = setInterval(async () => {
      try {
        const respuesta = await fetch("/mantenimiento/estado", { cache: "no-store" });
        const { mantenimiento, bd } = (await respuesta.json()) as { mantenimiento: boolean; bd?: boolean };
        // Con la base de datos reiniciándose, «mantenimiento» también sale en falso: hasta que no conteste, se espera.
        if (!mantenimiento && bd) window.location.replace("/");
      } catch {
        // Sin conexión un momento: se vuelve a intentar.
      }
    }, 20000);
    return () => {
      clearInterval(reloj);
      clearInterval(otro);
    };
  }, [enMantenimiento]);

  return (
    <div className="flex max-w-sm flex-col items-center gap-2 lg:items-start">
      <p key={consejo} aria-live="polite" className="aparece text-muted-foreground">
        {CONSEJOS[consejo]}
      </p>
      {enMantenimiento ? (
        <p className="text-sm text-muted-foreground/80">No hace falta que hagas nada: cuando volvamos, la app se abre sola.</p>
      ) : (
        <p className="text-sm text-muted-foreground/80">
          Ahora mismo la app está abierta: esta es solo la pantalla de cuando paramos.{" "}
          <a href="/" className="font-semibold text-primary underline">
            Ir a Jauría
          </a>
        </p>
      )}
    </div>
  );
}
