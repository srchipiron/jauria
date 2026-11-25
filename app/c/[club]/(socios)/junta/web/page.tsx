import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarWebDelClub } from "@/lib/acciones";
import { urlDeFoto } from "@/lib/fotos";
import { clubPorSlug, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { COLORES_DE_CLUB, palabras } from "@/lib/tipos";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: `Web del ${palabras(club?.tipo).club}` };
}

const COLORES = COLORES_DE_CLUB;

// «Web del club»: quien administra el club pone su nombre, sus textos, su color, su logo, su foto y su contacto.
export default async function WebDelClub({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("club.administrar")) redirect(`/c/${slug}/junta`);
  const pal = palabras(club.tipo);

  const supabase = await crearCliente();
  // Las imágenes usadas y lo de La Manada (meta de km y Liga de clubes), a la vez.
  const [{ data: uso }, { data: manada }] = await Promise.all([
    supabase.rpc("uso_de_imagenes", { p_club: club.id }),
    supabase.from("clubes").select("meta_km, en_liga").eq("id", club.id).maybeSingle(),
  ]);
  const { usadas, limite } = ((uso as { usadas: number; limite: number }[] | null)?.[0]) ?? { usadas: 0, limite: 0 };
  const colorPropio = !COLORES.some((c) => c.valor === club.color.toLowerCase());
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const portada = urlDeFoto(club.portada_ruta);

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <div>
        <h1 className="titular text-3xl">Web del {pal.club}</h1>
        <p className="mt-1 text-muted-foreground">Lo que ve cualquiera que entre en la página del {pal.club}, sea {pal.socio} o no.</p>
      </div>

      <Button asChild variant="outline">
        <a href={`/c/${slug}`} target="_blank" rel="noreferrer">
          <ExternalLink />
          Ver cómo queda la web
        </a>
      </Button>

      <Formulario accion={guardarWebDelClub.bind(null, slug)} boton={`Guardar la web del ${pal.club}`} tamano="lg" vaciar={false} className="gap-8">
        <section>
          <TituloSeccion>Imagen</TituloSeccion>
          <Card className="flex flex-col gap-5">
            <div>
              <p className="mb-1.5 text-sm font-medium">Logo o escudo</p>
              <SelectorDeFotos
                key={`logo-${club.logo_ruta}`}
                nombre="logo"
                maximo={1}
                etiqueta="Subir logo"
                lado={512}
                formato="image/webp"
                actuales={club.logo_ruta && logo ? [{ ruta: club.logo_ruta, url: logo }] : []}
              />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Foto grande de la portada</p>
              <SelectorDeFotos
                key={`portada-${club.portada_ruta}`}
                nombre="portada"
                maximo={1}
                etiqueta="Subir foto de portada"
                lado={1920}
                forma="apaisada"
                actuales={club.portada_ruta && portada ? [{ ruta: club.portada_ruta, url: portada }] : []}
              />
              <p className="mt-1.5 text-sm text-muted-foreground">Mejor apaisada: el grupo, las motos, una carretera vuestra.</p>
            </div>
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              Sube las fotos tal como salen del móvil: la app las reduce sola antes de guardarlas. El {pal.club} lleva{" "}
              <strong className="text-foreground">{usadas} de {limite}</strong> imágenes (cuentan el logo, la portada y las fotos de las noticias).
            </p>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Color del {pal.club}</legend>
              <div className="grid grid-cols-4 gap-2">
                {COLORES.map(({ valor, nombre }) => (
                  <label key={valor} className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-input p-2 text-xs font-medium has-checked:border-foreground has-checked:bg-muted">
                    <input type="radio" name="color" value={valor} defaultChecked={club.color.toLowerCase() === valor} className="sr-only" />
                    <span className="size-8 rounded-full" style={{ background: valor }} />
                    {nombre}
                  </label>
                ))}
              </div>
              <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-lg border border-input p-3 has-checked:border-foreground has-checked:bg-muted">
                <input type="radio" name="color" value="otro" defaultChecked={colorPropio} className="size-4 accent-(--primary)" />
                <span className="flex-1 font-semibold">Otro color</span>
                <input type="color" name="color_otro" defaultValue={colorPropio ? club.color : "#f97316"} aria-label="Elegir otro color" className="h-9 w-14 cursor-pointer rounded border border-input bg-transparent" />
              </label>
            </fieldset>
          </Card>
        </section>

        <section>
          <TituloSeccion>Textos</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold">¿Qué sois?</legend>
              {(
                [
                  { valor: "club", titulo: "Un motoclub", detalle: "Con presidente, junta y socios. Las salidas las organizan la junta y los jefes de ruta." },
                  { valor: "grupo", titulo: "Un grupo de amigos que sale en moto", detalle: "Sin junta ni cargos. Cualquiera del grupo puede proponer una salida." },
                ] as const
              ).map((o) => (
                <label key={o.valor} className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="radio" name="tipo" value={o.valor} defaultChecked={club.tipo === o.valor} className="mt-1 size-5 accent-(--primary)" />
                  <span>
                    <span className="block font-bold">{o.titulo}</span>
                    <span className="text-sm text-muted-foreground">{o.detalle}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Campo etiqueta="Nombre" htmlFor="nombre">
              <Input id="nombre" name="nombre" required maxLength={80} defaultValue={club.nombre} />
            </Campo>
            <Campo etiqueta="Lema" htmlFor="lema" ayuda="Una frase corta que os defina. Sale debajo del nombre.">
              <Input id="lema" name="lema" maxLength={120} defaultValue={club.lema ?? undefined} />
            </Campo>
            <Campo etiqueta="Quiénes somos" htmlFor="descripcion" ayuda={`Cómo es el ${pal.club}, cuándo salís, dónde os juntáis, a quién le gustaría venir.`}>
              <Textarea id="descripcion" name="descripcion" maxLength={3000} className="min-h-40" defaultValue={club.descripcion ?? undefined} />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Localidad" htmlFor="localidad">
                <Input id="localidad" name="localidad" maxLength={80} defaultValue={club.localidad ?? undefined} />
              </Campo>
              <Campo etiqueta="Provincia" htmlFor="provincia">
                <Input id="provincia" name="provincia" maxLength={80} defaultValue={club.provincia ?? undefined} />
              </Campo>
            </div>
            <Campo etiqueta="Año de fundación" htmlFor="fundado_en">
              <Input id="fundado_en" name="fundado_en" inputMode="numeric" maxLength={4} placeholder="2009" defaultValue={club.fundado_en ?? undefined} />
            </Campo>
          </Card>
        </section>

        <section>
          <TituloSeccion>Contacto y redes</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">Lo que rellenes sale en la web del {pal.club}. Lo que dejes vacío, no.</p>
            <Campo etiqueta={`Email del ${pal.club}`} htmlFor="email_contacto">
              <Input id="email_contacto" name="email_contacto" type="email" inputMode="email" maxLength={200} defaultValue={club.email_contacto ?? undefined} />
            </Campo>
            <Campo etiqueta={`Teléfono del ${pal.club}`} htmlFor="telefono_contacto">
              <Input id="telefono_contacto" name="telefono_contacto" type="tel" inputMode="tel" maxLength={30} defaultValue={club.telefono_contacto ?? undefined} />
            </Campo>
            <Campo etiqueta="Instagram" htmlFor="enlace_instagram">
              <Input id="enlace_instagram" name="enlace_instagram" inputMode="url" maxLength={300} placeholder="instagram.com/vuestroclub" defaultValue={club.enlace_instagram ?? undefined} />
            </Campo>
            <Campo etiqueta="Facebook" htmlFor="enlace_facebook">
              <Input id="enlace_facebook" name="enlace_facebook" inputMode="url" maxLength={300} placeholder="facebook.com/vuestroclub" defaultValue={club.enlace_facebook ?? undefined} />
            </Campo>
            <Campo etiqueta="Otra web" htmlFor="enlace_web">
              <Input id="enlace_web" name="enlace_web" inputMode="url" maxLength={300} placeholder="vuestroclub.es" defaultValue={club.enlace_web ?? undefined} />
            </Campo>
          </Card>
        </section>

        <section>
          <TituloSeccion>La Manada del {pal.club}</TituloSeccion>
          <Card className="flex flex-col gap-4">
            <Campo etiqueta="Meta de km para este año, entre todos (opcional)" htmlFor="meta_km" ayuda="Sale en el inicio con su barra: «Entre todos, 12.000 de 20.000 km». Cuenta cada salida por cada uno que va.">
              <Input id="meta_km" name="meta_km" inputMode="numeric" maxLength={9} placeholder="20000" defaultValue={manada?.meta_km ?? undefined} />
            </Campo>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="en_liga" defaultChecked={manada?.en_liga ?? true} className="mt-1 size-5 accent-(--primary)" />
              <span>
                <span className="block font-semibold">Salir en la Liga de clubes de Jauría</span>
                <span className="text-sm text-muted-foreground">Los clubes ordenados por km por miembro cada mes. Solo sale el {pal.club} (nombre, logo y km), nunca nadie del {pal.club}.</span>
              </span>
            </label>
          </Card>
        </section>
      </Formulario>
    </>
  );
}
