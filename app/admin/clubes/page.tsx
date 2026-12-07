import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { TablaDeClubes, type FilaTablaClubes } from "@/components/tabla-de-clubes";
import { Button } from "@/components/ui/button";
import { urlDeFoto } from "@/lib/fotos";
import { crearCliente } from "@/lib/supabase/server";
import type { ClubAdmin } from "@/app/admin/page";

export const metadata: Metadata = { title: "Todos los clubes" };

type Salud = {
  club_id: string;
  tipo: "club" | "grupo";
  plan: string | null;
  fundador: boolean | null;
  personas_7: number;
  salidas_30: number;
  ultima_actividad: string | null;
  estado: "activo" | "arrancando" | "parado";
};

// Todos los clubes y grupos en una tabla (en el ordenador) o en tarjetas (en el móvil), con lo que importa para
// llevar 10-20 clubes: estado, gente, uso, último movimiento y plan. Sale de las mismas funciones que la portada y «Salud».
export default async function TodosLosClubes() {
  const supabase = await crearCliente();
  const [{ data: clubes, error }, { data: salud }] = await Promise.all([supabase.rpc("admin_clubes"), supabase.rpc("admin_salud_clubes")]);
  const porId = new Map(((salud ?? []) as Salud[]).map((s) => [s.club_id, s]));
  const filas: FilaTablaClubes[] = ((clubes ?? []) as ClubAdmin[]).map((c) => {
    const s = porId.get(c.id);
    return {
      id: c.id,
      slug: c.slug,
      nombre: c.nombre,
      tipo: s?.tipo ?? "club",
      activo: c.activo,
      provincia: c.provincia,
      logo: urlDeFoto(c.logo_ruta, "pequena"),
      color: c.color,
      miembros: c.socios,
      presidencia: c.presidentes,
      avisos: c.avisos_abiertos,
      plan: s?.plan ?? null,
      fundador: Boolean(s?.fundador),
      estado: s?.estado ?? null,
      personas7: s?.personas_7 ?? 0,
      salidas30: s?.salidas_30 ?? 0,
      ultima: s?.ultima_actividad ?? c.ultima_salida,
      creado: c.creado_en,
    };
  });

  return (
    <div data-ancho className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titular text-3xl">Todos los clubes</h1>
          <p className="mt-1 text-muted-foreground">Toca uno para ver su ficha. Se ordena tocando la cabecera de cada columna.</p>
        </div>
        <Button asChild size="sm" className="h-11">
          <Link href="/admin/clubes/nuevo">
            <Plus />
            Nuevo club
          </Link>
        </Button>
      </header>
      {error ? <p className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">No se ha podido leer: {error.message}</p> : null}
      <TablaDeClubes filas={filas} />
    </div>
  );
}
