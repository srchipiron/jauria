import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, Clock, Download, ExternalLink, Globe, Lock, MapPin, Pencil, Route, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconoMoto } from "@/components/icono-moto";
import { Mapa } from "@/components/mapa";
import { enlacesParaLlegar, leerRuta, type Punto } from "@/lib/gpx";
import { Button } from "@/components/ui/button";
import { Formulario } from "@/components/formulario";
import { RecuadroFecha, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { apuntarse, desapuntarse } from "@/lib/acciones";
import { fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { listaDeTipos, NOMBRE_TIPO_MOTO, nombreVisible, type Salida, type TipoMoto } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salida" };

type Asistente = { usuario_id: string; perfiles: { nombre: string; mote: string | null; moto: string | null; moto_tipo: TipoMoto | null; foto_ruta: string | null } | null };

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** «calimoto.com», para decir a dónde lleva el enlace de la ruta. */
function sitioDe(enlace: string) {
  try {
    return new URL(enlace).hostname.replace(/^www\./, "");
  } catch {
    return "otra app";
  }
}

export default async function DetalleDeSalida({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede, tipoDeMoto } = await exigirSocio(slug);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const [{ data: fila }, { data: lista }] = await Promise.all([
    supabase.from("salidas").select("*").eq("id", id).eq("club_id", club.id).maybeSingle(),
    supabase.from("asistencias").select("usuario_id, perfiles(nombre, mote, moto, moto_tipo, foto_ruta)").eq("salida_id", id).order("apuntado_en"),
  ]);
  if (!fila) notFound();
  const salida = fila as Salida & { ruta: unknown };
  const punto: Punto | null = salida.encuentro_lat !== null && salida.encuentro_lon !== null ? [salida.encuentro_lat, salida.encuentro_lon] : null;
  const ruta = leerRuta(salida.ruta);
  const llegar = punto ? enlacesParaLlegar(punto) : null;
  const asistentes = (lista ?? []) as unknown as Asistente[];

  const voy = asistentes.some((a) => a.usuario_id === usuario.id);
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const pasada = new Date(salida.fecha) < new Date();
  const cancelada = salida.estado === "cancelada";
  const puedeApuntarse = puede("salidas.apuntarse");
  const soloCiertasMotos = salida.tipos_moto.length > 0;
  const miMotoVale = !soloCiertasMotos || (tipoDeMoto !== null && salida.tipos_moto.includes(tipoDeMoto));

  return (
    <>
      <Link href={`/c/${slug}/salidas`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Todas las salidas
      </Link>

      <header className="flex gap-4">
        <RecuadroFecha iso={salida.fecha} className="h-20 self-start" />
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap gap-1.5">
            {salida.abierta ? <Badge variant="neutro"><Globe className="size-3" />Abierta</Badge> : <Badge variant="neutro"><Lock className="size-3" />Solo socios</Badge>}
            {cancelada ? <Badge variant="aviso">Cancelada</Badge> : null}
          </div>
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{salida.titulo}</h1>
        </div>
      </header>

      <Card className="flex flex-col gap-3">
        <p className="flex items-start gap-3">
          <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="block font-semibold">{fechaLarga(salida.fecha)}</span>
            <span className="text-muted-foreground">A las {hora(salida.fecha)} h</span>
          </span>
        </p>
        <p className="flex items-start gap-3">
          <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="block font-semibold">Punto de encuentro</span>
            <span className="text-muted-foreground">{salida.punto_encuentro}</span>
          </span>
        </p>
        <p className="flex items-start gap-3">
          <Users className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>
            <span className="block font-semibold">{salida.plazas === null ? "Sin límite de plazas" : salida.plazas === 1 ? "1 plaza" : `${salida.plazas} plazas`}</span>
            <span className="text-muted-foreground">{textoPlazas(salida.apuntados, salida.plazas)}</span>
          </span>
        </p>
        {soloCiertasMotos ? (
          <p className="flex items-start gap-3">
            <IconoMoto tipo={salida.tipos_moto[0]} className="mt-0.5 size-5 text-primary" />
            <span>
              <span className="block font-semibold">Solo motos {listaDeTipos(salida.tipos_moto)}</span>
              <span className="text-muted-foreground">Las demás no pueden apuntarse a esta salida.</span>
            </span>
          </p>
        ) : null}
      </Card>

      {salida.descripcion ? <p className="leading-relaxed whitespace-pre-line text-foreground/90">{salida.descripcion}</p> : null}

      {punto || ruta || salida.ruta_enlace ? (
        <section>
          <TituloSeccion>{ruta ? "Punto de encuentro y ruta" : "Punto de encuentro"}</TituloSeccion>
          <div className="flex flex-col gap-3">
            {punto || ruta ? <Mapa punto={punto} ruta={ruta} /> : null}

            {llegar ? (
              <div>
                <p className="mb-1.5 text-sm font-medium">Cómo llegar al punto de encuentro</p>
                <div className="grid grid-cols-3 gap-2">
                  <Button asChild variant="outline" size="sm" className="h-11">
                    <a href={llegar.google} target="_blank" rel="noreferrer">Google Maps</a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-11">
                    <a href={llegar.waze} target="_blank" rel="noreferrer">Waze</a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-11">
                    <a href={llegar.apple} target="_blank" rel="noreferrer">Apple Maps</a>
                  </Button>
                </div>
              </div>
            ) : null}

            {ruta ? (
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <Route className="size-5 shrink-0 text-primary" />
                <p className="min-w-0 flex-1">
                  <span className="block font-semibold">Ruta de {Number(salida.ruta_km ?? 0).toLocaleString("es-ES")} km</span>
                  <span className="text-sm text-muted-foreground">Descárgala para tu GPS o tu app de rutas.</span>
                </p>
                <Button asChild size="sm" className="h-11">
                  <a href={`/c/${slug}/salidas/${salida.id}/ruta.gpx`} download>
                    <Download />
                    GPX
                  </a>
                </Button>
              </div>
            ) : null}

            {salida.ruta_enlace ? (
              <Button asChild variant="outline">
                <a href={salida.ruta_enlace} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Abrir la ruta en {sitioDe(salida.ruta_enlace)}
                </a>
              </Button>
            ) : null}
          </div>
        </section>
      ) : null}

      {puede("salidas.organizar") ? (
        <Button asChild variant="outline">
          <Link href={`/c/${slug}/salidas/${salida.id}/editar`}>
            <Pencil />
            Editar o cancelar la salida
          </Link>
        </Button>
      ) : null}

      <section aria-label="Tu asistencia">
        {voy ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 rounded-lg bg-exito/10 p-4 text-lg font-semibold text-exito">
              <CircleCheck className="size-6 shrink-0" />
              Vas a esta salida
            </p>
            {pasada ? null : (
              <Formulario accion={desapuntarse.bind(null, slug, salida.id)} boton="Ya no voy" variante="outline" />
            )}
          </div>
        ) : pasada ? (
          <Vacio>Esta salida ya ha pasado.</Vacio>
        ) : cancelada ? (
          <Vacio>La salida está cancelada.</Vacio>
        ) : !puedeApuntarse ? (
          <Vacio>Con tu tipo de socio no puedes apuntarte desde la app. Habla con la junta.</Vacio>
        ) : !miMotoVale ? (
          <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            <p>
              Esta salida es solo para motos {listaDeTipos(salida.tipos_moto)}.{" "}
              {tipoDeMoto ? `La tuya figura como ${NOMBRE_TIPO_MOTO[tipoDeMoto]}.` : "Todavía no has dicho de qué tipo es la tuya."}
            </p>
            <Link href={`/c/${slug}/perfil`} className="mt-2 inline-block font-semibold text-primary">
              {tipoDeMoto ? "Cambiar el tipo de mi moto" : "Poner el tipo de mi moto"}
            </Link>
          </div>
        ) : completa ? (
          <Vacio>Está completa. Si alguien se borra, podrás apuntarte.</Vacio>
        ) : (
          <Formulario accion={apuntarse.bind(null, slug, salida.id)} boton="Me apunto" tamano="lg" />
        )}
      </section>

      <section>
        <TituloSeccion>Quién va ({salida.apuntados})</TituloSeccion>
        {!puede("privado.ver") ? (
          <Vacio>La lista de quién va solo la ven los socios.</Vacio>
        ) : asistentes.length ? (
          <ul className="divide-y rounded-xl border bg-card">
            {asistentes.map((a) => (
              <li key={a.usuario_id}>
               <Link href={`/c/${slug}/socios/${a.usuario_id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
                <Avatar nombre={nombreVisible(a.perfiles)} foto={a.perfiles?.foto_ruta} className="size-10 text-base" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {nombreVisible(a.perfiles)}
                    {a.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                  </p>
                  {a.perfiles?.moto || a.perfiles?.moto_tipo ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <IconoMoto tipo={a.perfiles.moto_tipo} className="size-5" />
                      {a.perfiles.moto ?? NOMBRE_TIPO_MOTO[a.perfiles.moto_tipo!]}
                    </p>
                  ) : null}
                </div>
               </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Vacio>Todavía no se ha apuntado nadie. ¡Sé el primero!</Vacio>
        )}
      </section>
    </>
  );
}
