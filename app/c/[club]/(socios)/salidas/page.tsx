import type { Metadata } from "next";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salidas" };

export default async function Salidas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario } = await exigirSocio(slug);

  const supabase = await crearCliente();
  const [{ data: salidas }, { data: mias }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).gte("fecha", new Date().toISOString()).order("fecha"),
    supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id),
  ]);
  const voyA = new Set((mias ?? []).map((a) => a.salida_id as string));

  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Salidas</h1>
      <div className="flex flex-col gap-3">
        {salidas?.length ? (
          (salidas as Salida[]).map((salida) => (
            <TarjetaSalida key={salida.id} salida={salida} href={`/c/${slug}/salidas/${salida.id}`} voy={voyA.has(salida.id)} conAmbito />
          ))
        ) : (
          <Vacio>No hay salidas programadas.</Vacio>
        )}
      </div>
    </>
  );
}
