import { CircleCheck, Lock, Plus, Vote } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Input } from "@/components/ui/input";
import { anadirOpcionEncuesta, borrarEncuesta, cerrarEncuesta, reabrirEncuesta, votarEncuesta } from "@/lib/acciones";
import { fechaCorta, hora } from "@/lib/formato";
import { MAXIMO_DE_OPCIONES } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export type Encuesta = {
  id: string;
  pregunta: string;
  opciones: string[];
  varias: boolean;
  cierra_en: string | null;
  creada_por: string | null;
  creada_en: string;
};
export type Resultado = { opcion: number; votos: number; mio: boolean; votantes: number };

export const COLUMNAS_ENCUESTA = "id, pregunta, opciones, varias, cierra_en, creada_por, creada_en";

/**
 * Una encuesta: si está abierta y no has votado, las opciones grandes para tocar; si ya votaste (o está cerrada),
 * el recuento con barras, y puedes cambiar tu voto mientras siga abierta.
 */
export function TarjetaEncuesta({
  slug,
  encuesta,
  resultados,
  puedeLlevarla,
}: {
  slug: string;
  encuesta: Encuesta;
  resultados: Resultado[];
  /** Quien la creó o la junta: la cierra, la borra o le añade opciones. */
  puedeLlevarla: boolean;
}) {
  const cerrada = encuesta.cierra_en !== null && new Date(encuesta.cierra_en).getTime() <= Date.now();
  const votantes = resultados[0]?.votantes ?? 0;
  const yaVote = resultados.some((r) => r.mio);
  const maximo = Math.max(1, ...resultados.map((r) => r.votos));
  // Quien la lleva (la creó o gestiona la gente) ve cómo va aunque no haya votado: tiene que saber cuándo cerrarla.
  const verRecuento = cerrada || yaVote || puedeLlevarla;

  const votar = (
    <Formulario accion={votarEncuesta.bind(null, slug, encuesta.id)} boton={yaVote ? "Guardar mi voto" : "Votar"} tamano="lg" vaciar={false}>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{encuesta.pregunta}</legend>
        {encuesta.opciones.map((texto, i) => (
          <label
            key={i}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-input px-4 text-lg font-semibold has-checked:border-primary has-checked:bg-primary/10"
          >
            <input
              type={encuesta.varias ? "checkbox" : "radio"}
              name="opcion"
              value={i + 1}
              defaultChecked={resultados[i]?.mio}
              className="size-6 shrink-0 accent-(--primary)"
            />
            {texto}
          </label>
        ))}
      </fieldset>
    </Formulario>
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 bg-card">
      <header className="flex items-start gap-3 border-b border-white/5 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
          {cerrada ? <Lock className="size-5" /> : <Vote className="size-6" />}
        </span>
        <div className="min-w-0">
          <h3 className="text-xl leading-tight font-extrabold">{encuesta.pregunta}</h3>
          <p className="mt-1 text-muted-foreground">
            {votantes === 1 ? "1 voto" : `${votantes} votos`}
            {encuesta.varias ? " · puedes elegir varias" : ""}
            {cerrada ? " · cerrada" : encuesta.cierra_en ? ` · hasta el ${fechaCorta(encuesta.cierra_en)} a las ${hora(encuesta.cierra_en)}` : ""}
          </p>
        </div>
      </header>

      <div className="p-4">
        {verRecuento ? (
          <ul className="flex flex-col gap-2" aria-label="Resultados">
            {encuesta.opciones.map((texto, i) => {
              const r = resultados[i];
              const votos = r?.votos ?? 0;
              const porcentaje = votantes ? Math.round((votos / votantes) * 100) : 0;
              const ganadora = votos > 0 && votos === maximo;
              return (
                <li key={i} className="relative overflow-hidden rounded-xl border border-white/10 bg-background/40">
                  <span
                    aria-hidden="true"
                    className={cn("absolute inset-y-0 left-0 transition-[width] duration-700", ganadora ? "bg-primary/35" : "bg-white/10")}
                    style={{ width: `${porcentaje}%` }}
                  />
                  <span className="relative flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-lg">
                    <span className={cn("flex items-center gap-2", ganadora && "font-bold")}>
                      {r?.mio ? <CircleCheck className="size-5 shrink-0 text-primary" aria-label="Tu voto" /> : null}
                      {texto}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums">{porcentaje}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}

        {!cerrada && !yaVote ? (verRecuento ? <div className="mt-4">{votar}</div> : votar) : null}
        {!cerrada && yaVote ? (
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">Cambiar mi voto</summary>
            {votar}
          </details>
        ) : null}

        {puedeLlevarla && !cerrada && encuesta.opciones.length < MAXIMO_DE_OPCIONES ? (
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold text-primary">
              <Plus className="size-5" />
              Añadir una opción
            </summary>
            <Formulario accion={anadirOpcionEncuesta.bind(null, slug, encuesta.id)} boton="Añadir la opción">
              <Input name="opcion" required maxLength={80} aria-label="Opción nueva" placeholder="Otra opción" />
              <p className="text-sm text-muted-foreground">Va al final. Los votos que ya hay no cambian.</p>
            </Formulario>
          </details>
        ) : null}

        {puedeLlevarla ? (
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/5 pt-4">
            {!cerrada ? (
              <Formulario accion={cerrarEncuesta.bind(null, slug, encuesta.id)} boton="Cerrarla ya" variante="outline" confirmar="¿Cerrar la encuesta? Ya no se podrá votar (podrás volver a abrirla)." />
            ) : (
              <Formulario accion={reabrirEncuesta.bind(null, slug, encuesta.id)} boton="Volver a abrirla" variante="outline" />
            )}
            <Formulario accion={borrarEncuesta.bind(null, slug, encuesta.id)} boton="Borrarla" variante="outline" confirmar="¿Borrar la encuesta? Se pierden también sus votos." />
          </div>
        ) : null}
      </div>
    </article>
  );
}
