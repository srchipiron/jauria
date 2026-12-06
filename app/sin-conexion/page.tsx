import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { Marca } from "@/components/marca";

export const metadata: Metadata = { title: "Sin conexión", robots: { index: false, follow: false } };

// Lo que enseña la app cuando no hay red (la guarda el ayudante del navegador, `public/sw.js`). Sin datos de nadie: la
// misma para todos. «Volver a intentarlo» recarga la pantalla que se quería abrir.
const LISTAR_HOJAS = `(async () => {
  try {
    const cache = await caches.open("jauria-hojas");
    const lista = document.getElementById("lista-hojas");
    let hay = 0;
    for (const peticion of await cache.keys()) {
      const r = await cache.match(peticion);
      const hasta = r && r.headers.get("X-Jauria-Hasta");
      if (!hasta || new Date(hasta).getTime() < Date.now()) continue;
      const a = document.createElement("a");
      a.href = new URL(peticion.url).pathname;
      a.textContent = decodeURIComponent(r.headers.get("X-Jauria-Titulo") || "Salida");
      a.className = "flex min-h-14 items-center rounded-xl border-2 border-primary px-4 font-bold text-primary";
      const li = document.createElement("li");
      li.appendChild(a);
      lista.appendChild(li);
      hay++;
    }
    if (hay) document.getElementById("hojas").hidden = false;
  } catch (e) {}
})();`;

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
      {/* Las hojas de ruta guardadas para ir sin cobertura (public/sw.js): las pinta este trozo de código, que va dentro
          de la página porque sin red no se puede cargar nada más. Sin hojas, no sale nada. */}
      <section id="hojas" hidden className="w-full text-left">
        <h2 className="text-lg font-bold">Tus salidas guardadas en el móvil</h2>
        <p className="text-sm text-muted-foreground">La hora, las paradas, la ruta y a quién llamar, sin red.</p>
        <ul id="lista-hojas" className="mt-2 flex flex-col gap-2" />
      </section>
      <script dangerouslySetInnerHTML={{ __html: LISTAR_HOJAS }} />
      {/* Un enlace a la misma página recarga sin JavaScript; con él, vuelve a la pantalla que se quería abrir. */}
      <a href="" className="brillo flex h-14 w-full items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
        Volver a intentarlo
      </a>
    </main>
  );
}
