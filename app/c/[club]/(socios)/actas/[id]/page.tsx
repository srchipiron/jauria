import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BotonImprimir } from "@/components/boton-imprimir";
import { CamposDeActa } from "@/components/campos-de-acta";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { aprobarActa, borrarActa, guardarActa } from "@/lib/acciones-actas";
import { COLUMNAS_ACTA, type Acta } from "@/lib/actas";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { hoyPeninsular } from "@/lib/taller";
import { ES_UUID, esClub } from "@/lib/tipos";
import { TextoDeActa } from "@/components/texto-de-acta";

export const metadata: Metadata = { title: "Acta" };

// Un acta: se lee y se imprime; si es borrador, la junta la corrige, la aprueba o la borra.
export default async function UnaActa({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const { data } = await supabase.from("actas").select(COLUMNAS_ACTA).eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data) notFound();
  const acta = data as Acta;
  const junta = puede("socios.gestionar");

  return (
    <div className="imprimible flex flex-col gap-6">
      <div className="no-imprimir flex flex-wrap items-center justify-between gap-2">
        <Link href={`/c/${slug}/actas`} className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Libro de actas
        </Link>
        <BotonImprimir />
      </div>

      {acta.aprobada ? null : (
        <p className="no-imprimir border-l-4 border-primary bg-card py-3 pr-3 pl-4">
          <strong>Borrador.</strong> Aún no está en el libro: los socios no lo ven hasta que se aprueba.
        </p>
      )}

      <TextoDeActa club={club.nombre} acta={acta} />

      {junta && !acta.aprobada ? (
        <div className="no-imprimir flex flex-col gap-6">
          <section>
            <TituloSeccion>Aprobarla</TituloSeccion>
            <p className="mb-3 text-muted-foreground">Cuando la reunión la dé por buena. Después ya no se puede cambiar ni borrar: lo que haya que corregir, en la siguiente.</p>
            <Formulario accion={aprobarActa.bind(null, slug, acta.id)} boton="Aprobar el acta" confirmar={`¿Aprobar el acta n.º ${acta.numero}? Ya no se podrá cambiar.`} />
          </section>
          <section>
            <TituloSeccion>Corregir el borrador</TituloSeccion>
            <Formulario accion={guardarActa.bind(null, slug, acta.id)} boton="Guardar los cambios" vaciar={false}>
              <CamposDeActa hoy={hoyPeninsular()} acta={acta} />
            </Formulario>
          </section>
          <Formulario accion={borrarActa.bind(null, slug, acta.id)} boton="Borrar este borrador" variante="ghost" tamano="sm" confirmar="¿Borrar este borrador?" />
        </div>
      ) : null}
    </div>
  );
}
