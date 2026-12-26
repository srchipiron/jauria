import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Campo, Textarea } from "@/components/ui/input";
import { borrarDelBuzon, enviarAlBuzon, responderBuzon } from "@/lib/acciones-buzon";
import { fechaCorta, hora } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Buzón" };

type Mensaje = { id: string; texto: string; para: "junta" | "presidencia"; creado_en: string; respuesta: string | null; respondida_en: string | null };

// Buzón anónimo para la junta (migración 146). Cualquiera del club escribe sin que se sepa quién es; la junta (o
// solo la presidencia) lo lee y contesta, y quien escribió ve la respuesta aquí. Al mirarlo se da por visto el aviso.
export default async function Buzon({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  // Un grupo de amigos no tiene esto: como cuotas o documentos, la dirección a mano lleva al inicio (auditoría 10/12/2026).
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  if (!esClub(club.tipo) || !club.buzon_activo) {
    return (
      <>
        <h1 className="titular text-3xl">Buzón</h1>
        <Vacio>
          {puede("club.administrar") && esClub(club.tipo)
            ? "Enciende «Buzón anónimo» en «Lo que usa el club»: cualquiera os podrá escribir sin que se sepa quién es."
            : puede("socios.gestionar")
              // De la junta pero sin administrar el club: que sepa a quién pedírselo (auditoría 16/12/2026).
              ? "Este club no usa el buzón en Jauría. Si os hace falta, pídeselo a quien administra el club: se enciende en «Lo que usa el club»."
              : "Este club no usa el buzón en Jauría."}
        </Vacio>
        {puede("club.administrar") && esClub(club.tipo) ? (
          <Link href={`/c/${slug}/junta/funciones`} className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline underline-offset-4">
            Ir a «Lo que usa el club»
          </Link>
        ) : null}
      </>
    );
  }
  const supabase = await crearCliente();
  const junta = puede("socios.gestionar");
  const [{ data: mios }, { data: recibidos }] = await Promise.all([
    supabase.rpc("buzon_mios", { p_club: club.id }),
    junta
      ? supabase.from("buzon").select("id, texto, para, creado_en, respuesta, respondida_en").eq("club_id", club.id).order("creado_en", { ascending: false }).limit(100)
      : Promise.resolve({ data: [] }),
    supabase.rpc("marcar_visto", { p_canal: "buzon", p_ref: club.id }),
  ]);
  const enviados = (mios ?? []) as Mensaje[];
  const misIds = new Set(enviados.map((m) => m.id));
  // Los míos no salen como recibidos (si soy de la junta y escribí, ya los veo arriba).
  const entrada = ((recibidos ?? []) as Mensaje[]).filter((m) => !misIds.has(m.id));
  const cuando = (iso: string) => `${fechaCorta(iso)}, ${hora(iso)}`;

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Buzón</h1>
        <p className="mt-1 text-lg text-muted-foreground">Escribe a la junta sin que sepan quién eres.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="escribir" className="canto rounded-xl p-5">
            <TituloSeccion id="escribir">Escribir</TituloSeccion>
            <Formulario accion={enviarAlBuzon.bind(null, slug)} boton="Enviar sin mi nombre">
              <Campo etiqueta="Lo que quieras contar" htmlFor="texto">
                <Textarea id="texto" name="texto" required maxLength={2000} rows={5} placeholder="Una queja, una idea, algo que te preocupa…" />
              </Campo>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 font-semibold">Para</legend>
                <label className="flex min-h-12 items-center gap-3 rounded-lg border border-tono/10 px-3">
                  <input type="radio" name="para" value="junta" defaultChecked className="size-5 shrink-0 accent-(--primary)" />
                  Toda la junta
                </label>
                <label className="flex min-h-12 items-center gap-3 rounded-lg border border-tono/10 px-3">
                  <input type="radio" name="para" value="presidencia" className="size-5 shrink-0 accent-(--primary)" />
                  Solo la presidencia
                </label>
              </fieldset>
              <p className="text-sm text-muted-foreground">Nadie del club puede ver quién lo envía. Si contestan, lo verás aquí abajo.</p>
            </Formulario>
          </section>

          {enviados.length ? (
            <section aria-labelledby="enviados">
              <TituloSeccion id="enviados">Lo que has enviado</TituloSeccion>
              <ul className="flex flex-col gap-3">
                {enviados.map((m) => (
                  <li key={m.id} className="rounded-xl border border-tono/10 bg-card p-4">
                    <p className="text-sm text-muted-foreground">
                      {cuando(m.creado_en)} · para {m.para === "junta" ? "la junta" : "la presidencia"}
                    </p>
                    <p className="whitespace-pre-line">{m.texto}</p>
                    {m.respuesta ? (
                      <div className="mt-3 border-l-4 border-primary pl-3">
                        <p className="text-sm font-semibold">Respuesta</p>
                        <p className="whitespace-pre-line">{m.respuesta}</p>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">Aún sin respuesta.</p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {junta ? (
          <section aria-labelledby="recibidos">
            <TituloSeccion id="recibidos">Mensajes recibidos</TituloSeccion>
            {entrada.length ? (
              <ul className="flex flex-col gap-4">
                {entrada.map((m) => (
                  <li key={m.id} className="rounded-xl border border-tono/10 bg-card p-4">
                    <p className="text-sm text-muted-foreground">
                      {cuando(m.creado_en)}
                      {m.para === "presidencia" ? " · solo para la presidencia" : ""}
                    </p>
                    <p className="whitespace-pre-line">{m.texto}</p>
                    {m.respuesta ? (
                      <div className="mt-3 border-l-4 border-primary pl-3">
                        <p className="text-sm font-semibold">Contestado</p>
                        <p className="whitespace-pre-line">{m.respuesta}</p>
                      </div>
                    ) : (
                      <Formulario accion={responderBuzon.bind(null, slug, m.id)} boton="Contestar" className="mt-3">
                        <Campo etiqueta="Respuesta" htmlFor={`respuesta-${m.id}`}>
                          <Textarea id={`respuesta-${m.id}`} name="respuesta" required maxLength={2000} />
                        </Campo>
                      </Formulario>
                    )}
                    <Formulario accion={borrarDelBuzon.bind(null, slug, m.id)} boton="Borrar" variante="ghost" className="mt-2" confirmar="¿Borrar este mensaje? No se puede deshacer." />
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>No hay mensajes.</Vacio>
            )}
            <p className="mt-2 text-sm text-muted-foreground">No sabéis quién los envía, y quien escribe no sabe quién de la junta contesta.</p>
          </section>
        ) : null}
      </div>
    </>
  );
}
