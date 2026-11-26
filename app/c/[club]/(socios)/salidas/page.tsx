import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Map, Plus } from "lucide-react";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salidas" };

export default async function Salidas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const proponer = puede("salidas.organizar") || puede("salidas.proponer");

  const supabase = await crearCliente();
  const [{ data: salidas }, { data: mias }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).gte("fecha", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()).order("fecha"),
    supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id),
  ]);
  const voyA = new Set((mias ?? []).map((a) => a.salida_id as string));

  return (
    <>
      {/* Título arriba y los dos accesos debajo, a partes iguales: en 375 px no caben en una sola fila. */}
      <div className="flex flex-col gap-3">
        <h1 className="titular text-3xl">Salidas</h1>
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline" className="h-12">
            <Link href={`/c/${slug}/calendario`}>
              <CalendarDays />
              Calendario
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-12">
            <Link href="/rutas">
              <Map />
              Otros clubes
            </Link>
          </Button>
        </div>
      </div>
      {proponer ? (
        <Button asChild size="lg" className="brillo">
          <Link href={`/c/${slug}/salidas/nueva`}>
            <Plus />
            {/* En un grupo, lo que propone un miembro ya es una salida de verdad (nace oficial). */}
            {puede("salidas.organizar") ? (club.tipo === "grupo" ? "Crear una salida" : "Crear una salida oficial") : club.tipo === "grupo" ? "Proponer una salida" : "Proponer una ruta libre"}
          </Link>
        </Button>
      ) : null}
      <div className="flex flex-col gap-3">
        {salidas?.length ? (
          (salidas as Salida[]).map((salida) => (
            <TarjetaSalida key={salida.id} salida={salida} href={`/c/${slug}/salidas/${salida.id}`} voy={voyA.has(salida.id)} conAmbito tipo={club.tipo} />
          ))
        ) : (
          <Vacio>No hay salidas programadas.</Vacio>
        )}
      </div>
    </>
  );
}
