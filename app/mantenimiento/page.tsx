import type { Metadata } from "next";
import { BoxesInteractivo } from "@/components/boxes-interactivo";
import { Simbolo } from "@/components/marca";
import { VueltaAutomatica } from "@/app/mantenimiento/vuelta";
import { hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estamos en boxes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// «Estamos en boxes»: lo que ve todo el mundo mientras la app se actualiza (modo actualización, que enciende la
// administración en /admin). En el móvil, arriba lo justo y el juego entero a la vista; en el ordenador, a dos columnas.
export default async function EnBoxes() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mantenimiento, mensaje, vuelve_hacia").maybeSingle();
  const enMantenimiento = Boolean(data?.mantenimiento);
  const vuelve = enMantenimiento && data?.vuelve_hacia && new Date(data.vuelve_hacia as string).getTime() > Date.now() ? hora(data.vuelve_hacia as string) : null;
  const mensaje =
    (enMantenimiento ? (data?.mensaje as string | null) : null) ?? "Le estamos poniendo a punto el motor a Jauría. Cambio de aceite, cadena tensada y en un rato volvemos a rodar.";

  return (
    <main className="siempre-oscuro bg-background fondo-club asfalto relative min-h-dvh overflow-x-clip px-4 pt-4 pb-10 sm:px-6 lg:flex lg:flex-col lg:justify-center lg:py-12">
      <div className="mx-auto grid w-full max-w-md gap-4 lg:max-w-5xl lg:grid-cols-[1fr_28rem] lg:gap-x-14 lg:gap-y-2">
        <header className="text-center lg:col-start-1 lg:row-start-1 lg:self-end lg:text-left">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-0.5 text-sm font-bold text-primary">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            {enMantenimiento ? "Actualizando" : "Taller abierto"}
          </p>
          <h1 className="titular text-[2.6rem] leading-[0.9] sm:text-6xl lg:text-8xl">
            Estamos <span className="tinta">en boxes</span>
          </h1>
          <p className="mx-auto mt-2 max-w-md text-base leading-snug text-foreground/85 lg:mx-0 lg:mt-6 lg:text-2xl">{mensaje}</p>
          {vuelve ? (
            <p className="canto mt-4 inline-block rounded-2xl px-5 py-2 text-lg">
              Volvemos hacia las <strong className="text-2xl text-primary">{vuelve}</strong>
            </p>
          ) : null}
        </header>

        {/* Para hacer tiempo: el juego del caballete (gas, marchas, llamas, reto de 0 a 100 y la rueda que gira con el dedo). */}
        <div className="flex justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:items-center">
          <BoxesInteractivo />
        </div>

        {/* Consejos y aviso de vuelta: debajo del juego en el móvil; junto al título en el ordenador. */}
        <div className="flex flex-col items-center text-center lg:col-start-1 lg:row-start-2 lg:items-start lg:self-start lg:text-left">
          <VueltaAutomatica enMantenimiento={enMantenimiento} />
        </div>
      </div>

      <p className="mt-10 flex items-center justify-center gap-2 text-muted-foreground">
        <Simbolo className="size-5" />
        Jauría · la app para rodar en grupo
      </p>
    </main>
  );
}
