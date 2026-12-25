import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronRight, Map, Plus } from "lucide-react";
import { TarjetaSalida, Vacio } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLUMNAS_SALIDA, nombreVisible, type Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salidas" };

export default async function Salidas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const proponer = puede("salidas.organizar") || puede("salidas.proponer");

  const supabase = await crearCliente();
  const [{ data: salidas }, { data: mias }, { data: conjuntas }] = await Promise.all([
    supabase.from("salidas").select(COLUMNAS_SALIDA).eq("club_id", club.id).gte("fecha", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()).order("fecha"),
    // Sin las salidas en las que, al pasar lista, se marcó que no fue (lo mismo en las caras de quién va).
    supabase.from("asistencias").select("salida_id").eq("club_id", club.id).eq("usuario_id", usuario.id).not("fue", "is", false),
    // Salidas de otros clubes a las que han invitado a este (migración 121).
    supabase.rpc("salidas_conjuntas", { p_club: club.id }),
  ]);
  const deOtros = (conjuntas ?? []) as { invitacion: string; voy: boolean; estado: string }[];
  const voyConOtros = deOtros.filter((s) => s.voy).length;
  const osInvitan = deOtros.filter((s) => s.invitacion === "invitado").length;
  const voyA = new Set((mias ?? []).map((a) => a.salida_id as string));
  // Las caras de quién va a cada una (las primeras en apuntarse).
  const ids = ((salidas ?? []) as Salida[]).filter((s) => s.apuntados > 0).map((s) => s.id);
  const { data: van } = ids.length
    ? await supabase.from("asistencias").select("salida_id, usuario_id, perfiles(nombre, mote, foto_ruta)").in("salida_id", ids).not("fue", "is", false).order("apuntado_en").limit(1000)
    : { data: [] };
  type Va = { salida_id: string; usuario_id: string; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null };
  const gente = new globalThis.Map<string, { id: string; nombre: string; foto: string | null }[]>();
  for (const v of (van ?? []) as unknown as Va[]) {
    const lista = gente.get(v.salida_id) ?? [];
    if (lista.length < 4) lista.push({ id: v.usuario_id, nombre: nombreVisible(v.perfiles), foto: v.perfiles?.foto_ruta ?? null });
    gente.set(v.salida_id, lista);
  }

  return (
    <>
      {/* Título arriba y los dos accesos debajo, a partes iguales: en 375 px no caben en una sola fila. */}
      {/* En el ordenador, título a la izquierda y los accesos a la derecha, en la misma fila. */}
      <div data-pantalla-ancha className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="titular text-3xl lg:text-4xl">Salidas</h1>
        <div className="grid grid-cols-2 gap-2 lg:flex">
          <Button asChild variant="outline" className="h-12 lg:px-5">
            <Link href={`/c/${slug}/calendario`}>
              <CalendarDays />
              Calendario
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-12 lg:px-5">
            <Link href="/rutas">
              <Map />
              Rutas abiertas
            </Link>
          </Button>
        </div>
      </div>
      {proponer ? (
        <Button asChild size="lg" className="brillo lg:self-start lg:px-8">
          <Link href={`/c/${slug}/salidas/nueva`}>
            <Plus />
            {/* En un grupo, lo que propone un miembro ya es una salida de verdad (nace oficial). */}
            {puede("salidas.organizar") ? (club.tipo === "grupo" ? "Crear una salida" : "Crear una salida oficial") : club.tipo === "grupo" ? "Proponer una salida" : "Proponer una ruta libre"}
          </Link>
        </Button>
      ) : null}
      {deOtros.length ? (
        <Link href={`/c/${slug}/con-otros-clubes`} className="flex min-h-14 items-center gap-3 border-l-4 border-primary bg-card py-2 pr-3 pl-4 hover:bg-muted">
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Con otros clubes</span>
            <span className="text-sm text-muted-foreground">
              {osInvitan
                ? osInvitan === 1 ? "Os invitan a una salida: contesta si vais" : `Os invitan a ${osInvitan} salidas: contesta si vais`
                : voyConOtros === deOtros.length
                  ? voyConOtros === 1 ? "Vas a una salida de otros" : `Vas a ${voyConOtros} salidas de otros`
                  : deOtros.length === 1 ? "1 salida de otro club a la que podéis ir" : `${deOtros.length} salidas de otros clubes a las que podéis ir`}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}
      {/* Dos columnas en un ordenador ancho, con las tarjetas de cada fila a la misma altura. */}
      <div className="flex flex-col gap-3 xl:grid xl:grid-cols-2 xl:[&>a]:h-full xl:[&>a>*]:h-full">
        {salidas?.length ? (
          (salidas as Salida[]).map((salida) => (
            <TarjetaSalida key={salida.id} salida={salida} href={`/c/${slug}/salidas/${salida.id}`} voy={voyA.has(salida.id)} conAmbito tipo={club.tipo} gente={gente.get(salida.id)} />
          ))
        ) : (
          <Vacio>No hay salidas programadas.</Vacio>
        )}
      </div>
    </>
  );
}
