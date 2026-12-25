import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CalendarClock, CalendarDays, CalendarPlus, CalendarX, ChevronRight, DoorOpen, Inbox, ScrollText, Lock, MapPinCheck, MapPinOff, MessageCircle, MessagesSquare, Newspaper, UserCheck, Trophy, UserPlus, Users } from "lucide-react";
import { SinLaApp } from "@/components/sin-la-app";
import { PermisoDePantalla } from "@/components/avisos";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { guardarAvisos, marcarTodoVisto } from "@/lib/acciones";
import { guardarMisCorreos } from "@/lib/acciones-correo";
import { crearCliente } from "@/lib/supabase/server";
import { enlaceDeAviso, textoDeAviso, tituloDeAviso, type Aviso, type PreferenciasAvisos } from "@/lib/avisos";
import { fechaCorta } from "@/lib/formato";
import { exigirSocio, misAvisos } from "@/lib/sesion";
import { esClub } from "@/lib/tipos";

export const metadata: Metadata = { title: "Avisos" };

const ICONO: Record<Aviso["tipo"], typeof MessagesSquare> = {
  general: MessagesSquare,
  junta: Lock,
  salida: CalendarDays,
  noticia: Newspaper,
  comentarios: MessageCircle,
  salida_nueva: CalendarPlus,
  cancelada: CalendarX,
  cambiada: CalendarClock,
  visita_cancelada: CalendarX,
  visita_cambiada: CalendarClock,
  va_sin_cuenta: UserPlus,
  sin_abrir: CalendarX,
  hueco: CalendarCheck,
  solicitud: UserPlus,
  altas: Users,
  socio: UserCheck,
  sin_punto: MapPinOff,
  sede: DoorOpen,
  falta: ScrollText,
  normas: ScrollText,
  version: ScrollText,
  buzon: Inbox,
  buzon_respuesta: Inbox,
  anio: Trophy,
  abrir: MapPinCheck,
  llegar: MapPinCheck,
};

