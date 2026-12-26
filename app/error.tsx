"use client";

import { ReaplicarTema } from "@/components/reaplicar-tema";
import { useFalloDePantalla } from "@/lib/fallo-de-pantalla";

// Si una pantalla falla al cargar, esto es lo que se ve en vez de la página de error en inglés.
export default function ErrorDePantalla({ error }: { error: Error & { digest?: string } }) {
  const { titulo, texto, reintentar } = useFalloDePantalla(error);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <ReaplicarTema />
      <h1 className="titular text-3xl">{titulo ?? "Algo ha fallado"}</h1>
      <p role="status" className="text-muted-foreground">
        {texto ?? "No es cosa tuya. Prueba otra vez; si sigue igual, vuelve en unos minutos."}
      </p>
      <button type="button" onClick={reintentar} className="min-h-12 rounded-xl bg-primary px-6 font-bold text-primary-foreground">
        Reintentar
      </button>
      <a href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">
        Ir al inicio
      </a>
    </main>
  );
}
