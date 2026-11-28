import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Lock } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { apuntarMantenimiento, ponerFecha, quitarDelTaller, renovarFecha } from "@/lib/acciones-taller";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import {
  CLASES_DE_APUNTE, COLUMNAS_APUNTE, COLUMNAS_FECHA, cuandoVence, diaCorto, diasHasta, DIAS_DE_AVISO, euros, hoyPeninsular, NOMBRE_DE_CLASE, nombreDeFecha, TIPOS_DE_FECHA,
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
  const [{ data: m }, { data: f }, { data: a }] = await Promise.all([
    supabase.from("motos").select(COLUMNAS_MOTO).eq("id", motoId).eq("usuario_id", usuario.id).maybeSingle(),
    supabase.from("taller_fechas").select(COLUMNAS_FECHA).eq("moto_id", motoId).order("vence"),
    supabase.from("taller_apuntes").select(COLUMNAS_APUNTE).eq("moto_id", motoId).order("fecha", { ascending: false }).order("creado_en", { ascending: false }),
  ]);
  if (!m) notFound();
  const moto = m as Moto;
  const fechas = (f ?? []) as FechaDelTaller[];
  const apuntes = (a ?? []) as Apunte[];
  const hoy = hoyPeninsular();
  const total = apuntes.reduce((s, x) => s + Number(x.coste ?? 0), 0);
  const ultimosKm = apuntes.find((x) => x.km !== null)?.km ?? null;

  return (
    <>
      <div>
        <Link href={`/c/${slug}/taller`} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Mi taller
        </Link>
        <h1 className="titular text-3xl">{moto.nombre ?? "Mi moto"}</h1>
        <p className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" /> Solo lo ves tú.
        </p>
      </div>

      <section>
        <TituloSeccion>Fechas que vencen</TituloSeccion>
        {fechas.length ? (
          <ul className="mb-4 flex flex-col gap-2">
            {fechas.map((x) => {
              const d = diasHasta(x.vence, hoy);
              return (
                <li key={x.id}>
                  <Card className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        {nombreDeFecha(x)}
                        {d <= DIAS_DE_AVISO ? <Badge variant="aviso">{d < 0 ? "Vencida" : "Pronto"}</Badge> : null}
                      </p>
                      <p className={d <= DIAS_DE_AVISO ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
                        {diaCorto(x.vence)} · {cuandoVence(x.vence, hoy)}
                      </p>
                      {x.nota ? <p className="mt-1 text-sm text-muted-foreground">{x.nota}</p> : null}
                    </div>
                    <div className="flex w-full flex-wrap gap-2">
                      <Formulario
                        accion={renovarFecha.bind(null, slug, x.id, 1)}
                        boton={d <= DIAS_DE_AVISO ? "Hecha: renovar un año" : "Renovar un año"}
                        tamano="sm"
                        variante={d <= DIAS_DE_AVISO ? "default" : "outline"}
                      />
                      {x.tipo === "itv" ? (
                        <Formulario accion={renovarFecha.bind(null, slug, x.id, 2)} boton="Dos años" tamano="sm" variante="outline" />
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
          <p className="mb-4 text-muted-foreground">Apunta cuándo vencen la ITV y el seguro: un mes antes te lo recordamos en el inicio.</p>
        )}
        <Formulario accion={ponerFecha.bind(null, slug, moto.id)} boton="Guardar la fecha">
          <Card className="flex flex-col gap-4">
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
            <Campo etiqueta="Detalle (opcional)" htmlFor="titulo" ayuda="Por ejemplo, la compañía del seguro. Si has elegido «Otra», di de qué es.">
              <Input id="titulo" name="titulo" maxLength={80} />
            </Campo>
          </Card>
        </Formulario>
      </section>

      <section>
        <TituloSeccion>Cuaderno de mantenimiento</TituloSeccion>
        {apuntes.length ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {apuntes.length === 1 ? "1 apunte" : `${apuntes.length} apuntes`}
              {total > 0 ? ` · ${euros(total)} en total` : ""}
              {ultimosKm !== null ? ` · últimos km apuntados: ${ultimosKm.toLocaleString("es-ES")}` : ""}
            </p>
            <ul className="mb-4 flex flex-col gap-2">
              {apuntes.map((x) => (
                <li key={x.id}>
                  <Card className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{x.que}</p>
                      <p className="text-sm text-muted-foreground">
                        {diaCorto(x.fecha)} · {NOMBRE_DE_CLASE[x.clase]}
                        {x.km !== null ? ` · ${x.km.toLocaleString("es-ES")} km` : ""}
                        {x.coste !== null ? ` · ${euros(Number(x.coste))}` : ""}
                      </p>
                      {x.taller ? <p className="text-sm text-muted-foreground">En {x.taller}</p> : null}
                      {x.nota ? <p className="mt-1 text-sm whitespace-pre-line text-foreground/90">{x.nota}</p> : null}
                    </div>
                    <Formulario
                      accion={quitarDelTaller.bind(null, slug, "apunte", x.id)}
                      boton="Borrar"
                      variante="outline"
                      tamano="sm"
                      className="shrink-0"
                      confirmar={`¿Borrar el apunte «${x.que}»?`}
                    />
                  </Card>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mb-4 text-muted-foreground">Todavía no hay nada apuntado. Empieza por lo último que le hiciste.</p>
        )}
        <Formulario accion={apuntarMantenimiento.bind(null, slug, moto.id)} boton="Apuntar en el cuaderno">
          <Card className="flex flex-col gap-4">
            <Campo etiqueta="¿Qué se le hizo?" htmlFor="que">
              <Input id="que" name="que" required maxLength={160} placeholder="Por ejemplo, cambio de aceite y filtro" />
            </Campo>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Tipo</legend>
              <div className="grid grid-cols-2 gap-2">
                {CLASES_DE_APUNTE.map(({ clase, nombre }) => (
                  <label key={clase} className={CASILLA}>
                    <input type="radio" name="clase" value={clase} defaultChecked={clase === "otro"} className="sr-only" />
                    {nombre}
                  </label>
                ))}
              </div>
            </fieldset>
            <Campo etiqueta="Día" htmlFor="fecha">
              <Input id="fecha" name="fecha" type="date" required defaultValue={hoy} max={hoy} />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Kilómetros" htmlFor="km">
                <Input id="km" name="km" inputMode="numeric" maxLength={14} placeholder="23000" />
              </Campo>
              <Campo etiqueta="Costó (€)" htmlFor="coste">
                <Input id="coste" name="coste" inputMode="decimal" maxLength={12} placeholder="89,50" />
              </Campo>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" name="km_seguro" value="si" className="size-4 accent-(--primary)" />
              Los kilómetros están bien aunque sean menos que en otro apunte
            </label>
            <Campo etiqueta="Taller (opcional)" htmlFor="taller">
              <Input id="taller" name="taller" maxLength={120} placeholder="Dónde se hizo, o «en casa»" />
            </Campo>
            <Campo etiqueta="Nota (opcional)" htmlFor="nota">
              <Textarea id="nota" name="nota" maxLength={500} placeholder="Marca del aceite, medida de las ruedas…" />
            </Campo>
          </Card>
        </Formulario>
      </section>
    </>
  );
}
