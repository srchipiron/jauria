import { ElegirFecha } from "@/components/elegir-fecha";
import type { Metadata } from "next";
import Link from "next/link";
import { Info, MessageCircle } from "lucide-react";
import { Denunciar } from "@/components/denunciar";
import { TarjetaEncuesta } from "@/components/encuesta";
import { Formulario } from "@/components/formulario";
import { OpcionesDeEncuesta } from "@/components/opciones-de-encuesta";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { crearEncuesta } from "@/lib/acciones";
import { encuestasDelClub } from "@/lib/encuestas";
import { exigirSocio } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { CandadoDePlan } from "@/components/sin-plan";
import { palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Encuestas" };

// Encuestas del club: votar en las abiertas, ver cómo quedaron las cerradas y, quien puede, crear una nueva.
export default async function Encuestas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Encuestas</h1>
        <Vacio>Las encuestas son para la gente del {palabras(club.tipo).club}.</Vacio>
      </>
    );
  }
  // En un club las crean quienes publican u organizan; en un grupo, cualquiera que proponga salidas.
  const crea = puede("noticias.publicar") || puede("salidas.organizar") || (club.tipo === "grupo" && puede("salidas.proponer"));
  const [conPlan, lista] = await Promise.all([clubConPlan(club.id), encuestasDelClub(club.id)]);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Encuestas</h1>
        <p className="mt-1 text-lg text-muted-foreground">Decidid entre todos sin perderos en el chat: un voto cada uno y el resultado a la vista.</p>
      </div>

      {/* En el ordenador, las encuestas a la izquierda y la nueva a la derecha. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <section>
          <TituloSeccion>Votaciones</TituloSeccion>
          <div className="flex flex-col gap-4">
          {lista.length ? (
            lista.map(({ encuesta, resultados }) => (
              <div key={encuesta.id} className="flex flex-col gap-2">
                <TarjetaEncuesta slug={slug} encuesta={encuesta} resultados={resultados} puedeLlevarla={encuesta.creada_por === usuario.id || puede("socios.gestionar")} />
                {encuesta.creada_por !== usuario.id ? (
                  <Denunciar slug={slug} tipo="encuesta" referencia={encuesta.id} denunciado={encuesta.creada_por ?? null} que="esta encuesta" className="self-end" />
                ) : null}
              </div>
            ))
          ) : (
            <Vacio>Todavía no hay encuestas.</Vacio>
          )}
          </div>
        </section>

        {crea ? (
          <section>
            {conPlan ? null : <CandadoDePlan que="Crear encuestas" slug={slug} administra={puede("club.administrar")} />}
            <TituloSeccion id="nueva">Nueva encuesta</TituloSeccion>
            <Card hidden={!conPlan}>
              <Formulario accion={crearEncuesta.bind(null, slug)} boton="Publicar la encuesta" tamano="lg">
                <Campo etiqueta="Pregunta" htmlFor="pregunta">
                  <Input id="pregunta" name="pregunta" required maxLength={200} placeholder="¿Dónde comemos el domingo?" />
                </Campo>
                <OpcionesDeEncuesta />
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="checkbox" name="varias" className="mt-1 size-5 shrink-0 accent-(--primary)" />
                  <span>
                    <span className="block font-semibold">Se puede elegir más de una</span>
                    <span className="text-sm text-muted-foreground">Por ejemplo, para saber qué fechas le vienen bien a cada uno.</span>
                  </span>
                </label>
                <Campo etiqueta="Se vota hasta (opcional)" htmlFor="cierra" ayuda="Si lo dejas vacío, sigue abierta hasta que la cierres.">
                  <ElegirFecha id="cierra" name="cierra" horaPorDefecto="22:00" horas={["12:00", "14:00", "20:00", "22:00"]} />
                </Campo>
              </Formulario>
            </Card>
          </section>
        ) : (
          // Quien no puede crearlas lo sabe y sabe a quién pedírselo, en vez de buscar un botón que no tiene.
          <section className="flex items-start gap-3 border-l-4 border-primary py-2 pl-4">
            <Info className="mt-0.5 size-6 shrink-0 text-primary" />
            <div className="flex flex-col gap-3">
              <p className="text-lg">
                <strong>¿Quieres preguntar algo a todos?</strong> Las encuestas las ponen {club.tipo === "grupo" ? "quienes organizan" : "la junta y los jefes de ruta"}: pídeselo por el chat.
              </p>
              <Link href={`/c/${slug}/chat`} className="inline-flex h-12 items-center gap-2 self-start rounded-xl bg-primary px-5 font-bold text-primary-foreground">
                <MessageCircle className="size-5" />
                Pedirlo por el chat
              </Link>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
