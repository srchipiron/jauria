import type { Metadata } from "next";
import { Taller, type DatosDelTaller } from "@/components/taller";
import { NOVEDADES } from "@/lib/novedades";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "El taller" };

// El taller de Jauría: los agentes de Claude que trabajan en la app, cada uno en su mesa (migración 92). Lo mismo que la
// página «El taller de Jauría» de Claude, con los datos en la base de datos para verlo desde aquí.
export default async function ElTaller() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_taller");
  return (
    <div data-ancho className="flex flex-col gap-6">
      <header>
        <h1 className="titular text-3xl">El taller</h1>
        <p className="mt-1 text-muted-foreground">Quién está trabajando en la app ahora mismo y qué ha hecho cada uno. Se actualiza solo.</p>
      </header>
      {error ? <p className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">No se ha podido leer el taller.</p> : null}
      <Taller
        inicial={{
          ...((data ?? { agentes: [], registro: [] }) as DatosDelTaller),
          // La pizarra dice siempre lo que está publicado de verdad (esta misma app).
          pizarra: { version: NOVEDADES[0]!.version, texto: NOVEDADES[0]!.titulo },
        }}
      />
    </div>
  );
}
