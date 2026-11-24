import type { Metadata } from "next";
import { TarjetaEncuesta } from "@/components/encuesta";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { crearEncuesta } from "@/lib/acciones";
import { encuestasDelClub } from "@/lib/encuestas";
import { exigirSocio } from "@/lib/sesion";

export const metadata: Metadata = { title: "Encuestas" };

// Encuestas del club: votar en las abiertas, ver cómo quedaron las cerradas y, quien puede, crear una nueva.
export default async function Encuestas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Encuestas</h1>
        <Vacio>Las encuestas son para la gente del club.</Vacio>
      </>
    );
  }
  const crea = puede("noticias.publicar") || puede("salidas.organizar") || puede("salidas.proponer");
  const lista = await encuestasDelClub(club.id);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Encuestas</h1>
        <p className="mt-1 text-lg text-muted-foreground">Decidid entre todos sin perderos en el chat: un voto cada uno y el resultado a la vista.</p>
      </div>

      <section className="flex flex-col gap-4">
        {lista.length ? (
          lista.map(({ encuesta, resultados }) => (
            <TarjetaEncuesta
              key={encuesta.id}
              slug={slug}
              encuesta={encuesta}
              resultados={resultados}
              puedeLlevarla={encuesta.creada_por === usuario.id || puede("socios.gestionar")}
            />
          ))
        ) : (
          <Vacio>Todavía no hay encuestas.</Vacio>
        )}
      </section>

      {crea ? (
        <section>
          <TituloSeccion id="nueva">Nueva encuesta</TituloSeccion>
          <Card>
            <Formulario accion={crearEncuesta.bind(null, slug)} boton="Publicar la encuesta" tamano="lg">
              <Campo etiqueta="Pregunta" htmlFor="pregunta">
                <Input id="pregunta" name="pregunta" required maxLength={200} placeholder="¿Dónde comemos el domingo?" />
              </Campo>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1.5 text-sm font-medium">Opciones (rellena las que necesites)</legend>
                {Array.from({ length: 6 }, (_, i) => (
                  <Input key={i} name="opcion" maxLength={80} aria-label={`Opción ${i + 1}`} placeholder={i < 2 ? `Opción ${i + 1}` : `Opción ${i + 1} (si hace falta)`} required={i < 2} />
                ))}
              </fieldset>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                <input type="checkbox" name="varias" className="mt-1 size-5 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">Se puede elegir más de una</span>
                  <span className="text-sm text-muted-foreground">Por ejemplo, para saber qué fechas le vienen bien a cada uno.</span>
                </span>
              </label>
              <Campo etiqueta="Se vota hasta (opcional)" htmlFor="cierra" ayuda="Si lo dejas vacío, sigue abierta hasta que la cierres.">
                <Input id="cierra" name="cierra" type="datetime-local" />
              </Campo>
            </Formulario>
          </Card>
        </section>
      ) : null}
    </>
  );
}
