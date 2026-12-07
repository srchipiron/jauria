import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaCorta } from "@/lib/formato";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Salud de los clubes" };

type Fila = {
  club_id: string;
  slug: string;
  nombre: string;
  tipo: "club" | "grupo";
  activo: boolean;
  creado_en: string;
  plan: string | null;
  fundador: boolean | null;
  pagado_hasta: string | null;
  miembros: number;
  altas_30: number;
  salidas_30: number;
  salidas_futuras: number;
  mensajes_30: number;
  noticias_30: number;
  personas_7: number;
  personas_30: number;
  ultima_actividad: string | null;
  estado: "activo" | "arrancando" | "parado";
};

const ESTADO = {
  activo: { texto: "Activo", variante: "exito" as const, ayuda: "Hubo una salida en los últimos 30 días o 3 o más personas entran en la app." },
  arrancando: { texto: "Arrancando", variante: "neutro" as const, ayuda: "Creado hace menos de 30 días y aún sin uso de verdad." },
  parado: { texto: "Parado", variante: "aviso" as const, ayuda: "Ni salidas ni gente en la app en 30 días: conviene llamarles." },
};

// Para el plan de negocio: en abril de 2027 cada club confirma si paga (con menos de 6, ese año no se cobra). Aquí se
// ve, club a club, cuáles se usan de verdad y cuáles se han quedado parados, para echarles una mano a tiempo.
export default async function SaludDeLosClubes() {
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("admin_salud_clubes");
  const filas = ((data ?? []) as Fila[]).filter((f) => f.activo);
  const clubes = filas.filter((f) => f.tipo === "club");
  const cuenta = (lista: Fila[], estado: Fila["estado"]) => lista.filter((f) => f.estado === estado).length;
  const activosDePago = cuenta(clubes, "activo");

  return (
    <>
      <header>
        <h1 className="titular text-3xl">Salud de los clubes</h1>
        <p className="mt-1 text-muted-foreground">Quién usa Jauría de verdad. Los números de personas salen de las métricas de uso (quien no las ha apagado).</p>
      </header>

      {error ? <p className="border-l-4 border-destructive py-1.5 pl-3 text-sm text-destructive">No se ha podido leer: {error.message}</p> : null}

      <section className="grid grid-cols-3 gap-2">
        {(["activo", "arrancando", "parado"] as const).map((e) => (
          <Card key={e} className="flex flex-col items-center gap-1 p-3 text-center">
            <span className="text-3xl font-black tabular-nums">{cuenta(filas, e)}</span>
            <Badge variant={ESTADO[e].variante}>{ESTADO[e].texto}</Badge>
          </Card>
        ))}
      </section>

      <Card className={activosDePago >= 6 ? "border-exito/50 bg-exito/10" : "border-primary/50 bg-primary/10"}>
        <p className="font-black">Camino a mayo de 2027</p>
        <p className="mt-1">
          {activosDePago === 1 ? "1 club (de los que pagarían) está activo" : `${activosDePago} clubes (de los que pagarían) están activos`}. Hacen falta al
          menos 6 que confirmen en abril para cobrar ese año.
          {activosDePago >= 6 ? " Vais bien." : ` Faltan ${6 - activosDePago}.`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">Los grupos de amigos no cuentan: siguen gratis.</p>
      </Card>

      <section>
        <TituloSeccion>Club a club</TituloSeccion>
        {filas.length ? (
          <ul className="flex flex-col gap-2">
            {filas.map((f) => (
              <li key={f.club_id}>
                <Link href={`/admin/clubes/${f.club_id}`} className="flex items-center gap-3 rounded-xl border bg-card p-4 hover:bg-muted">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{f.nombre}</span>
                      <Badge variant={ESTADO[f.estado].variante}>{ESTADO[f.estado].texto}</Badge>
                      <Badge variant="neutro">{f.tipo === "grupo" ? "Grupo" : "Club"}</Badge>
                      {f.fundador ? <Badge variant="neutro">Fundador</Badge> : null}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {f.miembros} {f.miembros === 1 ? "miembro" : "miembros"}
                      {f.altas_30 ? ` (+${f.altas_30} este mes)` : ""} · {f.personas_7} en la app esta semana, {f.personas_30} este mes
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {f.salidas_30} {f.salidas_30 === 1 ? "salida" : "salidas"} en 30 días · {f.salidas_futuras} a la vista · {f.mensajes_30} mensajes ·{" "}
                      {f.noticias_30} noticias
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {f.ultima_actividad ? `Último movimiento: ${fechaCorta(f.ultima_actividad)}` : "Sin movimiento todavía"} · alta {fechaCorta(f.creado_en)}
                      {f.pagado_hasta ? ` · pagado hasta ${fechaCorta(f.pagado_hasta)}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Todavía no hay clubes activos.</Vacio>
        )}
      </section>

      <section className="text-sm text-muted-foreground">
        {(["activo", "arrancando", "parado"] as const).map((e) => (
          <p key={e}>
            <strong>{ESTADO[e].texto}:</strong> {ESTADO[e].ayuda}
          </p>
        ))}
      </section>
    </>
  );
}
