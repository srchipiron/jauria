import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText, Gauge, Lock, Phone, Printer } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { CamposDeApunte } from "@/components/campos-de-apunte";
import { apuntarKm, apuntarMantenimiento, ponerFecha, ponerTelefonoDeAsistencia, quitarDelTaller, quitarPapel, renovarFecha, subirPapel } from "@/lib/acciones-taller";
import { FicheroDePapel } from "@/components/fichero-de-papel";
import { tamano } from "@/lib/documentos";
import { BotonConHoja } from "@/components/hoja";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { COLUMNAS_ANTIRROBO, type Antirrobo } from "@/lib/antirrobo";
import { FichaAntirrobo } from "@/components/ficha-antirrobo";
import { crearCliente } from "@/lib/supabase/server";
import {
  CLASES_DE_PAPEL, COLUMNAS_APUNTE, COLUMNAS_FECHA, COLUMNAS_PAPEL, nombreDePapel, type Papel, cuandoVence, cuandoVenceKm, diaCorto, diasHasta, estaCerca, euros, hoyPeninsular, kmDeLaMoto, kmHasta, KM_DE_AVISO, NOMBRE_DE_CLASE, nombreDeFecha, TIPOS_DE_FECHA,
  type Apunte, type FechaDelTaller,
} from "@/lib/taller";
import { COLUMNAS_MOTO, ES_UUID, type Moto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi taller" };

const CASILLA =
  "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-input px-2 py-2 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary";

// El taller de una de mis motos: fechas que vencen y cuaderno de mantenimiento. Solo lo veo yo.
export default async function TallerDeUnaMoto({ params }: { params: Promise<{ club: string; moto: string }> }) {
  const { club: slug, moto: motoId } = await params;
  const { usuario } = await exigirSocio(slug);
  if (!ES_UUID.test(motoId)) notFound();
  const supabase = await crearCliente();
  const [{ data: m }, { data: f }, { data: a }, { data: r }, { data: p }, sitio] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("id", motoId).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("taller_fechas").select(COLUMNAS_FECHA).eq("moto_id", motoId).order("vence"),
    supabase.from("taller_apuntes").select(COLUMNAS_APUNTE).eq("moto_id", motoId).order("fecha", { ascending: false }).order("creado_en", { ascending: false }),
    supabase.from("motos_antirrobo").select(COLUMNAS_ANTIRROBO).eq("moto_id", motoId).maybeSingle(),
    supabase.from("taller_papeles").select(COLUMNAS_PAPEL).eq("moto_id", motoId).order("subido_en", { ascending: false }),
    direccionDelSitio(),
  ]);
  const antirrobo = r as Antirrobo | null;
  if (!m) notFound();
  const moto = m as Moto;
  const fechas = (f ?? []) as FechaDelTaller[];
  const apuntes = (a ?? []) as Apunte[];
  const papeles = (p ?? []) as Papel[];
  const hoy = hoyPeninsular();
  const total = apuntes.reduce((s, x) => s + Number(x.coste ?? 0), 0);
  const kmMoto = kmDeLaMoto(apuntes);

  return (
    <>
      <div>
        <Link href={`/c/${slug}/taller`} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Mi taller
        </Link>
        <h1 className="titular text-3xl">{moto.nombre ?? "Mi moto"}</h1>
        <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" /> Solo lo ves tú.
        </p>
      </div>

      {/* Los km que lleva: con ellos avisamos de lo que vence por kilómetros. */}
      <Card className="flex flex-col gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <Gauge className="size-5 text-primary" />
          {kmMoto !== null ? `Lleva ${kmMoto.toLocaleString("es-ES")} km` : "¿Cuántos km lleva?"}
        </p>
        <Formulario accion={apuntarKm.bind(null, slug, moto.id)} boton="Apuntar los km de hoy" tamano="sm" variante="outline">
          <div className="flex flex-col gap-2">
            <Input name="km" inputMode="numeric" maxLength={14} required placeholder="Por ejemplo, 38200" aria-label="Los km que marca hoy" />
            {/* Solo hace falta si ya hay km apuntados: sin ellos no hay «menor» que confirmar. */}
            {kmMoto !== null ? (
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" name="km_seguro" value="si" className="size-5 shrink-0 accent-(--primary)" />
                Sí, es correcta aunque sea menos de {kmMoto.toLocaleString("es-ES")} km
              </label>
            ) : null}
          </div>
        </Formulario>
      </Card>

      <section>
        <TituloSeccion>Fechas que vencen</TituloSeccion>
        {fechas.length ? (
          <ul className="mb-4 flex flex-col gap-2">
            {fechas
              .map((x) => {
                const faltanKm = kmHasta(x.vence_km, kmMoto);
                return { x, faltanKm, vencida: diasHasta(x.vence, hoy) < 0 || (faltanKm !== null && faltanKm < 0) };
              })
              // Lo ya vencido, arriba: es lo primero que hay que resolver.
              .sort((a, b) => Number(b.vencida) - Number(a.vencida))
              .map(({ x, faltanKm, vencida }) => {
              const cerca = estaCerca(x, kmMoto, hoy);
              return (
                <li key={x.id}>
                  <Card className={vencida ? "flex flex-wrap items-center gap-3 border-destructive/70" : "flex flex-wrap items-center gap-3"}>
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {nombreDeFecha(x)}
                        {vencida ? <Badge variant="aviso" className="bg-destructive text-white dark:text-black">Vencida</Badge> : cerca ? <Badge variant="aviso">Pronto</Badge> : null}
                      </p>
                      <p className={cerca ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
                        {diaCorto(x.vence)} · {cuandoVence(x.vence, hoy)}
                      </p>
                      {x.vence_km !== null ? (
                        <p className={faltanKm !== null && faltanKm <= KM_DE_AVISO ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
                          o {cuandoVenceKm(x.vence_km, kmMoto)}
                          {x.cada_km ? ` · cada ${x.cada_km.toLocaleString("es-ES")} km` : ""}
                        </p>
                      ) : null}
                      {x.telefono ? (
                        <a href={`tel:${x.telefono.replaceAll(" ", "")}`} className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-primary">
                          <Phone className="size-4" /> Asistencia en carretera: {x.telefono}
                        </a>
                      ) : null}
                      {x.nota ? <p className="mt-1 text-sm text-muted-foreground">{x.nota}</p> : null}
                    </div>
                    <div className="flex w-full flex-wrap gap-2">
                      <Formulario
                        accion={renovarFecha.bind(null, slug, x.id, 1)}
                        boton={cerca ? "Hecha: renovar un año" : "Renovar un año"}
                        tamano="sm"
                        variante={cerca ? "default" : "outline"}
                      />
                      {x.tipo === "itv" ? (
                        <Formulario accion={renovarFecha.bind(null, slug, x.id, 2)} boton="Dos años" tamano="sm" variante="outline" />
                      ) : null}
                      {x.tipo === "seguro" ? (
                        <BotonConHoja texto={x.telefono ? "Cambiar el teléfono" : "Poner el teléfono de asistencia"} titulo="Asistencia en carretera" className="h-11 px-4 text-base">
                          <p className="text-sm text-muted-foreground">Viene en la póliza o en la tarjeta del seguro. Te sale a mano en «Tengo un problema en ruta». Déjalo vacío para quitarlo.</p>
                          <Formulario accion={ponerTelefonoDeAsistencia.bind(null, slug, x.id)} boton="Guardar" vaciar={false}>
                            <Campo etiqueta="Teléfono de asistencia en carretera" htmlFor={`tel-${x.id}`}>
                              <Input id={`tel-${x.id}`} name="telefono" type="tel" autoComplete="off" inputMode="tel" maxLength={24} placeholder="900 123 456" defaultValue={x.telefono ?? ""} />
                            </Campo>
                          </Formulario>
                        </BotonConHoja>
                      ) : null}
                      <Formulario
                        accion={quitarDelTaller.bind(null, slug, "fecha", x.id)}
                        boton="Quitar"
                        variante="ghost"
                        tamano="sm"
                        confirmar={`¿Quitar la fecha de «${nombreDeFecha(x)}»?`}
                      />
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mb-4 text-muted-foreground">Apunta cuándo vencen la ITV y el seguro: un mes antes te lo recordamos en el inicio. La revisión puede ir también por km.</p>
        )}
        <Formulario accion={ponerFecha.bind(null, slug, moto.id)} boton="Guardar la fecha">
          {/* «Mi taller» trae aquí con un toque cuando la moto no tiene fechas (#poner-fecha). */}
          <Card id="poner-fecha" className="flex scroll-mt-24 flex-col gap-4">
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">¿De qué es la fecha?</legend>
              <div className="grid grid-cols-3 gap-2">
                {TIPOS_DE_FECHA.map(({ tipo, nombre }, i) => (
                  <label key={tipo} className={CASILLA}>
                    <input type="radio" name="tipo" value={tipo} defaultChecked={i === 0} className="sr-only" />
                    {nombre}
                  </label>
                ))}
              </div>
            </fieldset>
            <Campo etiqueta="Vence el" htmlFor="vence">
              <Input id="vence" name="vence" type="date" required />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="O a los km (si quieres)" htmlFor="vence_km" ayuda="Lo que llegue antes.">
                <Input id="vence_km" name="vence_km" inputMode="numeric" maxLength={14} placeholder="38000" />
              </Campo>
              <Campo etiqueta="Se repite cada (km)" htmlFor="cada_km" ayuda="Al renovarla, salta sola.">
                <Input id="cada_km" name="cada_km" inputMode="numeric" maxLength={14} placeholder="6000" />
              </Campo>
            </div>
            <Campo etiqueta="Detalle (opcional)" htmlFor="titulo" ayuda="Por ejemplo, la compañía del seguro. Si has elegido «Otra», di de qué es.">
              <Input id="titulo" name="titulo" maxLength={80} />
            </Campo>
            <Campo
              etiqueta="Teléfono de asistencia en carretera (solo el seguro)"
              htmlFor="telefono"
              ayuda="Viene en la póliza o en la tarjeta del seguro. Te sale a mano en «Tengo un problema en ruta»."
            >
              <Input id="telefono" name="telefono" type="tel" autoComplete="off" inputMode="tel" maxLength={24} placeholder="900 123 456" />
            </Campo>
          </Card>
        </Formulario>
      </section>

      <section>
        <TituloSeccion>Papeles de la moto</TituloSeccion>
        {papeles.length ? (
          <ul className="mb-4 flex flex-col gap-2" aria-label="Papeles guardados">
            {papeles.map((x) => (
              <li key={x.id}>
                <Card className="flex items-center gap-3">
                  <a
                    href={`/c/${slug}/taller/${moto.id}/papel/${x.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 font-semibold text-primary"
                  >
                    <FileText className="size-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block">{nombreDePapel(x)}</span>
                      <span className="block truncate text-sm font-normal text-muted-foreground">
                        {x.clase !== "otro" && x.titulo ? `${x.titulo} · ` : ""}
                        {x.tipo === "application/pdf" ? "PDF" : "Foto"} · {tamano(x.bytes)}
                      </span>
                    </span>
                  </a>
                  <Formulario
                    accion={quitarPapel.bind(null, slug, x.id)}
                    boton="Quitar"
                    variante="ghost"
                    tamano="sm"
                    confirmar={`¿Quitar «${nombreDePapel(x)}»? Se borra el fichero.`}
                  />
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 text-muted-foreground">Guarda aquí la póliza del seguro y el permiso de circulación, en PDF o con una foto: los tendrás en el móvil en un control o si pasa algo.</p>
        )}
        {papeles.length < 10 ? (
          <Formulario accion={subirPapel.bind(null, slug, moto.id)} boton="Guardar el papel">
            <Card className="flex flex-col gap-4">
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">¿Qué papel es?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {CLASES_DE_PAPEL.map(({ clase, nombre }, i) => (
                    <label key={clase} className={CASILLA}>
                      <input type="radio" name="clase" value={clase} defaultChecked={i === 0} className="sr-only" />
                      {nombre}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Campo etiqueta="El papel, en PDF o foto" htmlFor="papel-fichero" ayuda="Hasta 4 MB. Si haces la foto con el móvil, la achicamos al subirla.">
                <FicheroDePapel id="papel-fichero" />
              </Campo>
              <Campo etiqueta="Detalle (opcional)" htmlFor="papel-titulo" ayuda="Por ejemplo, la compañía y el año. Si has elegido «Otro papel», di cuál es.">
                <Input id="papel-titulo" name="titulo" maxLength={80} />
              </Campo>
            </Card>
          </Formulario>
        ) : (
          <p className="text-sm text-muted-foreground">Ya tienes 10 papeles en esta moto, el máximo. Quita alguno antiguo para guardar otro.</p>
        )}
      </section>

      <section>
        <TituloSeccion>Cuaderno de mantenimiento</TituloSeccion>
        {apuntes.length ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {apuntes.length === 1 ? "1 apunte" : `${apuntes.length} apuntes`}
              {total > 0 ? ` · ${euros(total)} en total` : ""}
            </p>
            <Link href={`/c/${slug}/taller/${moto.id}/cuaderno`} className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary">
              <Printer className="size-4" /> El cuaderno para imprimir o guardar en PDF (por si vendes la moto)
            </Link>
            <ul className="mb-4 flex flex-col gap-2">
              {apuntes.map((x) => (
                <li key={x.id}>
                  <Card className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{x.que}</p>
                      <p className="text-sm text-muted-foreground">
                        {diaCorto(x.fecha)}{x.clase === "km" ? "" : ` · ${NOMBRE_DE_CLASE[x.clase]}`}
                        {x.km !== null ? ` · ${x.km.toLocaleString("es-ES")} km` : ""}
                        {x.coste !== null ? ` · ${euros(Number(x.coste))}` : ""}
                      </p>
                      {x.taller ? <p className="text-sm text-muted-foreground">En {x.taller}</p> : null}
                      {x.nota ? <p className="mt-1 text-sm whitespace-pre-line text-foreground/90">{x.nota}</p> : null}
                    </div>
                    <div className="flex shrink-0 flex-col gap-2">
                      <Link
                        href={`/c/${slug}/taller/${moto.id}/apunte/${x.id}`}
                        className="inline-flex h-11 items-center justify-center rounded-full border px-4 text-sm font-semibold hover:bg-muted"
                      >
                        Corregir
                      </Link>
                      <Formulario
                        accion={quitarDelTaller.bind(null, slug, "apunte", x.id)}
                        boton="Borrar"
                        variante="ghost"
                        tamano="sm"
                        confirmar={`¿Borrar el apunte «${x.que}»?`}
                      />
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mb-4 text-muted-foreground">Todavía no hay nada apuntado. Empieza por lo último que le hiciste.</p>
        )}
        <Formulario accion={apuntarMantenimiento.bind(null, slug, moto.id)} boton="Apuntar en el cuaderno">
          <CamposDeApunte hoy={hoy} kmMoto={kmMoto} />
        </Formulario>
      </section>

      <FichaAntirrobo slug={slug} motoId={moto.id} nombre={moto.nombre} ficha={antirrobo} hoy={hoy} sitio={sitio} />
    </>
  );
}
