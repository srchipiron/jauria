import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bike, Mail, Phone } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { crearSalida, publicarNoticia } from "@/lib/acciones";
import { fechaCorta } from "@/lib/formato";
import { entraEnElPanel, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { NOMBRE_ROL, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Panel de la junta" };

type Solicitud = { id: string; nombre: string; email: string; telefono: string | null; moto: string | null; mensaje: string | null; creado_en: string };
type Miembro = { usuario_id: string; rol: Rol; cargo: string | null; perfiles: { nombre: string; moto: string | null } | null };

const ORDEN_ROL: Rol[] = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];

// Panel de la junta: cada bloque sale solo si el permiso del club lo permite (y la base de datos lo vuelve a comprobar).
export default async function Panel({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, miClub, puede } = await exigirSocio(slug);
  if (!entraEnElPanel(miClub)) redirect(`/c/${slug}/inicio`);

  const supabase = await crearCliente();
  const gestionaSocios = puede("socios.gestionar");
  const [{ data: solicitudes }, { data: miembros }] = gestionaSocios
    ? await Promise.all([
        supabase.from("solicitudes").select("id, nombre, email, telefono, moto, mensaje, creado_en").eq("club_id", club.id)
          .eq("estado", "pendiente").order("creado_en", { ascending: false }),
        supabase.from("miembros").select("usuario_id, rol, cargo, perfiles(nombre, moto)").eq("club_id", club.id).eq("activo", true),
      ])
    : [{ data: null }, { data: null }];
  const socios = ((miembros ?? []) as unknown as Miembro[]).sort(
    (a, b) => ORDEN_ROL.indexOf(a.rol) - ORDEN_ROL.indexOf(b.rol) || (a.perfiles?.nombre ?? "").localeCompare(b.perfiles?.nombre ?? "", "es"),
  );

  const atajos = [
    puede("noticias.publicar") && { href: "#noticia", texto: "Nueva noticia" },
    puede("salidas.organizar") && { href: "#salida", texto: "Nueva salida" },
    gestionaSocios && { href: "#solicitudes", texto: `Solicitudes (${solicitudes?.length ?? 0})` },
    gestionaSocios && { href: "#socios", texto: `Socios (${socios.length})` },
  ].filter(Boolean) as { href: string; texto: string }[];

  return (
    <>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Panel de la junta</h1>
        <ul className="mt-4 flex flex-wrap gap-2">
          {atajos.map((a) => (
            <li key={a.href}>
              <a href={a.href} className="inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold hover:bg-muted">
                {a.texto}
              </a>
            </li>
          ))}
        </ul>
      </div>

      {puede("noticias.publicar") ? (
        <section>
          <TituloSeccion id="noticia">Nueva noticia</TituloSeccion>
          <Card>
            <Formulario accion={publicarNoticia.bind(null, slug)} boton="Publicar noticia">
              <Campo etiqueta="Título" htmlFor="noticia-titulo">
                <Input id="noticia-titulo" name="titulo" required maxLength={140} />
              </Campo>
              <Campo etiqueta="Texto" htmlFor="noticia-cuerpo">
                <Textarea id="noticia-cuerpo" name="cuerpo" required maxLength={10000} className="min-h-36" />
              </Campo>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">¿Quién la ve?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="socios" defaultChecked className="mt-1 size-4 accent-(--primary)" />
                    <span>
                      <span className="block font-semibold">Solo socios</span>
                      <span className="text-sm text-muted-foreground">Se ve al entrar en el club.</span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="visibilidad" value="publica" className="mt-1 size-4 accent-(--primary)" />
                    <span>
                      <span className="block font-semibold">Pública</span>
                      <span className="text-sm text-muted-foreground">Sale también en la web del club.</span>
                    </span>
                  </label>
                </div>
              </fieldset>
            </Formulario>
          </Card>
        </section>
      ) : null}

      {puede("salidas.organizar") ? (
        <section>
          <TituloSeccion id="salida">Nueva salida</TituloSeccion>
          <Card>
            <Formulario accion={crearSalida.bind(null, slug)} boton="Crear salida">
              <Campo etiqueta="Nombre de la salida" htmlFor="salida-titulo">
                <Input id="salida-titulo" name="titulo" required maxLength={140} />
              </Campo>
              <Campo etiqueta="Día y hora" htmlFor="salida-fecha">
                <Input id="salida-fecha" name="fecha" type="datetime-local" required />
              </Campo>
              <Campo etiqueta="Punto de encuentro" htmlFor="salida-punto">
                <Input id="salida-punto" name="punto_encuentro" required maxLength={200} />
              </Campo>
              <Campo etiqueta="Plazas" htmlFor="salida-plazas" ayuda="Déjalo vacío si no hay límite.">
                <Input id="salida-plazas" name="plazas" type="number" inputMode="numeric" min={1} step={1} />
              </Campo>
              <Campo etiqueta="Detalles (opcional)" htmlFor="salida-descripcion">
                <Textarea id="salida-descripcion" name="descripcion" maxLength={10000} />
              </Campo>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                <input type="checkbox" name="abierta" className="mt-1 size-4 accent-(--primary)" />
                <span>
                  <span className="block font-semibold">Salida abierta</span>
                  <span className="text-sm text-muted-foreground">Sale en la web del club para quien quiera conocernos. Si no la marcas, solo la ven los socios.</span>
                </span>
              </label>
            </Formulario>
          </Card>
        </section>
      ) : null}

      {gestionaSocios ? (
        <>
          <section>
            <TituloSeccion id="solicitudes">Solicitudes de la web</TituloSeccion>
            {solicitudes?.length ? (
              <ul className="flex flex-col gap-3">
                {(solicitudes as Solicitud[]).map((s) => (
                  <li key={s.id}>
                    <Card>
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="text-lg font-semibold">{s.nombre}</p>
                        <time className="shrink-0 text-sm text-muted-foreground" dateTime={s.creado_en}>{fechaCorta(s.creado_en)}</time>
                      </div>
                      {s.mensaje ? <p className="mt-1 text-foreground/85">{s.mensaje}</p> : null}
                      <div className="mt-3 flex flex-col gap-1.5 text-sm">
                        <a href={`mailto:${s.email}`} className="inline-flex items-center gap-2 text-primary"><Mail className="size-4" />{s.email}</a>
                        {s.telefono ? <a href={`tel:${s.telefono.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 text-primary"><Phone className="size-4" />{s.telefono}</a> : null}
                        {s.moto ? <span className="inline-flex items-center gap-2 text-muted-foreground"><Bike className="size-4" />{s.moto}</span> : null}
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>No hay solicitudes pendientes.</Vacio>
            )}
          </section>

          <section>
            <TituloSeccion id="socios">Socios</TituloSeccion>
            <ul className="divide-y rounded-xl border bg-card">
              {socios.map((m) => (
                <li key={m.usuario_id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.perfiles?.nombre ?? "Socio"}</p>
                    {m.perfiles?.moto ? <p className="text-sm text-muted-foreground">{m.perfiles.moto}</p> : null}
                  </div>
                  <Badge variant={m.rol === "simpatizante" || m.rol === "aspirante" ? "neutro" : "default"}>{m.cargo ?? NOMBRE_ROL[m.rol]}</Badge>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </>
  );
}
