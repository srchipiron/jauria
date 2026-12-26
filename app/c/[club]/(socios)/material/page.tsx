import { Package, PackageCheck, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Campo, Input } from "@/components/ui/input";
import { devolverMaterial, llevarMaterial } from "@/lib/acciones-material";
import { fechaCorta } from "@/lib/formato";
import { urlDeFoto } from "@/lib/fotos";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, nombreVisible } from "@/lib/tipos";

export const metadata: Metadata = { title: "Material" };

type Material = { id: string; nombre: string; cantidad: number; donde: string | null; foto: string | null };
type Prestamo = { id: string; material_id: string; usuario_id: string; cuantos: number; desde: string };
type Persona = { id: string; nombre: string | null; mote: string | null };

// El material del club (migración 150): la banderola, la carpa, los chalecos… cuántos hay en la sede, dónde se guardan
// y quién se ha llevado qué. «Me lo llevo» y «Lo devuelvo» de un toque; la junta lleva la lista y apunta por otros.
export default async function MaterialDelClub({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const junta = puede("socios.gestionar");
  // Un grupo de amigos no tiene esto: la dirección a mano lleva al inicio (como la sede).
  if (!esClub(club.tipo)) redirect(`/c/${slug}/inicio`);
  if (!esClub(club.tipo) || !club.material_activo || !puede("privado.ver")) {
    return (
      <>
        <h1 className="titular text-3xl">Material</h1>
        <Vacio>
          {puede("club.administrar") && esClub(club.tipo)
            ? "Si queréis llevar la cuenta de la banderola, la carpa o los chalecos, enciende «Material» en «Lo que usa el club»."
            : puede("socios.gestionar")
              // De la junta pero sin administrar el club: que sepa a quién pedírselo (auditoría 16/12/2026).
              ? "Este club no lleva el material en Jauría. Si os hace falta, pídeselo a quien administra el club: se enciende en «Lo que usa el club»."
              : "Este club no lleva el material en Jauría."}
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
  const [{ data: lista }, { data: fuera }, { data: miembros }] = await Promise.all([
    supabase.from("material").select("id, nombre, cantidad, donde, foto").eq("club_id", club.id).order("nombre"),
    supabase.from("material_prestamos").select("id, material_id, usuario_id, cuantos, desde").eq("club_id", club.id).is("devuelto_en", null).order("desde"),
    junta
      ? supabase.from("miembros").select("usuario_id, perfiles(id, nombre, mote)").eq("club_id", club.id).eq("activo", true).neq("rol", "simpatizante")
      : Promise.resolve({ data: [] }),
  ]);
  const material = (lista ?? []) as Material[];
  const prestamos = (fuera ?? []) as Prestamo[];
  const ids = [...new Set(prestamos.map((p) => p.usuario_id))];
  const { data: perfiles } = ids.length ? await supabase.from("perfiles").select("id, nombre, mote").in("id", ids) : { data: [] };
  const porId = new Map(((perfiles ?? []) as Persona[]).map((p) => [p.id, p]));
  const quien = (id: string) => (id === usuario.id ? "Tú" : nombreVisible(porId.get(id), "Alguien"));
  const gente = ((miembros ?? []) as unknown as { usuario_id: string; perfiles: Persona | null }[])
    .map((m) => ({ id: m.usuario_id, nombre: nombreVisible(m.perfiles) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const mios = prestamos.filter((p) => p.usuario_id === usuario.id);
  const nombreDe = new Map(material.map((m) => [m.id, m.nombre]));

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="titular text-3xl">Material</h1>
          <p className="mt-1 text-lg text-muted-foreground">Lo que tiene el club, dónde está y quién se lo ha llevado.</p>
        </div>
        {junta ? (
          <Link href={`/c/${slug}/material/cambiar`} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-primary">
            <Pencil className="size-4" aria-hidden="true" /> Cambiar
          </Link>
        ) : null}
      </div>

      {mios.length ? (
        <section aria-labelledby="lo-tuyo" className="canto rounded-xl border-l-4 border-l-primary p-4">
          <TituloSeccion id="lo-tuyo">Lo tienes tú</TituloSeccion>
          <ul className="divide-y divide-tono/10">
            {mios.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="font-bold">{p.cuantos > 1 ? `${p.cuantos} × ` : ""}{nombreDe.get(p.material_id) ?? "Material"}</span>
                  <span className="block text-sm text-muted-foreground">Desde el {fechaCorta(p.desde)}</span>
                </span>
                <Formulario accion={devolverMaterial.bind(null, slug, p.id)} boton="Lo devuelvo" variante="outline" icono={<PackageCheck />} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!material.length ? (
        <Vacio>
          {junta
            ? "Aún no hay nada apuntado. Toca «Cambiar» y apunta la banderola, la carpa, los chalecos… con una foto, para que todos sepan qué hay."
            : "La junta aún no ha apuntado el material del club."}
        </Vacio>
      ) : (
        <ul data-pantalla-ancha className="grid gap-4 xl:grid-cols-2">
          {material.map((m) => {
            const suyos = prestamos.filter((p) => p.material_id === m.id);
            const enSede = m.cantidad - suyos.reduce((t, p) => t + p.cuantos, 0);
            const foto = urlDeFoto(m.foto, "pequena");
            return (
              <li key={m.id} className="rounded-xl border border-tono/10 bg-card p-4">
                <div className="flex gap-4">
                  {foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Package className="size-8 text-muted-foreground" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-bold leading-tight">{m.nombre}</h2>
                    <p className={`font-semibold ${enSede > 0 ? "text-exito" : "text-muted-foreground"}`}>
                      {m.cantidad === 1 ? (enSede > 0 ? "En su sitio" : "Prestado") : `En su sitio: ${enSede} de ${m.cantidad}`}
                    </p>
                    {m.donde ? <p className="text-sm text-muted-foreground">{m.donde}</p> : null}
                  </div>
                </div>

                {suyos.length ? (
                  <ul className="mt-3 divide-y divide-tono/10 border-t border-tono/10">
                    {suyos.map((p) => (
                      <li key={p.id} className="flex items-center gap-2 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="font-semibold">{quien(p.usuario_id)}</span>
                          <span className="text-muted-foreground">
                            {p.cuantos > 1 ? ` · ${p.cuantos}` : ""} · desde el {fechaCorta(p.desde)}
                          </span>
                        </span>
                        {p.usuario_id === usuario.id || junta ? (
                          <Formulario accion={devolverMaterial.bind(null, slug, p.id)} boton={p.usuario_id === usuario.id ? "Lo devuelvo" : "Devuelto"} variante="ghost" />
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {enSede > 0 ? (
                  <Formulario accion={llevarMaterial.bind(null, slug, m.id)} boton="Me lo llevo" variante="outline" tamano="lg" className="mt-3 [&_button]:w-full" icono={<Package />}>
                    {enSede > 1 ? (
                      <Campo etiqueta="Cuántos" htmlFor={`cuantos-${m.id}`}>
                        <Input id={`cuantos-${m.id}`} name="cuantos" inputMode="numeric" pattern="[0-9]*" defaultValue="1" className="w-24" />
                      </Campo>
                    ) : null}
                  </Formulario>
                ) : null}

                {junta && enSede > 0 && gente.length ? (
                  <Formulario accion={llevarMaterial.bind(null, slug, m.id)} boton="Apuntar" variante="ghost" className="mt-2">
                    <Campo etiqueta="Se lo lleva otro" htmlFor={`otro-${m.id}`}>
                      <select id={`otro-${m.id}`} name="usuario" required defaultValue="" className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base">
                        <option value="" disabled>
                          Elige a quién
                        </option>
                        {gente.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.nombre}
                          </option>
                        ))}
                      </select>
                    </Campo>
                  </Formulario>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
