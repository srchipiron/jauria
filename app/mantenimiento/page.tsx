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
    <main className="siempre-oscuro bg-background fondo-club asfalto relative min-h-dvh overflow-x-clip px-4 pt-4 pb-10 sm:px-6 lg:flex lg:flex-col lg:justify-center lg:px-10 lg:py-10">
      <div className="mx-auto grid w-full max-w-md gap-4 lg:max-w-[min(72rem,max(56rem,calc((100dvh_-_29rem)*2.4)))] lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end lg:gap-x-12 lg:gap-y-8">
        <header className="text-center lg:col-start-1 lg:row-start-1 lg:text-left">
          <p className="rotulo mb-2 inline-flex items-center gap-2 text-primary">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            {enMantenimiento ? "Actualizando" : "Taller abierto"}
          </p>
          <h1 className="titular text-[2.6rem] leading-[0.9] sm:text-6xl lg:text-7xl [@media(min-width:1280px)_and_(min-height:860px)]:text-8xl">
            Estamos <span className="tinta lg:block">en boxes</span>
          </h1>
        </header>

        {/* El mensaje, cuándo volvemos y los consejos: en el móvil, el mensaje bajo el título y los consejos bajo el juego
            (el bloque se deshace con «contents» y los consejos van al final); en el ordenador, todo a la derecha del título. */}
        <div className="contents lg:col-start-2 lg:row-start-1 lg:block lg:border-l lg:border-tono/10 lg:pb-1 lg:pl-8">
          <div className="text-center lg:text-left">
            <p className="mx-auto max-w-md text-base leading-snug text-foreground/85 lg:mx-0 lg:max-w-xl lg:text-xl">{mensaje}</p>
            {vuelve ? (
              <p className="mt-3 text-lg">
                Volvemos hacia las <strong className="text-2xl text-primary">{vuelve}</strong>
              </p>
            ) : null}
          </div>
          <div className="order-last flex flex-col items-center text-center lg:order-none lg:items-start lg:text-left">
            <VueltaAutomatica enMantenimiento={enMantenimiento} />
          </div>
        </div>

        {/* Para hacer tiempo: el juego del caballete. En el ordenador, a lo ancho como un cuadro de mandos. */}
        <div className="flex justify-center lg:col-span-2 lg:row-start-2">
          <BoxesInteractivo />
        </div>
      </div>

      <p className="mt-10 flex items-center justify-center gap-2 text-muted-foreground lg:mt-8">
        <Simbolo className="size-5" />
        Jauría · la app para rodar en grupo
      </p>
    </main>
  );
}
