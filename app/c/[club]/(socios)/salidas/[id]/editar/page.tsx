import { ElegirFecha } from "@/components/elegir-fecha";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { EditorDeRuta } from "@/components/editor-de-ruta";
import { leerParadas } from "@/lib/tiempo-ruta";
import { CasillasDeTiposDeMoto } from "@/components/icono-moto";
import { Formulario } from "@/components/formulario";
import { CamposConfigInscripcion } from "@/components/inscripcion";
import { guardarInscripcionSalida } from "@/lib/acciones-inscripciones";
import type { ConfigInscripcion } from "@/lib/inscripciones";
import { SelectorDeFotos } from "@/components/selector-de-fotos";
import { urlDeFoto } from "@/lib/fotos";
import { leerRuta } from "@/lib/gpx";
import { mapaDelClub } from "@/lib/inicio-mapa";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { borrarSalida, cambiarEstadoDeSalida, guardarSalida } from "@/lib/acciones";
import { isoAFechaLocal } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { CandadoDePlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";
import { DIFICULTADES, palabras, type Salida } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Editar salida" };


// Editar o cancelar una salida ya creada. Solo quien organiza salidas en el club.
export default async function EditarSalida({
  params,
  searchParams,
}: {
  params: Promise<{ club: string; id: string }>;
  searchParams: Promise<{ nueva?: string }>;
}) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  const conPlan = await clubConPlan(club.id);
  if (!puede("salidas.organizar") && !puede("salidas.proponer")) redirect(`/c/${slug}/salidas/${id}`);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const { data } = await supabase.from("salidas").select("*").eq("id", id).eq("club_id", club.id).maybeSingle();
  if (!data) notFound();
  // En un grupo, quien propone salidas lleva solo las suyas.
  if (!puede("salidas.organizar") && (data as { creado_por: string | null }).creado_por !== usuario.id) redirect(`/c/${slug}/salidas/${id}`);
  const salida = data as Salida & { ruta: unknown; paradas: unknown; abrir_obligatorio: boolean };
  const cancelada = salida.estado === "cancelada";
  // Una salida que ya ha empezado no se cancela, ni se vuelve a poner en pie, ni se borra (lo que pasó, pasó).
  const empezada = new Date(salida.fecha).getTime() < Date.now();
  const { nueva } = await searchParams;

  // Si la salida aún no tiene punto, el mapa empieza en la zona del club; y los sitios de siempre, a un toque.
  const { inicio, habituales, rutas, paradas: deSiempre } = await mapaDelClub(club.id, id);

  return (
    <>
      <Link href={`/c/${slug}/salidas/${id}`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Volver a la salida
      </Link>

      <h1 className="text-2xl font-extrabold tracking-tight">Editar salida</h1>

      {nueva ? (
        <p role="status" className="flex items-start gap-2 border-l-4 border-exito py-1.5 pl-3 text-sm text-exito">
          <CircleCheck className="mt-0.5 size-4 shrink-0" />
          Salida creada: ya se pueden apuntar.
        </p>
      ) : null}
      {/* Sin el punto en el mapa no se puede abrir la ruta con «Estoy aquí», y la salida se cancelaría sola
          (auditoría del 6/12/2026: la presidenta de un club nuevo leía «Si quieres» y lo dejaba para luego). */}
      {salida.abrir_obligatorio && !cancelada && (salida.encuentro_lat === null || salida.encuentro_lon === null) ? (
        <p role="alert" className="border-l-4 border-destructive py-1.5 pl-3 text-sm font-semibold text-destructive">
          Marca el punto de encuentro en el mapa, más abajo: sin él, el día de la salida no podrás abrirla con «Estoy aquí» y se
          cancelaría sola.
        </p>
      ) : nueva ? (
        <p className="text-sm text-muted-foreground">Si quieres, sube también la ruta.</p>
      ) : null}

      <Card data-pantalla-ancha>
        <Formulario accion={guardarSalida.bind(null, slug, id)} boton="Guardar cambios" vaciar={false}>
          <Campo etiqueta="Nombre de la salida" htmlFor="titulo">
            <Input id="titulo" name="titulo" required maxLength={140} defaultValue={salida.titulo} />
          </Campo>
          <Campo etiqueta="Día y hora" htmlFor="fecha">
            <ElegirFecha id="fecha" name="fecha" requerido defaultValue={isoAFechaLocal(salida.fecha)} />
          </Campo>
          {/* Dónde se queda, la ruta y las paradas, juntos y sobre el mismo mapa (igual que al crearla). */}
          <EditorDeRuta
            lugar={salida.punto_encuentro}
            habituales={habituales}
            rutasDeAntes={rutas}
            slug={slug}
            punto={salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null}
            ruta={leerRuta(salida.ruta)}
            rutaNombre={salida.ruta_nombre}
            rutaEnlace={salida.ruta_enlace}
            inicio={inicio}
            paradas={{ inicial: leerParadas(salida.paradas), salidaIso: salida.fecha, vuelta: salida.vuelta, deSiempre }}
          />
          <Campo
            etiqueta="Plazas"
            htmlFor="plazas"
            ayuda={salida.apuntados ? `Déjalo vacío si no hay límite. ${salida.apuntados === 1 ? "Ya hay 1 apuntado" : `Ya hay ${salida.apuntados} apuntados`}: no puede quedar por debajo.` : "Déjalo vacío si no hay límite."}
          >
            <Input id="plazas" name="plazas" type="number" inputMode="numeric" min={1} step={1} defaultValue={salida.plazas ?? undefined} />
          </Campo>
          <CasillasDeTiposDeMoto marcados={salida.tipos_moto} />
          <Campo etiqueta="Detalles (opcional)" htmlFor="descripcion">
            <Textarea id="descripcion" name="descripcion" maxLength={10000} defaultValue={salida.descripcion ?? undefined} />
          </Campo>
          <div id="datos" className="flex scroll-mt-24 flex-col gap-4 border-t pt-4">
            <div>
              <p className="font-semibold">Datos prácticos</p>
              <p className="text-sm text-muted-foreground">Todos opcionales: rellena solo los que vengan a cuento. Dónde se desayuna, se come o se reposta va en las paradas, arriba.</p>
            </div>
            {/* Dónde se come y dónde se reposta van ahora en las paradas (con su km y su hora). Estos dos campos solo salen
                en las salidas que ya los tenían escritos, para poder cambiarlos o vaciarlos. */}
            {salida.comida ? (
              <Campo etiqueta="Dónde se come" htmlFor="comida" ayuda="Mejor como parada «Comida», arriba: así sale a qué hora llegáis.">
                <Input id="comida" name="comida" maxLength={300} defaultValue={salida.comida} />
              </Campo>
            ) : null}
            <Campo etiqueta="Qué cuesta" htmlFor="precio" ayuda="Menú, entradas, peajes…">
              <Input id="precio" name="precio" maxLength={200} defaultValue={salida.precio ?? undefined} />
            </Campo>
            {salida.repostaje ? (
              <Campo etiqueta="Dónde se reposta" htmlFor="repostaje" ayuda="Mejor como parada «Repostaje», arriba.">
                <Input id="repostaje" name="repostaje" maxLength={300} defaultValue={salida.repostaje} />
              </Campo>
            ) : null}
            <Campo etiqueta="Vuelta prevista" htmlFor="vuelta" ayuda="Por ejemplo: «sobre las 18:00».">
              <Input id="vuelta" name="vuelta" maxLength={200} defaultValue={salida.vuelta ?? undefined} />
            </Campo>
            <Campo etiqueta="Qué llevar" htmlFor="llevar" ayuda="Traje de agua, bañador, depósito lleno…">
              <Input id="llevar" name="llevar" maxLength={500} defaultValue={salida.llevar ?? undefined} />
            </Campo>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Dificultad</legend>
              <div className="grid grid-cols-4 gap-2">
                {[{ valor: "", nombre: "Sin decir" }, ...DIFICULTADES].map((d) => (
                  <label key={d.valor} className="flex h-11 cursor-pointer items-center justify-center rounded-lg border border-input text-sm font-semibold has-checked:border-primary has-checked:bg-primary/10">
                    <input type="radio" name="dificultad" value={d.valor} defaultChecked={(salida.dificultad ?? "") === d.valor} className="sr-only" />
                    {d.nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {/* El cartel lo sube quien organiza las salidas (es una imagen del club): a quien lleva solo su ruta no se le ofrece. */}
          {puede("salidas.organizar") ? (
          <div id="cartel" className="scroll-mt-24 border-t pt-4">
            <p className="mb-1.5 text-sm font-medium">Cartel de la salida (opcional)</p>
            <SelectorDeFotos
              key={`cartel-${salida.cartel_ruta}`}
              nombre="cartel"
              maximo={1}
              etiqueta="Subir cartel"
              actuales={salida.cartel_ruta ? [{ ruta: salida.cartel_ruta, url: urlDeFoto(salida.cartel_ruta, "pequena")! }] : []}
            />
            <p className="mt-1.5 text-sm text-muted-foreground">Sale en grande en la salida y de fondo en el inicio de los {palabras(club.tipo).socios}.</p>
          </div>
          ) : null}
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
            <input type="checkbox" name="abierta" defaultChecked={salida.abierta} className="mt-1 size-5 shrink-0 accent-(--primary)" />
            <span>
              <span className="block font-semibold">Salida abierta</span>
              <span className="text-sm text-muted-foreground">La ve cualquiera: sale en la web del {palabras(club.tipo).club} y, si es oficial, en «Rutas abiertas» de Jauría para que los moteros de fuera puedan pediros venir. Si no la marcas, solo la ven los {palabras(club.tipo).socios}.</span>
            </span>
          </label>
        </Formulario>
      </Card>

      {puede("salidas.organizar") && salida.oficial && !cancelada ? (
        <section>
          <TituloSeccion id="inscripcion">Inscripción</TituloSeccion>
          {conPlan || salida.inscripcion ? null : <CandadoDePlan que="Abrir inscripciones" slug={slug} administra={puede("club.administrar")} />}
          <Card hidden={!conPlan && !salida.inscripcion}>
            <Formulario accion={guardarInscripcionSalida.bind(null, slug, id)} boton="Guardar la inscripción" vaciar={false}>
              <CamposConfigInscripcion config={salida as unknown as ConfigInscripcion} tipo={club.tipo} />
            </Formulario>
          </Card>
        </section>
      ) : null}

      {empezada ? (
        <section>
          <TituloSeccion>Ya ha empezado</TituloSeccion>
          <p className="text-sm text-muted-foreground">
            Una salida que ya ha empezado no se cancela ni se borra: los puntos de quien fue dependen de ella. Puedes corregir los textos de arriba; si hay algo
            más grave, avisa a la administración desde «Perfil» → «Avisar de un problema».
          </p>
        </section>
      ) : (
      <>
      <section>
        <TituloSeccion>{cancelada ? "La salida está cancelada" : "¿Se suspende?"}</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">
          {cancelada
            ? "Si al final se hace, vuelve a ponerla en pie: los que estaban apuntados siguen en la lista."
            : "Al cancelarla sigue a la vista, marcada como cancelada, y nadie más se puede apuntar. Los apuntados se conservan por si se retoma."}
        </p>
        {cancelada ? (
          <Formulario accion={cambiarEstadoDeSalida.bind(null, slug, id, "programada")} boton="Volver a ponerla en pie" variante="outline" confirmar="¿Volver a poner la salida en pie? A quienes iban les llega un aviso." />
        ) : (
          <Formulario accion={cambiarEstadoDeSalida.bind(null, slug, id, "cancelada")} boton="Cancelar la salida" variante="outline" confirmar="¿Cancelar la salida? A quienes iban les llega un aviso." />
        )}
        <p className="mt-2 text-sm text-muted-foreground">Al cancelarla, a quienes iban les llega un aviso.</p>
      </section>

      {/* Borrar del todo solo lo puede quien organiza las salidas (la base de datos no deja a nadie más). */}
      {puede("salidas.organizar") ? (
      <section>
        <TituloSeccion>Borrar la salida</TituloSeccion>
        <p className="mb-3 text-sm text-muted-foreground">Para una salida puesta por error o de prueba. Se borra del todo, con quién iba y sus dudas.</p>
        <Formulario accion={borrarSalida.bind(null, slug, id)} boton="Borrar la salida" variante="peligro">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-destructive has-checked:bg-destructive/10">
            <input type="checkbox" name="seguro" className="mt-1 size-5 accent-[var(--destructive)]" />
            <span>Sí, quiero borrarla para siempre</span>
          </label>
        </Formulario>
      </section>
      ) : null}
      </>
      )}
    </>
  );
}
