import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, Pencil } from "lucide-react";
import { ColorDelClub } from "@/components/color-del-club";
import { ElegirPunto } from "@/components/elegir-punto";
import { Formulario } from "@/components/formulario";
import { OrdenDeLaWeb } from "@/components/orden-de-la-web";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { TituloSeccion } from "@/components/tarjetas";
import { WebDelClubPorPasos } from "@/components/web-del-club-por-pasos";
import { CLASE_FORMULARIO_ASISTENTE } from "@/lib/asistente";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarWebDelClub } from "@/lib/acciones";
import { crearBloque, guardarGaleria } from "@/lib/acciones-web";
import { ponerPegatina, quitarPegatina } from "@/lib/acciones-pegatinas";
import { urlDeFoto } from "@/lib/fotos";
import { clubPorSlug, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { esClub, palabras, SECCIONES_WEB, seccionesDeLaWeb, type SeccionWeb } from "@/lib/tipos";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: `Web del ${palabras(club?.tipo).club}` };
}

// «Web del club»: quien administra el club pone su nombre, sus textos, su color, su logo, su foto y su contacto.
export default async function WebDelClub({ params, searchParams }: { params: Promise<{ club: string }>; searchParams: Promise<{ modo?: string }> }) {
  const { club: slug } = await params;
  const { modo } = await searchParams;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("club.administrar")) redirect(`/c/${slug}/junta`);
  const pal = palabras(club.tipo);

  const supabase = await crearCliente();
  // Las imágenes usadas, lo del ranking (meta de km y Liga de clubes) y los apartados propios, a la vez.
  const [{ data: uso }, { data: manada, error: sinManada }, { data: bloquesData }, { data: dePegatina }] = await Promise.all([
    supabase.rpc("uso_de_imagenes", { p_club: club.id }),
    supabase.from("clubes").select("meta_km, en_liga, revisado").eq("id", club.id).maybeSingle(),
    supabase.from("web_bloques").select("id, titulo, texto, foto_ruta").eq("club_id", club.id).order("orden").order("creado_en"),
    supabase.from("pegatinas").select("ruta, estado, motivo").eq("club_id", club.id).maybeSingle(),
  ]);
  // Sin esto, al guardar se borraría la meta de km y el club volvería a la Liga.
  if (sinManada) throw sinManada;
  const pegatina = dePegatina as { ruta: string; estado: "pendiente" | "aceptada" | "rechazada"; motivo: string | null } | null;
  const fotoPegatina = urlDeFoto(pegatina?.ruta, "pequena");
  const { usadas, limite } = ((uso as { usadas: number; limite: number }[] | null)?.[0]) ?? { usadas: 0, limite: 0 };
  const logo = urlDeFoto(club.logo_ruta, "pequena");
  const portada = urlDeFoto(club.portada_ruta);
  // Creado desde «Crea tu club» y sin revisar: privado hasta que la administración lo vea (migración 142).
  const sinRevisar = (manada as { revisado?: boolean } | null)?.revisado === false;
  const bloques = (bloquesData ?? []) as { id: string; titulo: string; texto: string | null; foto_ruta: string | null }[];
  const galeria = club.web_galeria ?? [];
  // Los apartados que puede tener esta web (comercios, solo en un club) y los que salen ahora.
  const apartados = SECCIONES_WEB.filter((s) => !s.soloClub || esClub(club.tipo)).map(({ clave, nombre }) => ({ clave, nombre: clave === "sede" ? pal.dondeEstamos : nombre }));
  const visibles = seccionesDeLaWeb(club);
  const escondido = (clave: SeccionWeb) =>
    visibles.includes(clave) ? null : (
      <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        Ahora está escondido: enciéndelo arriba, en «Cómo se ve tu web», para que salga.
      </p>
    );

  // En el ordenador ancho (xl), dos columnas: a la izquierda el orden de la web, los apartados propios y la galería; a la
  // derecha, el formulario (imagen, textos, dónde, contacto). En el móvil, el orden de siempre (el del código).
  return (
    <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-10">
    <div className="flex flex-col gap-8 xl:col-start-1">
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <div>
        <h1 className="titular text-3xl">Web del {pal.club}</h1>
        <p className="mt-1 text-muted-foreground">
          Lo que ve cualquiera que entre en la página del {pal.club}, sea {pal.socio} o no. Es vuestra web: podéis darla en vez de otra.
        </p>
      </div>

      <Button asChild variant="outline">
        <a href={`/c/${slug}`} target="_blank" rel="noreferrer">
          <ExternalLink />
          Ver cómo queda la web
        </a>
      </Button>

    </div>
      <Formulario
        accion={guardarWebDelClub.bind(null, slug)}
        boton={`Guardar la web del ${pal.club}`}
        tamano="lg"
        vaciar={false}
        className={`gap-8 xl:col-start-2 xl:row-span-2 xl:row-start-1 ${CLASE_FORMULARIO_ASISTENTE}`}
        confirmarSi={{
          campo: "tipo",
          distintoDe: club.tipo,
          texto:
            club.tipo === "grupo"
              ? "Vais a pasar de grupo a club: cambian los nombres (socios, junta…), aparecen cuotas, documentos y descuentos, y el plan pasa a ser el de club. ¿Seguro?"
              : "Vais a pasar de club a grupo: cambian los nombres (miembros, quien lo lleva…), desaparecen cuotas, documentos y descuentos, y las rutas libres pasan a oficiales. ¿Seguro?",
        }}
      >
        <WebDelClubPorPasos
          incompleta={!club.logo_ruta || !club.portada_ruta || !club.descripcion}
          modoPedido={modo === "pasos" || modo === "todo" ? modo : null}
          pasos={[
            {
              id: "imagen",
              titulo: "¿Cómo os reconocen?",
              rotulo: "Imagen",
              explicacion: `El logo o escudo sale en la app y en la web, y de él sale el color del ${pal.club}; la foto grande va arriba en la portada de la web.`,
              contenido: (
                <>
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
                lado={2200}
                forma="apaisada"
                actuales={club.portada_ruta && portada ? [{ ruta: club.portada_ruta, url: portada }] : []}
              />
              <p className="mt-1.5 text-sm text-muted-foreground">Mejor apaisada: el grupo, las motos, una carretera vuestra.</p>
            </div>
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              Sube las fotos tal como salen del móvil: la app las reduce sola antes de guardarlas. El {pal.club} lleva{" "}
              <strong className="text-foreground">{usadas} de {limite}</strong> imágenes (cuentan el logo, la portada, la galería, los apartados y las fotos de las noticias).
            </p>
            <ColorDelClub actual={club.color} leyenda={`Color del ${pal.club}`} />
                </>
              ),
            },
            {
              id: "quienes",
              titulo: "¿Quiénes sois?",
              rotulo: "Textos",
              explicacion: `Lo que lee quien entra en la web por primera vez: el nombre, una frase y cómo es el ${pal.club}.`,
              contenido: (
                <>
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
                </>
              ),
            },
            {
              id: "sede",
              titulo: "¿Dónde os juntáis?",
              rotulo: pal.dondeEstamos,
              opcional: true,
              explicacion: "La sede, el bar o el sitio de siempre: sale en la web con su mapa y los botones para llegar.",
              contenido: (
                <>
                  <p className="text-sm text-muted-foreground">Si no tenéis, deja el nombre vacío y quita el punto: este apartado no sale.</p>
            <Campo etiqueta="Nombre o dirección del sitio" htmlFor="sede_nombre">
              <Input id="sede_nombre" name="sede_nombre" maxLength={120} placeholder="Bar La Curva, Av. del Mar 12" defaultValue={club.sede_nombre ?? undefined} />
            </Campo>
            <ElegirPunto prefijo="sede" punto={club.sede_lat !== null && club.sede_lon !== null ? [club.sede_lat, club.sede_lon] : null} />
            {escondido("sede")}
                </>
              ),
            },
            {
              id: "contacto",
              titulo: "¿Cómo os escriben?",
              rotulo: "Contacto y redes",
              opcional: true,
              explicacion: `Lo que rellenes sale en la web del ${pal.club}. Lo que dejes vacío, no.`,
              contenido: (
                <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-x-4">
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
                </div>
              ),
            },
            {
              id: "ajustes",
              titulo: "Lo demás",
              rotulo: "Ajustes",
              opcional: true,
              explicacion: "Qué sois, si es privado, el botón grande de la web y lo del ranking. Si no sabes, déjalo como está.",
              contenido: (
                <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-semibold">¿Qué sois?</legend>
              {(
                [
                  { valor: "club", titulo: "Un motoclub", detalle: "Con presidente, junta y socios. Las salidas las organizan la junta y los jefes de ruta." },
                  { valor: "grupo", titulo: "Un grupo de amigos que sale en moto", detalle: "Sin junta ni cargos. Cualquiera del grupo puede proponer una salida." },
                ] as const
              ).map((o) => (
                <label key={o.valor} className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="radio" name="tipo" value={o.valor} defaultChecked={club.tipo === o.valor} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                  <span>
                    <span className="block font-bold">{o.titulo}</span>
                    <span className="text-sm text-muted-foreground">{o.detalle}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {/* Las cuotas son de clubes: un club puede no llevarlas (y entonces no salen en ningún sitio). */}
            {club.tipo === "grupo" ? null : (
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4 has-checked:border-primary has-checked:bg-primary/10">
                <input type="hidden" name="cuotas_en_formulario" value="1" />
                <input type="checkbox" name="lleva_cuotas" defaultChecked={!club.sin_cuotas} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                <span>
                  <span className="block font-bold">El club lleva cuotas</span>
                  <span className="text-sm text-muted-foreground">Si no cobráis cuotas, quítala: dejan de salir en los menús, el inicio y el carné.</span>
                </span>
              </label>
            )}
            {/* Privado: nadie de fuera ve nada del club (ni web, ni salidas, ni «Quiero unirme»). */}
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-input p-4 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="privado" defaultChecked={club.privado || sinRevisar} disabled={sinRevisar} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="block font-bold">{pal.Club} privado</span>
                <span className="text-sm text-muted-foreground">
                  Solo lo ve quien es de dentro. Quien no lo es no ve vuestra web, ni las salidas, ni las noticias, ni puede
                  pedir unirse; tampoco salís en la lista de clubes, en las rutas abiertas ni en la Liga. Para entrar hace
                  falta una invitación vuestra.
                </span>
                {sinRevisar ? (
                  <span className="mt-2 block text-sm font-semibold">
                    De momento es privado: en cuanto lo revisemos (suele ser en el día) podréis hacerlo público.
                  </span>
                ) : null}
              </span>
            </label>
            <Campo etiqueta="Texto del botón grande" htmlFor="web_boton" ayuda="El botón principal de la portada. Si lo dejas vacío, pone «Quiero unirme».">
              <Input id="web_boton" name="web_boton" maxLength={40} placeholder="Quiero unirme" defaultValue={club.web_boton ?? undefined} />
            </Campo>
            <Campo etiqueta="Meta de km para este año, entre todos (opcional)" htmlFor="meta_km" ayuda="Sale en el inicio con su barra: «Entre todos, 12.000 de 20.000 km». Cuenta cada salida por cada uno que va.">
              <Input id="meta_km" name="meta_km" inputMode="numeric" maxLength={9} placeholder="20000" defaultValue={manada?.meta_km ?? undefined} />
            </Campo>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
              <input type="checkbox" name="en_liga" defaultChecked={manada?.en_liga ?? true} className="mt-1 size-5 shrink-0 accent-(--primary)" />
              <span>
                <span className="block font-semibold">Salir en la Liga {club.tipo === "grupo" ? "de clubes y grupos" : "de clubes"} de Jauría</span>
                <span className="text-sm text-muted-foreground">Los clubes ordenados por km por miembro cada mes. Solo sale el {pal.club} (nombre, logo y km), nunca nadie del {pal.club}.</span>
              </span>
            </label>
                </>
              ),
            },
          ]}
        />
      </Formulario>

    <div className="flex flex-col gap-8 xl:col-start-1">
      {/* Va aquí y no arriba: en el móvil, el paso a paso de la web sale justo después del título (en el ordenador queda
          igual, a la izquierda). */}
      <section>
        <TituloSeccion>Cómo se ve tu web</TituloSeccion>
        <Card className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Enciende o apaga cada apartado y súbelo o bájalo con las flechas. Los que estén vacíos no salen aunque estén encendidos.
          </p>
          <OrdenDeLaWeb slug={slug} apartados={apartados} visibles={visibles} />
        </Card>
      </section>

      <section>
        <TituloSeccion id="apartados">Apartados propios</TituloSeccion>
        <Card className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Lo que queráis contar además: la historia del {pal.club}, la concentración anual, cómo hacerse {pal.socio}, normas de las salidas… Cada uno con su
            título, su texto y una foto si queréis. Hasta 10.
          </p>
          {bloques.length ? (
            <ul className="flex flex-col gap-2">
              {bloques.map((b) => {
                const foto = urlDeFoto(b.foto_ruta, "pequena");
                return (
                  <li key={b.id} className="flex items-center gap-3 rounded-xl border p-2">
                    {foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={foto} alt="" className="size-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <FileText className="size-6 text-muted-foreground" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{b.titulo}</span>
                      {b.texto ? <span className="block truncate text-sm text-muted-foreground">{b.texto}</span> : null}
                    </span>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/c/${slug}/junta/web/bloque/${b.id}`} aria-label={`Editar «${b.titulo}»`}>
                        <Pencil />
                        Editar
                      </Link>
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {escondido("bloques")}
          {bloques.length < 10 ? (
            <div className="rounded-xl border border-dashed p-4">
              <p className="mb-3 font-semibold">Añadir un apartado</p>
              <Formulario accion={crearBloque.bind(null, slug)} boton="Añadir el apartado">
                <Campo etiqueta="Título del apartado" htmlFor="bloque_titulo">
                  <Input id="bloque_titulo" name="titulo" required maxLength={80} placeholder="Nuestra historia" />
                </Campo>
                <Campo etiqueta="Texto del apartado" htmlFor="bloque_texto" ayuda="Deja una línea en blanco para empezar otro párrafo. Los enlaces se pueden tocar.">
                  <Textarea id="bloque_texto" name="texto" maxLength={4000} className="min-h-32" />
                </Campo>
                <SelectorDeFotos nombre="foto" maximo={1} etiqueta="Subir foto del apartado" forma="apaisada" />
              </Formulario>
            </div>
          ) : (
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Ya hay 10 apartados, el máximo. Borra alguno para añadir otro.</p>
          )}
        </Card>
      </section>

      <section>
        <TituloSeccion>Galería de la web</TituloSeccion>
        <Card className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">Hasta 12 fotos del {pal.club}: salidas, concentraciones, las motos. En la web salen en cuadrícula y se abren en grande.</p>
          <Formulario accion={guardarGaleria.bind(null, slug)} boton="Guardar la galería" vaciar={false}>
            <SelectorDeFotos
              key={`galeria-${galeria.join(",")}`}
              nombre="galeria"
              maximo={12}
              etiqueta="Añadir fotos a la galería"
              actuales={galeria.map((ruta) => ({ ruta, url: urlDeFoto(ruta, "pequena") ?? "" }))}
            />
          </Formulario>
          {escondido("galeria")}
        </Card>
      </section>

      {/* El muro de pegatinas de la portada de Jauría (migración 161): solo sale cuando la administración la acepta. */}
      <section>
        <TituloSeccion id="pegatina">Vuestra pegatina en el muro</TituloSeccion>
        <Card className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            En la portada de Jauría hay un muro con las pegatinas de los clubes y grupos. Sube una foto de la vuestra (mejor de
            frente y recortada): la revisamos y, si está bien, sale en el muro con un enlace a vuestra web.
          </p>
          {pegatina && fotoPegatina ? (
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fotoPegatina} alt={`Pegatina de ${club.nombre}`} className="size-24 shrink-0 object-contain" />
              <div className="min-w-0">
                <p className="font-semibold">
                  {pegatina.estado === "aceptada"
                    ? "Aceptada: ya sale en el muro."
                    : pegatina.estado === "pendiente"
                      ? "Pendiente: la revisamos y sale en el muro en cuanto la aceptemos."
                      : "No la hemos aceptado."}
                </p>
                {pegatina.estado === "rechazada" && pegatina.motivo ? <p className="text-sm text-muted-foreground">Motivo: {pegatina.motivo}</p> : null}
                {pegatina.estado === "rechazada" ? <p className="text-sm text-muted-foreground">Podéis subir otra abajo.</p> : null}
              </div>
            </div>
          ) : null}
          <Formulario accion={ponerPegatina.bind(null, slug)} boton={pegatina ? "Enviar otra pegatina" : "Enviar la pegatina"}>
            <SelectorDeFotos nombre="pegatina" maximo={1} etiqueta="Elegir la foto de la pegatina" lado={512} formato="image/webp" />
            {pegatina?.estado === "aceptada" ? (
              <p className="text-sm text-muted-foreground">Si enviáis otra, la de ahora deja de salir hasta que revisemos la nueva.</p>
            ) : null}
          </Formulario>
          {pegatina ? (
            <Formulario accion={quitarPegatina.bind(null, slug)} boton="Quitar la pegatina" variante="outline" confirmar="¿Quitar vuestra pegatina del muro?" />
          ) : null}
        </Card>
      </section>
    </div>
    </div>
  );
}
