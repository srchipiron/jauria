"use client";

import { useEffect, useRef, useState } from "react";

// Consejos de taller para la espera, uno cada pocos segundos.
const CONSEJOS = [
  "Mientras esperas: ¿cuánto hace que no miras la presión de las ruedas?",
  "Mientras esperas: una cadena limpia y engrasada dura el doble.",
  "Mientras esperas: revisa que el casco no tenga más de cinco años.",
  "Mientras esperas: el líquido de frenos se cambia cada dos años.",
  "Mientras esperas: lleva siempre el contacto de emergencia en tu perfil.",
];

/** Si alguien ha tocado la pantalla en este tiempo, está jugando: no se le recarga la página de golpe. */
const JUGANDO_MS = 45_000;

/**
 * Pregunta cada 20 segundos si la app ya ha vuelto. Si quien espera no está tocando nada, entra sola; si está
 * jugando, no le corta la partida: le enseña «Ya hemos vuelto» con un botón para entrar cuando quiera.
 * Si la pantalla se abre sin que la app esté en boxes (para jugar o enseñarla), no pregunta ni recarga nada.
 */
export function VueltaAutomatica({ enMantenimiento }: { enMantenimiento: boolean }) {
  const [consejo, setConsejo] = useState(0);
  const [hemosVuelto, setHemosVuelto] = useState(false);
  const ultimoToque = useRef(0);

  useEffect(() => {
    const otro = setInterval(() => setConsejo((c) => (c + 1) % CONSEJOS.length), 7000);
    if (!enMantenimiento) return () => clearInterval(otro);

    const alTocar = () => (ultimoToque.current = Date.now());
    window.addEventListener("pointerdown", alTocar, { passive: true });
    window.addEventListener("keydown", alTocar);
    const reloj = setInterval(async () => {
      try {
        const respuesta = await fetch("/mantenimiento/estado", { cache: "no-store" });
        const { mantenimiento } = (await respuesta.json()) as { mantenimiento: boolean };
        if (mantenimiento) return;
        if (Date.now() - ultimoToque.current > JUGANDO_MS) window.location.replace("/");
        else setHemosVuelto(true);
      } catch {
        // Sin conexión un momento: se vuelve a intentar.
      }
    }, 20000);
    return () => {
      clearInterval(reloj);
      clearInterval(otro);
      window.removeEventListener("pointerdown", alTocar);
      window.removeEventListener("keydown", alTocar);
    };
  }, [enMantenimiento]);

  return (
    <div className="mt-2 flex max-w-sm flex-col items-center gap-2 lg:mt-4 lg:items-start">
      {hemosVuelto ? (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md flex-col items-center gap-2 rounded-2xl border border-exito/50 bg-background/95 p-4 shadow-2xl backdrop-blur">
          <p className="text-lg font-bold">¡Ya hemos vuelto!</p>
          <a href="/" className="flex h-12 w-full items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
            Entrar en Jauría
          </a>
        </div>
      ) : null}
      <p key={consejo} aria-live="polite" className="aparece text-muted-foreground">
        {CONSEJOS[consejo]}
      </p>
      {enMantenimiento ? (
        <p className="text-sm text-muted-foreground/80">No hace falta que hagas nada: cuando volvamos te avisamos aquí mismo.</p>
      ) : (
        <p className="text-sm text-muted-foreground/80">
          Ahora mismo la app está abierta: esto es solo el juego de la espera.{" "}
          <a href="/" className="font-semibold text-primary underline">
            Ir a Jauría
          </a>
        </p>
      )}
    </div>
  );
}
