import type { Metadata } from "next";
import { Wrench } from "lucide-react";
import { Simbolo } from "@/components/marca";
import { Tacometro } from "@/app/mantenimiento/tacometro";
import { VueltaAutomatica } from "@/app/mantenimiento/vuelta";
import { hora } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Al ralentí", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// «Al ralentí»: lo que ve todo el mundo mientras la app se actualiza (modo actualización, que enciende la
// administración en /admin). Es el cuadro de una moto: el cuentavueltas hace el barrido de cuando das el contacto y se
// queda al ralentí, con la N verde (punto muerto) y la llave de revisión. Antes era «Estamos en boxes» con un juego;
// el 8/12/2026 el dueño pidió algo llamativo y quitar el juego («nadie se va a poner a jugar»).
export default async function AlRalenti() {
  const supabase = await crearCliente();
  const { data } = await supabase.from("estado_sitio").select("mantenimiento, mensaje, vuelve_hacia").maybeSingle();
  const enMantenimiento = Boolean(data?.mantenimiento);
  const vuelve = enMantenimiento && data?.vuelve_hacia && new Date(data.vuelve_hacia as string).getTime() > Date.now() ? hora(data.vuelve_hacia as string) : null;
  const mensaje =
    (enMantenimiento ? (data?.mensaje as string | null) : null) ??
    "Estamos poniendo Jauría a punto: aceite, cadena y un par de tornillos. El motor sigue en marcha; en un rato volvemos a rodar.";

  return (
    <main className="siempre-oscuro bg-background asfalto flex min-h-dvh flex-col items-center justify-center overflow-x-clip px-4 py-8 sm:px-6">
      <div className="flex w-full max-w-md flex-col items-center gap-5 text-center lg:max-w-5xl lg:flex-row lg:gap-16 lg:text-left">
        {/* El cuadro: cuentavueltas, pantalla y testigos. */}
        <div className="flex w-full max-w-sm shrink-0 flex-col items-center lg:max-w-md">
          <Tacometro />
          <div className="-mt-[18%] w-36 rounded-lg border border-tono/15 bg-black/40 px-3 py-2 text-center font-mono">
            <p className="text-[11px] tracking-[0.2em] text-muted-foreground">{vuelve ? "VOLVEMOS" : "VOLVEMOS EN"}</p>
            <p className="text-xl font-bold text-primary tabular-nums">{vuelve ?? "UN RATO"}</p>
          </div>
          <div className="mt-5 flex items-center gap-6 text-sm font-bold">
            <span className="flex items-center gap-2 text-exito">
              <span className="grid size-7 place-items-center rounded-full border-2 border-current font-titular text-base">N</span>
              Punto muerto
            </span>
            <span className="testigo-parpadea flex items-center gap-2 text-primary">
              <Wrench className="size-6" aria-hidden />
              Revisión
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 lg:items-start">
          <p className="rotulo inline-flex items-center gap-2 text-primary">
            <Simbolo className="size-5" />
            {enMantenimiento ? "Parada técnica" : "Taller abierto"}
          </p>
          <h1 className="titular text-6xl leading-[0.85] sm:text-7xl lg:text-8xl">
            Al <span className="tinta">ralentí</span>
          </h1>
          <p className="max-w-md text-lg leading-snug text-foreground/85 lg:text-xl">{mensaje}</p>
          <VueltaAutomatica enMantenimiento={enMantenimiento} />
        </div>
      </div>
    </main>
  );
}