// Lo que hay sin ver en el club, cada cosa con su enlace, y qué avisos quiere uno.
export default async function PantallaDeAvisos({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  const supabase = await crearCliente();
  const [{ avisos, preferencias, error }, { data: misCorreos, error: sinCorreos }] = await Promise.all([
    misAvisos(club.id),
    supabase.from("preferencias_correo").select("salidas, recordatorios, club, todo").maybeSingle(),
  ]);
  // Pintado todo encendido por un fallo, al guardar se pisaría lo que la persona había elegido.
  if (error || sinCorreos) throw error ?? sinCorreos;
  // Sin fila, todo encendido.
  const correo = (misCorreos as { salidas: boolean; recordatorios: boolean; club: boolean; todo: boolean } | null) ?? { salidas: true, recordatorios: true, club: true, todo: true };
  const grupo = club.tipo === "grupo";

  const opciones: { campo: keyof PreferenciasAvisos; titulo: string; detalle: string }[] = [
    ...(puede("privado.ver")
      ? [
          grupo
            ? { campo: "chat_general" as const, titulo: "Chat del grupo", detalle: "Mensajes nuevos en el chat de todo el grupo." }
            : { campo: "chat_general" as const, titulo: "Chat del club", detalle: "Mensajes nuevos en el chat de todos los socios." },
          { campo: "chat_salidas" as const, titulo: "Dudas de las salidas", detalle: "En las salidas a las que vas, las que organizas o en las que has escrito." },
        ]
      : []),
    ...(puede("socios.gestionar")
      ? [
          grupo
            ? { campo: "chat_junta" as const, titulo: "Chat de quienes lo llevan", detalle: "Mensajes nuevos en el chat de quienes llevan el grupo." }
            : { campo: "chat_junta" as const, titulo: "Chat de la junta", detalle: "Mensajes nuevos en el chat de la junta." },
        ]
      : []),
    { campo: "noticias", titulo: "Noticias nuevas", detalle: "Cada noticia que se publica, hasta que la abres." },
    ...(puede("privado.ver")
      ? [{ campo: "comentarios" as const, titulo: "Comentarios en las noticias", detalle: "En las noticias que has abierto, escrito o comentado." }]
      : []),
    ...(puede("privado.ver") && esClub(club.tipo) && club.sede_activa
      ? [{ campo: "sede" as const, titulo: "Sede abierta", detalle: "Cuando alguien abre la sede. Solo aquí y en el móvil, nunca por correo." }]
      : []),
  ];

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Avisos</h1>
        <p className="mt-1 text-muted-foreground">Lo que hay nuevo desde la última vez que lo miraste.</p>
      </div>

      {/* En el ordenador, lo nuevo a la izquierda y qué avisar a la derecha. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col">
          <TituloSeccion>Lo nuevo</TituloSeccion>
          {avisos.length ? (
            <section className="flex flex-col gap-3">
              <ul className="border-y border-tono/10">
                {avisos.map((a) => {
                  const Icono = ICONO[a.tipo];
                  return (
                    <li key={`${a.tipo}-${a.ref}`} className="not-first:border-t not-first:border-tono/10">
                      <Link href={enlaceDeAviso(slug, a)} className="aparece flex min-h-16 items-center gap-3 py-3 transition-colors hover:text-primary">
                        <Icono aria-hidden="true" className="size-5 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 block font-bold leading-snug">{tituloDeAviso(a, club.tipo)}</span>
                          <span className="block text-sm text-muted-foreground">
                            {textoDeAviso(a)} · <span className="whitespace-nowrap">{fechaCorta(a.ultimo)}</span>
                          </span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Formulario accion={marcarTodoVisto.bind(null, slug)} boton="Darlo todo por visto" variante="outline" />
            </section>
          ) : (
            <Vacio>Estás al día: no hay nada nuevo.</Vacio>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <TituloSeccion>Qué quieres que te avise</TituloSeccion>
            {/* Lo primero: que suene. Estaba debajo de ocho casillas y de «Guardar» (24/12/2026). */}
            <div className="mb-5 flex flex-col gap-3">
              <PermisoDePantalla />
              <SinLaApp para="avisos" slug={slug} />
            </div>
            <p className="mb-3 text-sm text-muted-foreground">Vale para todos tus {grupo ? "grupos" : "clubes"}. Lo que apagues no sale en la campana ni en los números del menú.</p>
            <Formulario accion={guardarAvisos.bind(null, slug)} boton="Guardar avisos de la app" guardarALaVista vaciar={false}>
              <div className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                {opciones.map(({ campo, titulo, detalle }) => (
                  <Casilla key={campo} campo={campo} titulo={titulo} detalle={detalle} marcada={preferencias[campo]} />
                ))}
              </div>
              <h3 className="mt-3 text-sm font-bold tracking-wider text-muted-foreground uppercase">Cómo avisarte</h3>
              <div className="-mt-2 divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                <Casilla campo="en_el_icono" titulo="Número en el icono de la app" detalle="Con la app instalada, el icono enseña cuántas cosas tienes sin ver." marcada={preferencias.en_el_icono} />
                <Casilla
                  // Al encenderlos con el botón de abajo, la casilla se vuelve a pintar marcada.
                  key={`en_pantalla-${preferencias.en_pantalla}`}
                  campo="en_pantalla"
                  titulo="Aviso en la pantalla del móvil"
                  detalle="Salta un aviso en el móvil cuando llega algo, también con la app cerrada. En el iPhone, con la app instalada."
                  marcada={preferencias.en_pantalla}
                />
              </div>
              {/* Las casillas apagadas no se envían: estas dicen qué se ha enseñado para no apagar lo que no está a la vista. */}
              {(["chat_general", "chat_junta", "chat_salidas", "noticias", "comentarios", "sede"] as const)
                .filter((c) => !opciones.some((o) => o.campo === c) && preferencias[c])
                .map((c) => (
                  <input key={c} type="hidden" name={c} value="on" />
                ))}
            </Formulario>
          </section>

          <section id="correo">
            <TituloSeccion>Por correo</TituloSeccion>
            <p className="mb-3 text-sm text-muted-foreground">
              Lo importante también te llega al email, aunque no abras la app. Vale para todos tus {grupo ? "grupos" : "clubes"}. Los correos de tu cuenta
              (recuperar la contraseña) llegan siempre.
            </p>
            <Formulario accion={guardarMisCorreos} boton="Guardar avisos por correo" guardarALaVista vaciar={false}>
              <div className="divide-y divide-tono/10 rounded-xl border border-tono/10 bg-card">
                <Casilla campo="todo" titulo="Quiero correos de Jauría" detalle="Si lo apagas, no te llega ninguno de estos." marcada={correo.todo} />
                <Casilla campo="salidas" titulo="Salidas nuevas y canceladas" detalle="Cuando se crea una salida oficial y si se cancela una a la que vas." marcada={correo.salidas} />
                <Casilla campo="recordatorios" titulo="Recordatorios" detalle="La tarde antes de cada salida a la que vas, y lo que vence en «Mi taller» (ITV, seguro…)." marcada={correo.recordatorios} />
                <Casilla campo="club" titulo={`Cosas del ${grupo ? "grupo" : "club"}`} detalle="La bienvenida, las respuestas a tus avisos y, como mucho una vez al mes, las novedades si llevas días sin entrar." marcada={correo.club} />
              </div>
            </Formulario>
          </section>
        </div>
      </div>
    </>
  );
}

function Casilla({ campo, titulo, detalle, marcada }: { campo: string; titulo: string; detalle: string; marcada: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 px-4 py-3.5">
      <input type="checkbox" name={campo} defaultChecked={marcada} className="mt-1 size-5 shrink-0 accent-(--primary)" />
      <span>
        <span className="block font-semibold">{titulo}</span>
        <span className="text-sm text-muted-foreground">{detalle}</span>
      </span>
    </label>
  );
}
