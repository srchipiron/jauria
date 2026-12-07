"use client";

import { ReaplicarTema } from "@/components/reaplicar-tema";

// Si una pantalla falla al cargar, esto es lo que se ve en vez de la página de error en inglés.
export default function ErrorDePantalla({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <ReaplicarTema />
      <h1 className="titular text-3xl">Algo ha fallado</h1>
      <p className="text-muted-foreground">No es cosa tuya. Prueba otra vez; si sigue igual, vuelve en unos minutos.</p>
      <button onClick={reset} className="min-h-12 rounded-xl bg-primary px-6 font-bold text-primary-foreground">
        Reintentar
      </button>
      <a href="/" className="text-sm underline">
        Ir al inicio
      </a>
    </main>
  );
}
