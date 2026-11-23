import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bike, CircleCheck, Clock, Globe, Lock, MapPin, Users } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { RecuadroFecha, TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { apuntarse, desapuntarse } from "@/lib/acciones";
import { fechaLarga, hora, textoPlazas } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import type { Salida } from "@/lib/tipos";

export const metadata: Metadata = { title: "Salida" };

type Asistente = { usuario_id: string; perfiles: { nombre: string; moto: string | null } | null };

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function DetalleDeSalida({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const [{ data: fila }, { data: lista }] = await Promise.all([
    supabase.from("salidas").select("*").eq("id", id).eq("club_id", club.id).maybeSingle(),
    supabase.from("asistencias").select("usuario_id, perfiles(nombre, moto)").eq("salida_id", id).order("apuntado_en"),
  ]);
  if (!fila) notFound();
  const salida = fila as Salida;
  const asistentes = (lista ?? []) as unknown as Asistente[];

  const voy = asistentes.some((a) => a.usuario_id === usuario.id);
  const completa = salida.plazas !== null && salida.apuntados >= salida.plazas;
  const pasada = new Date(salida.fecha) < new Date();
  const cancelada = salida.estado === "cancelada";
  const puedeApuntarse = puede("salidas.apuntarse");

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
      </Card>

      {salida.descripcion ? <p className="leading-relaxed whitespace-pre-line text-foreground/90">{salida.descripcion}</p> : null}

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
              <li key={a.usuario_id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-bold text-muted-foreground">
                  {(a.perfiles?.nombre ?? "?").charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {a.perfiles?.nombre ?? "Socio"}
                    {a.usuario_id === usuario.id ? <span className="font-normal text-muted-foreground"> (tú)</span> : null}
                  </p>
                  {a.perfiles?.moto ? (
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Bike className="size-4" />
                      {a.perfiles.moto}
                    </p>
                  ) : null}
                </div>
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
