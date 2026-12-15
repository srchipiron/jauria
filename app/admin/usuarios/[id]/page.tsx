import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Mic } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Formulario } from "@/components/formulario";
import { BotonConHoja } from "@/components/hoja";
import { HistorialDePuntos } from "@/components/manada-piezas";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Campo, Input } from "@/components/ui/input";
import {
  ajustarPuntosAdmin,
  apuntarAdmin,
  borrarMensajeAdmin,
  borrarUsuarioAdmin,
  cambiarCorreoAdmin,
  cambiarDeSalidaAdmin,
  cambiarMiembroAdmin,
  confirmarCorreoAdmin,
  contrasenaTemporalAdmin,
  quitarDosPasosAdmin,
  guardarPersonaAdmin,
  meterEnClubAdmin,
  quitarAjusteAdmin,
  quitarDeSalidaAdmin,
  retirarPerfilAdmin,
  suspenderUsuarioAdmin,
} from "@/lib/acciones-admin";
import { fechaConAnio, fechaCorta, hora } from "@/lib/formato";
import type { Movimiento } from "@/lib/manada";
import { crearCliente } from "@/lib/supabase/server";
import { ES_UUID, nombresDeRol, ORDEN_ROL, type Rol, type TipoClub } from "@/lib/tipos";
import type { ClubAdmin } from "../../page";

export const metadata: Metadata = { title: "Ficha de la persona" };

type Ficha = {
  id: string;
  email: string;
  creado_en: string;
  ultimo_acceso: string | null;
  suspendida: boolean;
  es_admin: boolean;
  correo_confirmado: boolean;
  nombre: string | null;
  mote: string | null;
  localidad: string | null;
  moto: string | null;
  foto_ruta: string | null;
  telefono: string | null;
  emergencia_nombre: string | null;
  emergencia_telefono: string | null;
  clubes: {
    id: string;
    nombre: string;
    slug: string;
    tipo: TipoClub;
    rol: Rol;
    activo: boolean;
    alta_en: string;
  }[];
  salidas: {
    id: string;
    titulo: string;
    fecha: string;
    club: string;
    club_id: string;
    cancelada: boolean;
  }[];
  mensajes: {
    id: string;
    texto: string;
    audio: boolean;
    creado_en: string;
    club: string;
    canal: string;
    donde: string | null;
  }[];
};
type SalidaPara = {
  id: string;
  titulo: string;
  fecha: string;
  club: string;
  apuntada: boolean;
  llena: boolean;
};
type Ajuste = { id: string; puntos: number; motivo: string; creado_en: string };
type ClubConAjustes = {
  club_id: string;
  nombre: string;
  slug: string;
  suma: number;
  ajustes: Ajuste[];
};

const conSigno = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const cuando = (iso: string) => `${fechaCorta(iso)}, ${hora(iso)}`;
const selector = "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base";

/** Dónde lo escribió, dicho como lo diría quien te lo cuenta. */
function dondeLoEscribio(m: Ficha["mensajes"][number]) {
  if (m.canal === "noticia") return `Comentario en «${m.donde ?? "una noticia"}»`;
  if (m.canal === "salida") return `Chat de «${m.donde ?? "una salida"}»`;
  if (m.canal === "junta") return "Chat de la junta";
  return "Chat general";
}

/**
 * La ficha de una persona: todo lo que te pueden pedir arreglar de ella en una pantalla. Sus datos y teléfonos, su
 * email, la contraseña, en qué clubes está y con qué papel, a qué salidas va (apuntarla, quitarla o cambiarla de
 * salida), lo que ha escrito (para borrarlo), sus puntos y, al final, suspender o borrar la cuenta.
 */
