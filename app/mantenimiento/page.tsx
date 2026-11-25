import type { Metadata } from "next";
import { BoxesInteractivo } from "@/components/boxes-interactivo";
import { Simbolo } from "@/components/marca";
import { VueltaAutomatica } from "@/app/mantenimiento/vuelta";
import { hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Estamos en boxes", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// «Estamos en boxes»: lo que ve todo el mundo mientras la app se actualiza (modo actualización, que enciende la
// administración en /admin). Se comprueba sola cada poco y, cuando la app vuelve, recarga.
export default async function EnBoxes() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mantenimiento, mensaje, vuelve_hacia").maybeSingle();
  const vuelve = data?.vuelve_hacia && new Date(data.vuelve_hacia as string).getTime() > Date.now() ? hora(data.vuelve_hacia as string) : null;

  return (
    <main className="fondo-club asfalto relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
      <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1 font-bold text-primary">
        <span className="size-2 animate-pulse rounded-full bg-primary" />
        Actualizando
      </p>
      <h1 className="titular text-6xl sm:text-7xl">
        Estamos
        <br />
        <span className="tinta">en boxes</span>
      </h1>
      <p className="mt-5 max-w-md text-xl leading-relaxed text-foreground/90">
        {(data?.mensaje as string | null) ?? "Le estamos poniendo a punto el motor a Jauría. Cambio de aceite, cadena tensada y en un rato volvemos a rodar."}
      </p>
      {vuelve ? (
        <p className="canto mt-6 rounded-2xl px-6 py-3 text-lg">
          Volvemos hacia las <strong className="text-2xl text-primary">{vuelve}</strong>
        </p>
      ) : null}

      {/* Para hacer tiempo: el juego del caballete (gas, marchas, chispas y la rueda que se gira con el dedo). */}
      <div className="mt-10 flex w-full justify-center">
        <BoxesInteractivo />
      </div>

      <VueltaAutomatica enMantenimiento={Boolean(data?.mantenimiento)} />

      <p className="mt-12 inline-flex items-center gap-2 text-muted-foreground">
        <Simbolo className="size-5" />
        Jauría · la app para rodar en grupo
      </p>
    </main>
  );
}
