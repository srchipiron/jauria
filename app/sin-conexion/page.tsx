import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { Marca } from "@/components/marca";

export const metadata: Metadata = { title: "Sin conexión", robots: { index: false, follow: false } };

// Lo que enseña la app cuando no hay red (la guarda el ayudante del navegador, `public/sw.js`). Sin datos de nadie: la
// misma para todos. «Volver a intentarlo» recarga la pantalla que se quería abrir.
export default function SinConexion() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
      <Marca />
      <WifiOff className="size-16 text-primary" />
      <div>
        <h1 className="titular text-4xl">Sin cobertura</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          No hay conexión ahora mismo. En cuanto vuelva, toca el botón y sigues donde estabas.
        </p>
      </div>
      {/* Un enlace a la misma página recarga sin JavaScript; con él, vuelve a la pantalla que se quería abrir. */}
      <a href="" className="brillo flex h-14 w-full items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
        Volver a intentarlo
      </a>
    </main>
  );
}
