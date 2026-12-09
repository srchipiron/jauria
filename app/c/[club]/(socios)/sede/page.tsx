import { DoorClosed, DoorOpen, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { abrirSede, cerrarSede, darLlave, quitarLlave } from "@/lib/acciones-sede";
import { fechaCorta, hora, mismoDia } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombreVisible } from "@/lib/tipos";

export const metadata: Metadata = { title: "Sede" };

type Estado = { abierta: boolean; abierta_por: string | null; abierta_en: string | null; hasta: string | null; tengo_llave: boolean };
type Apertura = { id: string; abierta_por: string | null; abierta_en: string; hasta: string; cerrada_en: string | null; cerrada_por: string | null };
type Persona = { id: string; nombre: string | null; mote: string | null };

// La sede del club (migración 144): si está abierta o cerrada, abrirla o cerrarla de un toque (quien tiene llave o
// la junta) y el registro de quién abrió y cerró. Al mirarla se da por visto el aviso «Sede abierta».
export default async function Sede({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!esClub(club.tipo) || !club.sede_activa || !puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Sede</h1>
        <Vacio>
          {puede("club.administrar") && esClub(club.tipo)
            ? "Si tenéis local, enciende «Sede» en «Lo que usa el club»: podréis abrirla y cerrarla desde aquí y todos sabrán si está abierta."
            : "Este club no usa la sede en Jauría."}
        </Vacio>
        {puede("club.administrar") && esClub(club.tipo) ? (
          <Link href={`/c/${slug}/junta/funciones`} className="font-semibold text-primary underline underline-offset-4">
            Ir a «Lo que usa el club»
          </Link>
        ) : null}
      </>
    );
  }
  const supabase = await crearCliente();
  const junta = puede("socios.gestionar");
  const [{ data: estadoCrudo, error }, { data: registro }, { data: llaves }, { data: miembros }] = await Promise.all([
    supabase.rpc("sede_estado", { p_club: club.id }),
    supabase.from("sede_aperturas").select("id, abierta_por, abierta_en, hasta, cerrada_en, cerrada_por").eq("club_id", club.id).order("abierta_en", { ascending: false }).limit(30),
    supabase.from("sede_llaves").select("usuario_id").eq("club_id", club.id),
    junta
      ? supabase.from("miembros").select("usuario_id, perfiles(id, nombre, mote)").eq("club_id", club.id).eq("activo", true).neq("rol", "simpatizante")
      : Promise.resolve({ data: [] }),
    supabase.rpc("marcar_visto", { p_canal: "sede", p_ref: club.id }),
  ]);
  if (error) throw error;
  const estado = estadoCrudo as Estado;
  const aperturas = (registro ?? []) as Apertura[];
  const conLlave = new Set((llaves ?? []).map((l) => l.usuario_id as string));

  // Los nombres de quien sale en el registro y en las llaves, de una vez.
  const ids = [...new Set([...aperturas.flatMap((a) => [a.abierta_por, a.cerrada_por]), ...conLlave, estado.abierta_por].filter((x): x is string => !!x))];
  const { data: perfiles } = ids.length ? await supabase.from("perfiles").select("id, nombre, mote").in("id", ids) : { data: [] };
  const porId = new Map(((perfiles ?? []) as Persona[]).map((p) => [p.id, p]));
  const quien = (id: string | null) => (!id ? "alguien que ya no está" : id === usuario.id ? "ti" : nombreVisible(porId.get(id), "alguien"));
  const Quien = (id: string | null) => {
    const q = quien(id);
    return q.charAt(0).toUpperCase() + q.slice(1);
  };
  const cuando = (iso: string) => (mismoDia(iso, new Date().toISOString()) ? `hoy a las ${hora(iso)}` : `el ${fechaCorta(iso)} a las ${hora(iso)}`);
  const candidatos = ((miembros ?? []) as unknown as { usuario_id: string; perfiles: Persona | null }[])
    .filter((m) => !conLlave.has(m.usuario_id))
    .sort((a, b) => nombreVisible(a.perfiles).localeCompare(nombreVisible(b.perfiles), "es"));

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Sede</h1>
        <p className="mt-1 text-lg text-muted-foreground">Si está abierta o cerrada, y quién la ha abierto y cerrado.</p>
      </div>

      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="estado-sede" className={`canto rounded-xl p-5 ${estado.abierta ? "border-l-4 border-l-primary" : ""}`}>
            <div className="flex items-center gap-4">
              {estado.abierta ? <DoorOpen className="size-10 shrink-0 text-primary" aria-hidden="true" /> : <DoorClosed className="size-10 shrink-0 text-muted-foreground" aria-hidden="true" />}
              <div className="min-w-0">
                <h2 id="estado-sede" className="text-2xl font-extrabold">
                  {estado.abierta ? "Sede abierta" : "Sede cerrada"}
                </h2>
                {estado.abierta && estado.abierta_en ? (
                  <p className="text-muted-foreground">
                    La abrió {quien(estado.abierta_por)} {cuando(estado.abierta_en)}.{estado.hasta ? ` Se cierra sola a las ${hora(estado.hasta)} si nadie la cierra antes.` : ""}
                  </p>
                ) : aperturas[0]?.cerrada_en ? (
                  <p className="text-muted-foreground">Última vez abierta {cuando(aperturas[0].abierta_en)}.</p>
                ) : null}
              </div>
            </div>
            {estado.tengo_llave ? (
              <div className="mt-5">
                {estado.abierta ? (
                  <Formulario accion={cerrarSede.bind(null, slug)} boton="Cerrar la sede" variante="outline" tamano="lg" className="[&_button]:w-full" icono={<DoorClosed />} />
                ) : (
                  <Formulario accion={abrirSede.bind(null, slug)} boton="Abrir la sede" tamano="lg" className="[&_button]:w-full" icono={<DoorOpen />} />
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">La abre y la cierra quien tiene llave. Cuando se abra, te avisamos en la app.</p>
            )}
          </section>

          {junta ? (
            <section aria-labelledby="llaves">
              <TituloSeccion id="llaves">Quién tiene llave</TituloSeccion>
              <p className="-mt-2 mb-3 text-muted-foreground">Además de la junta, pueden abrir y cerrar desde la app:</p>
              {conLlave.size ? (
                <ul className="mb-4 divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                  {[...conLlave].map((id) => (
                    <li key={id} className="flex items-center gap-3 px-4 py-2">
                      <KeyRound className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="flex-1 font-semibold">{Quien(id)}</span>
                      <Formulario accion={quitarLlave.bind(null, slug, id)} boton="Quitar" variante="ghost" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-4 text-muted-foreground">De momento, nadie más.</p>
              )}
              {candidatos.length ? (
                <Formulario accion={darLlave.bind(null, slug)} boton="Dar llave">
                  <label htmlFor="usuario" className="font-semibold">
                    Dar llave a
                  </label>
                  <select id="usuario" name="usuario" required defaultValue="" className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base">
                    <option value="" disabled>
                      Elige a alguien
                    </option>
                    {candidatos.map((m) => (
                      <option key={m.usuario_id} value={m.usuario_id}>
                        {nombreVisible(m.perfiles)}
                      </option>
                    ))}
                  </select>
                </Formulario>
              ) : null}
            </section>
          ) : null}
        </div>

        <section aria-labelledby="registro">
          <TituloSeccion id="registro">Registro</TituloSeccion>
          {aperturas.length ? (
            <ol className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
              {aperturas.map((a) => (
                <li key={a.id} className="px-4 py-3">
                  <p className="font-semibold">
                    {fechaCorta(a.abierta_en)} · {hora(a.abierta_en)}
                    {a.cerrada_en ? ` – ${mismoDia(a.abierta_en, a.cerrada_en) ? "" : `${fechaCorta(a.cerrada_en)} · `}${hora(a.cerrada_en)}` : " · sigue abierta"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Abrió {quien(a.abierta_por)}
                    {a.cerrada_en ? (a.cerrada_por ? ` · cerró ${quien(a.cerrada_por)}` : " · se cerró sola") : ""}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <Vacio>Aún no se ha abierto desde la app.</Vacio>
          )}
          <p className="mt-2 text-sm text-muted-foreground">Se guardan las aperturas de un año.</p>
        </section>
      </div>
    </>
  );
}
