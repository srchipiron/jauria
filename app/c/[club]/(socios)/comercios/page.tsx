import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { IdCard } from "lucide-react";
import { esClub } from "@/lib/tipos";
import { CamposComercio, TarjetaComercio } from "@/components/comercios";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { crearComercio } from "@/lib/acciones-comercios";
import { COLUMNAS_COMERCIO, type Comercio } from "@/lib/comercios";
import { exigirSocio } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { CandadoDePlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Descuentos" };

// Descuentos: talleres, tiendas y bares que colaboran con el club y hacen descuento a los socios.
// Los lleva quien publica noticias o administra el club (lo decide la base de datos).
export default async function Comercios({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  // Los descuentos con el carné son de clubes, no de un grupo de amigos.
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  const lleva = puede("noticias.publicar") || puede("club.administrar");

  const supabase = await crearCliente();
  const [conPlan, { data }] = await Promise.all([
    clubConPlan(club.id),
    supabase.from("comercios").select(COLUMNAS_COMERCIO).eq("club_id", club.id).order("nombre"),
  ]);
  const comercios = (data ?? []) as Comercio[];

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Descuentos</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          Talleres, tiendas y bares que colaboran con el club. Para el descuento, enseña tu carné.
        </p>
        {puede("privado.ver") ? (
          <Link href={`/c/${slug}/carne`} className="mt-3 inline-flex h-11 items-center gap-2 rounded-full border px-4 font-semibold hover:bg-muted">
            <IdCard className="size-5 text-primary" />
            Ver mi carné
          </Link>
        ) : null}
      </div>

      {/* En el ordenador, los comercios a la izquierda y el formulario a la derecha. */}
      <div data-pantalla-ancha={lleva ? "" : undefined} className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            {lleva ? <TituloSeccion>Los que hay</TituloSeccion> : null}
            {comercios.length ? (
              <ul className="flex flex-col gap-3">
                {comercios.map((c) => (
                  <TarjetaComercio key={c.id} comercio={c} editar={lleva ? `/c/${slug}/comercios/${c.id}` : undefined} />
                ))}
              </ul>
            ) : (
              <Vacio>
                {lleva
                  ? "Todavía no hay comercios. Añade el taller o la tienda que os hace descuento: anima a hacerse socio y ayuda a pagar el club."
                  : "Todavía no hay descuentos. Si conoces alguno que quiera colaborar, díselo a la junta."}
              </Vacio>
            )}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {lleva ? (
            <section>
              {conPlan ? null : <CandadoDePlan que="Añadir descuentos" slug={slug} administra={puede("club.administrar")} />}
              <TituloSeccion id="nuevo">Añadir un comercio</TituloSeccion>
              <Card hidden={!conPlan}>
                <Formulario accion={crearComercio.bind(null, slug)} boton="Añadir el comercio" tamano="lg">
                  <CamposComercio />
                </Formulario>
              </Card>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
