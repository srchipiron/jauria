import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, ChevronRight, Users } from "lucide-react";
import { CamposDeActa } from "@/components/campos-de-acta";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { crearActa } from "@/lib/acciones-actas";
import { COLUMNAS_ACTA, nombreDeOrgano, type Acta } from "@/lib/actas";
import { fechaConAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { hoyPeninsular } from "@/lib/taller";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Libro de actas" };

// El libro de actas del club (migración 119). Los socios leen las aprobadas; la junta escribe y aprueba.
export default async function LibroDeActas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  const junta = puede("socios.gestionar");
  if (!esClub(club.tipo) || !(junta || puede("privado.ver"))) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("actas").select(COLUMNAS_ACTA).eq("club_id", club.id).order("numero", { ascending: false });
  const actas = (data ?? []) as Acta[];
  const aprobadas = actas.filter((a) => a.aprobada).length;

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Libro de actas</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          {junta
            ? "Las actas de las asambleas y de la junta. Se escriben como borrador y, al aprobarlas, quedan cerradas en el libro."
            : "Lo que se ha acordado en las asambleas y en la junta del club."}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {aprobadas ? (
          <Link href={`/c/${slug}/actas/libro`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
            <BookOpen className="size-5 text-primary" /> El libro entero, para imprimir
          </Link>
        ) : null}
        {junta ? (
          <Link href={`/c/${slug}/junta/libro-socios`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 font-semibold hover:bg-muted">
            <Users className="size-5 text-primary" /> Libro de socios
          </Link>
        ) : null}
      </div>

      {/* En el ordenador, las actas a la izquierda y la nueva a la derecha. */}
      <div data-pantalla-ancha={junta ? "" : undefined} className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <TituloSeccion>Las actas</TituloSeccion>
            {actas.length ? (
              <ul className="border-t border-tono/10">
                {actas.map((a) => (
                  <li key={a.id} className="border-b border-tono/10">
                    <Link href={`/c/${slug}/actas/${a.id}`} className="flex min-h-16 items-center gap-3 py-2 hover:bg-muted">
                      <span className="w-10 shrink-0 text-center text-xl font-black tabular-nums text-primary">{a.numero}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{nombreDeOrgano(a.organo)}</span>
                        <span className="block text-sm text-muted-foreground">
                          {fechaConAnio(`${a.fecha}T12:00:00Z`)}
                          {a.aprobada ? "" : " · borrador, sin aprobar"}
                        </span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>{junta ? "Aún no hay actas. Escribe la de la última asamblea o reunión de la junta." : "Aún no hay actas aprobadas."}</Vacio>
            )}
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {junta ? (
            <section id="nueva">
              <TituloSeccion>Nueva acta</TituloSeccion>
              <Formulario accion={crearActa.bind(null, slug)} boton="Guardar el borrador" tamano="lg">
                <CamposDeActa hoy={hoyPeninsular()} />
              </Formulario>
              <p className="mt-2 text-sm text-muted-foreground">
                Se guarda como borrador: puedes corregirlo hasta aprobarlo (normalmente, en la reunión siguiente). Aprobada, ya no se cambia ni se borra.
              </p>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
