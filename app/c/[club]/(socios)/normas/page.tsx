import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Campo, Textarea } from "@/components/ui/input";
import { aceptarNormas, darMiVersion, ponerFalta, quitarFalta } from "@/lib/acciones-normas";
import { fechaConAnio } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombreVisible } from "@/lib/tipos";

export const metadata: Metadata = { title: "Normas" };

type Norma = { id: string; numero: number; texto: string; puntos: number };
type Falta = { id: string; usuario_id: string; norma_numero: number; norma_texto: string; puntos: number; nota: string | null; puesta_en: string; caduca_en: string; version: string | null };
type Persona = { id: string; nombre: string | null; mote: string | null };

const puntosEn = (n: number) => (n === 1 ? "1 punto" : `${n} puntos`);

// Normas del club con puntos en el carné (migración 146). Cada uno ve las normas, sus puntos y sus faltas; la junta
// apunta faltas y las quita. Las normas se cambian en «Cambiar las normas». Al mirarla se da por visto el aviso.
export default async function Normas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  // Un grupo de amigos no tiene esto: como cuotas o documentos, la dirección a mano lleva al inicio (auditoría 10/12/2026).
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  if (!esClub(club.tipo) || !club.normas_activas || !puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Normas</h1>
        <Vacio>
          {puede("club.administrar") && esClub(club.tipo)
            ? "Si queréis tener vuestras normas a mano, con puntos en el carné, enciende «Normas con puntos» en «Lo que usa el club»."
            : puede("socios.gestionar")
              // De la junta pero sin administrar el club: que sepa a quién pedírselo (auditoría 16/12/2026).
              ? "Este club no usa las normas en Jauría. Si os hace falta, pídeselo a quien administra el club: se enciende en «Lo que usa el club»."
              : "Este club no usa las normas en Jauría."}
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
  const ahora = new Date().toISOString();
  const [{ data: normasCrudas }, { data: faltasCrudas }, { data: misPuntos }, { data: miembros }, { data: aceptadas }, { data: cambio }] = await Promise.all([
    supabase.from("normas").select("id, numero, texto, puntos").eq("club_id", club.id).order("numero"),
    // La junta ve las de todos; cada uno, las suyas (la base de datos no deja ver más).
    supabase.from("faltas").select("id, usuario_id, norma_numero, norma_texto, puntos, nota, puesta_en, caduca_en, version").eq("club_id", club.id).gt("caduca_en", ahora).order("puesta_en", { ascending: false }).limit(200),
    supabase.rpc("puntos_del_carne", { p_club: club.id }),
    junta ? supabase.from("miembros").select("usuario_id, perfiles(id, nombre, mote)").eq("club_id", club.id).eq("activo", true) : Promise.resolve({ data: [] }),
    // Quién las ha leído: cada uno ve lo suyo; la junta, el de todos.
    supabase.from("normas_aceptadas").select("usuario_id, aceptadas_en").eq("club_id", club.id),
    supabase.from("clubes").select("normas_cambiadas_en").eq("id", club.id).maybeSingle(),
    supabase.rpc("marcar_visto", { p_canal: "normas", p_ref: club.id }),
  ]);
  const normas = (normasCrudas ?? []) as Norma[];
  const faltas = (faltasCrudas ?? []) as Falta[];
  const mias = faltas.filter((f) => f.usuario_id === usuario.id);
  const gente = ((miembros ?? []) as unknown as { usuario_id: string; perfiles: Persona | null }[])
    .filter((m) => m.usuario_id !== usuario.id)
    .sort((a, b) => nombreVisible(a.perfiles).localeCompare(nombreVisible(b.perfiles), "es"));
  const nombreDe = new Map(gente.map((m) => [m.usuario_id, nombreVisible(m.perfiles)]));
  const puntos = typeof misPuntos === "number" ? misPuntos : null;
  const cambiadas = (cambio?.normas_cambiadas_en as string | null | undefined) ?? null;
  const alDia = new Set(
    ((aceptadas ?? []) as { usuario_id: string; aceptadas_en: string }[]).filter((a) => !cambiadas || a.aceptadas_en >= cambiadas).map((a) => a.usuario_id),
  );
  const lasHeLeido = alDia.has(usuario.id);
  const sinLeer = gente.filter((m) => !alDia.has(m.usuario_id));

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Normas</h1>
        <p className="mt-1 text-lg text-muted-foreground">Las normas del {club.nombre} y tus puntos.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <div className="flex flex-col gap-8">
          {puntos !== null ? (
            <section aria-labelledby="mis-puntos" className="canto rounded-xl p-5">
              <h2 id="mis-puntos" className="text-lg font-bold">
                Tus puntos
              </h2>
              <p className="text-4xl font-extrabold">
                {puntos} <span className="text-2xl font-bold text-muted-foreground">de {club.puntos_carne}</span>
              </p>
              {mias.length ? (
                <ul className="mt-3 divide-y divide-tono/10">
                  {mias.map((f) => (
                    <li key={f.id} className="py-2">
                      <p className="font-semibold">
                        −{puntosEn(f.puntos)} · Norma {f.norma_numero}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {f.norma_texto}
                        {f.nota ? ` · «${f.nota}»` : ""} · el {fechaConAnio(f.puesta_en)}. Vuelven el {fechaConAnio(f.caduca_en)}.
                      </p>
                      {f.version ? <p className="mt-1 border-l-4 border-primary pl-3 text-sm">Tu versión: {f.version}</p> : null}
                      <Formulario accion={darMiVersion.bind(null, slug, f.id)} boton={f.version ? "Cambiar mi versión" : "Dar mi versión"} variante="outline" className="mt-2" vaciar={false}>
                        <Campo etiqueta="Lo que pasó, según tú (le llega a la junta)" htmlFor={`version-${f.id}`}>
                          <Textarea id={`version-${f.id}`} name="version" required maxLength={1000} defaultValue={f.version ?? ""} />
                        </Campo>
                      </Formulario>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-muted-foreground">Todos. Así se hace.</p>
              )}
              <p className="mt-3 text-sm text-muted-foreground">Solo los ves tú y la junta. Los puntos que se quitan vuelven solos al año.</p>
            </section>
          ) : null}

          <section aria-labelledby="lista">
            <TituloSeccion id="lista">Las normas</TituloSeccion>
            {normas.length ? (
              <ol className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                {normas.map((n) => (
                  <li key={n.id} className="flex gap-3 px-4 py-3">
                    <span className="text-xl font-extrabold text-primary">{n.numero}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-pre-line">{n.texto}</span>
                      {n.puntos ? <span className="text-sm text-muted-foreground">Quita {puntosEn(n.puntos)}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <Vacio>{junta ? "Aún no hay normas. Escríbelas en «Cambiar las normas»." : "La junta aún no ha escrito las normas."}</Vacio>
            )}
            {normas.length ? (
              lasHeLeido ? (
                <p className="mt-3 text-muted-foreground">Ya las has leído.</p>
              ) : (
                <div className="mt-4">
                  <Formulario accion={aceptarNormas.bind(null, slug)} boton="Las he leído" tamano="lg" />
                </div>
              )
            ) : null}
            {junta ? (
              <Link href={`/c/${slug}/normas/cambiar`} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl border border-tono/10 px-4 font-semibold">
                <Pencil className="size-5" aria-hidden="true" /> Cambiar las normas
              </Link>
            ) : null}
          </section>
        </div>

        {junta && normas.length ? (
          <div className="flex flex-col gap-8">
            <section aria-labelledby="apuntar" className="canto rounded-xl p-5">
              <TituloSeccion id="apuntar">Apuntar una falta</TituloSeccion>
              <Formulario accion={ponerFalta.bind(null, slug)} boton="Apuntar la falta" confirmar="¿Apuntar la falta? Le quita los puntos y le avisamos en la app.">
                <Campo etiqueta="Quién" htmlFor="usuario">
                  <select id="usuario" name="usuario" required defaultValue="" className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base">
                    <option value="" disabled>
                      Elige a alguien
                    </option>
                    {gente.map((m) => (
                      <option key={m.usuario_id} value={m.usuario_id}>
                        {nombreVisible(m.perfiles)}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo etiqueta="Qué norma" htmlFor="norma">
                  <select id="norma" name="norma" required defaultValue="" className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base">
                    <option value="" disabled>
                      Elige la norma
                    </option>
                    {normas.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.numero}. {n.texto.length > 50 ? `${n.texto.slice(0, 50)}…` : n.texto} (−{n.puntos})
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo etiqueta="Nota (si quieres)" htmlFor="nota">
                  <Textarea id="nota" name="nota" maxLength={500} placeholder="En la salida del domingo" />
                </Campo>
              </Formulario>
            </section>

            <section aria-labelledby="sin-leer">
              <TituloSeccion id="sin-leer">Sin leer las normas: {sinLeer.length}</TituloSeccion>
              {sinLeer.length ? (
                <p className="text-muted-foreground">{sinLeer.map((m) => nombreVisible(m.perfiles)).join(", ")}.</p>
              ) : (
                <p className="text-muted-foreground">Las ha leído todo el mundo.</p>
              )}
            </section>

            <section aria-labelledby="en-vigor">
              <TituloSeccion id="en-vigor">Faltas de este año</TituloSeccion>
              {faltas.length ? (
                <ul className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                  {faltas.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {f.usuario_id === usuario.id ? "Tú" : (nombreDe.get(f.usuario_id) ?? "Alguien que ya no está")} · −{puntosEn(f.puntos)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          Norma {f.norma_numero} · {fechaConAnio(f.puesta_en)}
                          {f.nota ? ` · «${f.nota}»` : ""}
                        </span>
                        {f.version && f.usuario_id !== usuario.id ? <span className="mt-1 block border-l-4 border-primary pl-3 text-sm">Su versión: {f.version}</span> : null}
                      </span>
                      <Formulario accion={quitarFalta.bind(null, slug, f.id)} boton="Quitar" variante="ghost" confirmar="¿Quitar esta falta? Le vuelven los puntos." />
                    </li>
                  ))}
                </ul>
              ) : (
                <Vacio>Ninguna. Buena señal.</Vacio>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}