export default async function FichaDePersona({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const [{ data }, { data: paraApuntar }, { data: todos }, { data: ajustes }] = await Promise.all([
    supabase.rpc("admin_ficha", { p_usuario: id }),
    supabase.rpc("admin_salidas_para", { p_usuario: id }),
    supabase.rpc("admin_clubes"),
    supabase.rpc("admin_ajustes_de", { p_usuario: id }),
  ]);
  const p = data as Ficha | null;
  if (!p) notFound();
  const salidasPara = (paraApuntar ?? []) as SalidaPara[];
  const puntos = (ajustes ?? []) as ClubConAjustes[];
  const historiales = await Promise.all(puntos.map((c) => supabase.rpc("admin_puntos_de", { p_club: c.club_id, p_usuario: id })));
  const historialDe = new Map(puntos.map((c, i) => [c.club_id, (historiales[i]?.data ?? []) as Movimiento[]]));

  const ahora = Date.now();
  const proximas = p.salidas.filter((s) => new Date(s.fecha).getTime() >= ahora).reverse();
  const pasadas = p.salidas.filter((s) => new Date(s.fecha).getTime() < ahora);
  const sinApuntar = salidasPara.filter((s) => !s.apuntada);
  const enClubes = new Set(p.clubes.filter((c) => c.activo).map((c) => c.id));
  const otrosClubes = ((todos ?? []) as ClubAdmin[]).filter((c) => !enClubes.has(c.id) && c.activo);
  const nombre = p.nombre ?? p.email;
  const ROL_GENERICO = nombresDeRol("club");

  return (
    <div data-ancho className="flex flex-col gap-6">
      <Link href="/admin/usuarios" className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Usuarios
      </Link>

      <header className="flex items-start gap-4">
        <Avatar nombre={nombre} foto={p.foto_ruta} className="size-16 text-2xl" />
        <div className="min-w-0">
          <h1 className="titular text-3xl leading-tight break-words">{p.mote ? `${p.mote} (${nombre})` : nombre}</h1>
          <p className="break-all text-muted-foreground">{p.email}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Cuenta desde el {fechaConAnio(p.creado_en)} · último acceso: {p.ultimo_acceso ? cuando(p.ultimo_acceso) : "nunca"}
          </p>
          {p.es_admin || p.suspendida || !p.correo_confirmado ? (
            <p className="mt-2 flex flex-wrap gap-2">
              {p.es_admin ? <Badge>Administración</Badge> : null}
              {p.suspendida ? <Badge variant="aviso">Suspendida: no puede entrar</Badge> : null}
              {!p.correo_confirmado ? <Badge variant="aviso">Email sin confirmar</Badge> : null}
            </p>
          ) : null}
        </div>
      </header>

      <div className="grid gap-x-10 gap-y-8 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-8">
          {/* ---------------------------------------------------------------- Clubes */}
          <section>
            <TituloSeccion>Clubes y grupos</TituloSeccion>
            {p.clubes.length ? (
              <ul className="flex flex-col border-t border-tono/10">
                {p.clubes.map((c) => {
                  const ROL = nombresDeRol(c.tipo);
                  return (
                    <li key={c.id} className={`border-b border-tono/10 py-3 ${c.activo ? "" : "opacity-70"}`}>
                      <p className="flex flex-wrap items-center gap-x-2 font-semibold">
                        <Link href={`/admin/clubes/${c.id}`} className="underline-offset-4 hover:underline">
                          {c.nombre}
                        </Link>
                        <span className="text-sm font-normal text-muted-foreground">{c.activo ? `desde el ${fechaConAnio(c.alta_en)}` : "de baja"}</span>
                      </p>
                      <Formulario
                        accion={cambiarMiembroAdmin.bind(null, c.id, p.id)}
                        boton="Guardar"
                        variante="outline"
                        tamano="sm"
                        vaciar={false}
                        className="mt-2 gap-2 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:[&>button]:w-auto sm:[&>p]:col-span-2"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <select
                            name="rol"
                            defaultValue={c.rol}
                            aria-label={`Papel en ${c.nombre}`}
                            className="h-11 rounded-lg border border-input bg-background px-3 text-base"
                          >
                            {ORDEN_ROL.map((r) => (
                              <option key={r} value={r}>
                                {ROL[r]}
                              </option>
                            ))}
                          </select>
                          <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" name="activo" defaultChecked={c.activo} className="size-5 shrink-0 accent-(--primary)" />
                            Está dentro
                          </label>
                        </div>
                      </Formulario>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Vacio>No está en ningún club ni grupo.</Vacio>
            )}
            {otrosClubes.length ? (
              <div className="mt-4">
                <h3 className="font-bold">Meterla en otro club o grupo</h3>
                <p className="mb-2 text-sm text-muted-foreground">Sin invitación: entra ya con el papel que elijas.</p>
                <Formulario
                  accion={meterEnClubAdmin.bind(null, p.id)}
                  boton="Meter"
                  variante="outline"
                  tamano="sm"
                  className="gap-2 sm:grid sm:grid-cols-[1fr_10rem_auto] sm:items-center sm:[&>button]:w-auto sm:[&>p]:col-span-3"
                >
                  <select name="club" required defaultValue="" aria-label="Club o grupo" className={selector}>
                    <option value="" disabled>
                      Elige club o grupo
                    </option>
                    {otrosClubes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                  <select name="rol" defaultValue="socio" aria-label="Su papel" className={selector}>
                    {ORDEN_ROL.map((r) => (
                      <option key={r} value={r}>
                        {ROL_GENERICO[r]}
                      </option>
                    ))}
                  </select>
                </Formulario>
              </div>
            ) : null}
          </section>

          {/* ---------------------------------------------------------------- Salidas */}
          <section>
            <TituloSeccion>Salidas</TituloSeccion>
            {proximas.length ? (
              <ul className="flex flex-col border-t border-tono/10">
                {proximas.map((s) => {
                  const otras = salidasPara.filter((o) => o.id !== s.id && !o.apuntada);
                  return (
                    <li key={s.id} className="border-b border-tono/10 py-3">
                      <p className="font-semibold">
                        {s.titulo}
                        {s.cancelada ? <span className="font-normal text-destructive"> · cancelada</span> : null}
                      </p>
                      <p className="mb-2 text-sm text-muted-foreground">
                        {s.club} · {cuando(s.fecha)}
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                        {otras.length ? (
                          <Formulario
                            accion={cambiarDeSalidaAdmin.bind(null, p.id, s.id)}
                            boton="Pasarla"
                            variante="outline"
                            tamano="sm"
                            className="flex-1 gap-2 sm:grid sm:grid-cols-[1fr_auto] sm:[&>button]:w-auto sm:[&>p]:col-span-2"
                          >
                            <select name="salida" required defaultValue="" aria-label={`Pasar de «${s.titulo}» a otra salida`} className={selector}>
                              <option value="" disabled>
                                Pasarla a otra salida…
                              </option>
                              {otras.map((o) => (
                                <option key={o.id} value={o.id} disabled={o.llena}>
                                  {fechaCorta(o.fecha)} · {o.titulo}
                                  {o.llena ? " (llena)" : ""}
                                </option>
                              ))}
                            </select>
                          </Formulario>
                        ) : null}
                        <Formulario
                          accion={quitarDeSalidaAdmin.bind(null, p.id, s.id)}
                          boton="Quitarla"
                          variante="outline"
                          tamano="sm"
                          confirmar={`¿Quitar a ${nombre} de «${s.titulo}»?`}
                          className="sm:[&>button]:w-auto"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Vacio>No está apuntada a ninguna salida que venga.</Vacio>
            )}
            {sinApuntar.length ? (
              <div className="mt-4">
                <h3 className="mb-2 font-bold">Apuntarla a una salida</h3>
                <Formulario
                  accion={apuntarAdmin.bind(null, p.id)}
                  boton="Apuntar"
                  variante="outline"
                  tamano="sm"
                  className="gap-2 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:[&>button]:w-auto sm:[&>p]:col-span-2"
                >
                  <select name="salida" required defaultValue="" aria-label="Salida a la que apuntarla" className={selector}>
                    <option value="" disabled>
                      Elige la salida
                    </option>
                    {sinApuntar.map((o) => (
                      <option key={o.id} value={o.id} disabled={o.llena}>
                        {fechaCorta(o.fecha)} · {o.titulo} ({o.club}){o.llena ? " · llena" : ""}
                      </option>
                    ))}
                  </select>
                </Formulario>
              </div>
            ) : null}
            {pasadas.length ? (
              <div className="mt-4">
                <h3 className="mb-1 font-bold">Las últimas a las que fue</h3>
                <ul className="text-sm text-muted-foreground">
                  {pasadas.map((s) => (
                    <li key={s.id} className="py-0.5">
                      {fechaCorta(s.fecha)} · {s.titulo} <span>({s.club})</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-sm text-muted-foreground">Para corregir quién fue a una salida pasada, «Pasar lista» en la propia salida.</p>
              </div>
            ) : null}
          </section>

          {/* ---------------------------------------------------------------- Lo que ha escrito */}
          <section>
            <TituloSeccion>Lo que ha escrito</TituloSeccion>
            {p.mensajes.length ? (
              <ul className="flex flex-col border-t border-tono/10">
                {p.mensajes.map((m) => (
                  <li key={m.id} className="flex items-start gap-3 border-b border-tono/10 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-muted-foreground">
                        {dondeLoEscribio(m)} · {m.club} · {cuando(m.creado_en)}
                      </p>
                      <p className="break-words whitespace-pre-line">
                        {m.audio ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Mic className="size-4" />
                            Mensaje de voz
                          </span>
                        ) : (
                          m.texto
                        )}
                      </p>
                    </div>
                    <Formulario
                      accion={borrarMensajeAdmin.bind(null, m.id)}
                      boton="Borrar"
                      variante="ghost"
                      tamano="sm"
                      confirmar="¿Borrar este mensaje? Desaparece para todos y no se puede deshacer."
                      className="shrink-0"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>No ha escrito nada en chats ni comentarios.</Vacio>
            )}
            <p className="mt-2 text-sm text-muted-foreground">Sus 30 últimos mensajes y comentarios, de todos sus clubes.</p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          {/* ---------------------------------------------------------------- Datos */}
          <section>
            <TituloSeccion>Sus datos</TituloSeccion>
            <Formulario accion={guardarPersonaAdmin.bind(null, p.id)} boton="Guardar sus datos" vaciar={false}>
              <Campo etiqueta="Nombre" htmlFor="f-nombre">
                <Input id="f-nombre" name="nombre" defaultValue={p.nombre ?? ""} maxLength={120} required />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Mote" htmlFor="f-mote">
                  <Input id="f-mote" name="mote" defaultValue={p.mote ?? ""} maxLength={40} />
                </Campo>
                <Campo etiqueta="Localidad" htmlFor="f-localidad">
                  <Input id="f-localidad" name="localidad" defaultValue={p.localidad ?? ""} maxLength={80} />
                </Campo>
              </div>
              <Campo etiqueta="Su teléfono" htmlFor="f-telefono">
                <Input id="f-telefono" name="telefono" type="tel" defaultValue={p.telefono ?? ""} maxLength={30} />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Contacto de emergencia" htmlFor="f-em-nombre">
                  <Input id="f-em-nombre" name="emergencia_nombre" defaultValue={p.emergencia_nombre ?? ""} maxLength={120} />
                </Campo>
                <Campo etiqueta="Teléfono de emergencia" htmlFor="f-em-telefono">
                  <Input id="f-em-telefono" name="emergencia_telefono" type="tel" defaultValue={p.emergencia_telefono ?? ""} maxLength={30} />
                </Campo>
              </div>
            </Formulario>
            {p.moto ? <p className="mt-2 text-sm text-muted-foreground">Su moto: {p.moto}. Las motos las cambia cada uno en su perfil.</p> : null}
          </section>

          {/* ---------------------------------------------------------------- Entrar */}
          <section>
            <TituloSeccion>Para entrar</TituloSeccion>
            <div className="flex flex-col gap-5">
              <Formulario accion={cambiarCorreoAdmin.bind(null, p.id)} boton="Cambiar el email" variante="outline">
                <Campo
                  etiqueta="Email con el que entra"
                  htmlFor="f-email"
                  ayuda="Si se equivocó al escribirlo o ha cambiado de correo. Su contraseña no cambia."
                >
                  <Input id="f-email" name="email" type="email" defaultValue={p.email} autoCapitalize="none" autoComplete="off" required />
                </Campo>
              </Formulario>
              {!p.correo_confirmado ? (
                <div>
                  <p className="mb-2 text-sm">No ha confirmado su email. Si no le llega el correo de comprobar, dalo por bueno:</p>
                  <Formulario accion={confirmarCorreoAdmin.bind(null, p.id)} boton="Dar su email por confirmado" variante="outline" />
                </div>
              ) : null}
              <Formulario accion={contrasenaTemporalAdmin.bind(null, p.id)} boton="Ponerle una contraseña temporal" variante="outline">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                  Sí, ha olvidado su contraseña y me lo ha pedido
                </label>
              </Formulario>
              <Formulario accion={quitarDosPasosAdmin.bind(null, p.id)} boton="Quitarle el código del móvil" variante="outline">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                  Sí, ha perdido el móvil y me lo ha pedido desde el correo de su cuenta
                </label>
              </Formulario>
            </div>
          </section>

          {/* ---------------------------------------------------------------- Puntos */}
          {puntos.length ? (
            <section>
              <TituloSeccion>Puntos del ranking</TituloSeccion>
              <p className="mb-3 text-sm text-muted-foreground">
                Para corregir lo que la app no ve: fue y el móvil no marcó, un premio del club, una trampa. Hasta 1.000 de una vez; para quitar, con un menos
                delante (-50). El motivo lo verá en su historial.
              </p>
              {puntos.map((c) => {
                const historial = historialDe.get(c.club_id) ?? [];
                return (
                  <div key={c.club_id} className="flex flex-col gap-2 border-t border-tono/10 py-3">
                    <p className="font-semibold">
                      {c.nombre}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {historial.reduce((s, m) => s + m.puntos, 0).toLocaleString("es-ES")} puntos
                        {c.suma ? `, ajustes ${conSigno(c.suma)}` : ""}
                      </span>
                    </p>
                    {c.ajustes.length ? (
                      <ul className="flex flex-col gap-1">
                        {c.ajustes.map((a) => (
                          <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                            <span className={a.puntos > 0 ? "font-bold text-exito" : "font-bold text-destructive"}>{conSigno(a.puntos)}</span>
                            <span className="min-w-0 flex-1">
                              {a.motivo} <span className="text-muted-foreground">· {fechaCorta(a.creado_en)}</span>
                            </span>
                            <Formulario accion={quitarAjusteAdmin.bind(null, a.id)} boton="Deshacer" variante="ghost" tamano="sm" />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <Formulario accion={ajustarPuntosAdmin.bind(null, p.id, c.club_id)} boton="Ajustar puntos" variante="outline" tamano="sm">
                      <div className="grid grid-cols-[6rem_1fr] gap-2">
                        <Input name="puntos" inputMode="numeric" placeholder="+100" aria-label={`Puntos en ${c.nombre}`} maxLength={6} required />
                        <Input name="motivo" placeholder="Motivo (lo verá)" aria-label={`Motivo del ajuste en ${c.nombre}`} maxLength={120} required />
                      </div>
                    </Formulario>
                    {historial.length ? (
                      <BotonConHoja texto="Ver su historial de puntos" titulo={`Su historial en ${c.nombre}`} className="w-full">
                        <HistorialDePuntos movimientos={historial} deOtro />
                      </BotonConHoja>
                    ) : null}
                  </div>
                );
              })}
            </section>
          ) : null}

          {/* ---------------------------------------------------------------- La cuenta */}
          {p.es_admin ? null : (
            <section>
              <TituloSeccion>Moderar la cuenta</TituloSeccion>
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <Formulario
                    accion={retirarPerfilAdmin.bind(null, p.id, "foto")}
                    boton="Retirar su foto"
                    variante="outline"
                    tamano="sm"
                    confirmar="¿Retirar su foto? Se borra y no se puede deshacer."
                  />
                  <Formulario
                    accion={retirarPerfilAdmin.bind(null, p.id, "moto")}
                    boton="Retirar la foto de su moto"
                    variante="outline"
                    tamano="sm"
                    confirmar="¿Retirar la foto de su moto? Se borra y no se puede deshacer."
                  />
                  <Formulario
                    accion={retirarPerfilAdmin.bind(null, p.id, "textos")}
                    boton="Retirar mote y textos"
                    variante="outline"
                    tamano="sm"
                    confirmar="¿Retirar su mote y sus textos? Se borran y no se puede deshacer."
                  />
                </div>
                {p.suspendida ? (
                  <Formulario accion={suspenderUsuarioAdmin.bind(null, p.id, false)} boton="Levantar la suspensión" variante="outline" />
                ) : (
                  <Formulario accion={suspenderUsuarioAdmin.bind(null, p.id, true)} boton="Suspender (no podrá entrar)" variante="outline">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                      Sí, que no pueda entrar hasta que lo levante
                    </label>
                  </Formulario>
                )}
                <BotonConHoja texto="Borrar la cuenta para siempre" titulo="Borrar la cuenta" className="w-full text-destructive">
                  <Formulario accion={borrarUsuarioAdmin.bind(null, p.id, p.email)} boton="Borrar para siempre" variante="peligro">
                    <label className="flex flex-col gap-1 text-sm">
                      Para confirmar, escribe su email ({p.email}). Se borran su cuenta y sus fotos; no se puede deshacer.
                      <Input name="confirmar" autoComplete="off" autoCapitalize="none" />
                    </label>
                  </Formulario>
                </BotonConHoja>
              </div>
            </section>
          )}
          <p className="text-sm text-muted-foreground">
            Todo lo que cambias aquí queda apuntado en «Lo último que se ha hecho», en la portada.{" "}
            {p.clubes[0] ? (
              <Link
                href={`/c/${p.clubes[0].slug}/inicio`}
                className="inline-flex items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline"
              >
                Ir a su club
                <ExternalLink className="size-3.5" />
              </Link>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  );
}
