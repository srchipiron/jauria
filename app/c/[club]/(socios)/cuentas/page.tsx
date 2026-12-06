import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cuentas } from "@/components/cuentas";
import { COLUMNAS_MOVIMIENTO, type Movimiento } from "@/lib/cuentas";
import { isoAFechaLocal } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, usaCuotas } from "@/lib/tipos";

export const metadata: Metadata = { title: "Cuentas del club" };

// Las cuentas del club (migración 116): lo que entra y lo que sale, con su justificante. Solo para quien gestiona
// socios. Las cuotas y las inscripciones cobradas entran solas.
export default async function PaginaCuentas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !puede("socios.gestionar")) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase
    .from("movimientos")
    .select(COLUMNAS_MOVIMIENTO)
    .eq("club_id", club.id)
    .order("fecha", { ascending: false })
    .order("anotado_en", { ascending: false })
    .limit(20000);
  const hoy = isoAFechaLocal(new Date().toISOString()).slice(0, 10);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Cuentas del club</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Lo que entra y lo que sale, con la foto del ticket. Las cuotas y las inscripciones cobradas se apuntan solas.
        </p>
      </div>
      <Cuentas slug={slug} hoy={hoy} movimientos={(data ?? []) as Movimiento[]} usaCuotas={usaCuotas(club)} />
    </>
  );
}
