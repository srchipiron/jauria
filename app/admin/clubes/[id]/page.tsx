import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Wrench } from "lucide-react";
import { EnlaceDeInvitacion } from "@/components/enlace-de-invitacion";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { revisarClubAdmin, anularInvitacionAdmin, entrarAArreglar, apuntarPagoAdmin, borrarPagoAdmin, reenviarInvitacionAdmin, borrarClubAdmin, cambiarMiembroAdmin, guardarClubAdmin, guardarPlanAdmin, invitarPresidenteAdmin } from "@/lib/acciones-admin";
import { enAnioGratis, euros, importeAnual, importeAPagar, METODOS_DE_PAGO, ORDEN_PLANES, PLANES, type EstadoPlan, type MetodoDePago, type Plan, planQueToca } from "@/lib/planes";
import { fechaConAnio, fechaCorta, hora } from "@/lib/formato";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { nombresDeRol, type Rol, type TipoClub } from "@/lib/tipos";
import type { ClubAdmin } from "../../page";
import { ES_UUID, ORDEN_ROL } from "@/lib/tipos";

export const metadata: Metadata = { title: "Club" };

const ESTADO_ADMIN: Record<EstadoPlan, string> = {
  anio_gratis: "Año gratis (hasta el 30/4/2027)",
  gratis: "Plan gratis",
  al_dia: "Al día",
  por_vencer: "Vence pronto",
  en_margen: "Vencido, en el mes de margen",
  cortado: "Cortado: lo de pago está quieto",
};

const dia = (fecha: string) => fechaConAnio(`${fecha}T12:00:00Z`);

type Miembro = {
  usuario_id: string;
  nombre: string;
  mote: string | null;
  email: string;
  rol: Rol;
  cargo: string | null;
  activo: boolean;
  alta_en: string;
  ultimo_acceso: string | null;
};

const ES_TOKEN = /^[0-9a-f]{64}$/;

// Ficha de un club en la administración: sus datos, invitación de presidente, su gente y borrarlo.
export default async function ClubEnAdministracion({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ invitacion?: string }>;
}) {
  const { id } = await params;
  if (!ES_UUID.test(id)) notFound();
  const supabase = await crearCliente();
  const [{ data: clubes }, { data: gente }, { data: suscripcion }, { data: pendientes }, { data: deEstado }, { data: dePagos }] = await Promise.all([
    supabase.rpc("admin_clubes"),
    supabase.rpc("admin_miembros", { p_club: id }),
    supabase.from("suscripciones").select("plan, fundador, importe_anual, pagado_hasta, pago_avisado_en, pago_avisado_metodo").eq("club_id", id).maybeSingle(),
    supabase.rpc("admin_invitaciones_presidente", { p_club: id }),
    supabase.rpc("estado_de_mi_plan", { p_club: id }).maybeSingle(),
    supabase.from("pagos").select("id, importe, metodo, pagado_el, cubre_hasta, descuento_padrino, nota, donativo").eq("club_id", id).order("pagado_el", { ascending: false }).limit(20),
  ]);
  const estado = deEstado as { estado: EstadoPlan; vence: string; corte: string; descuento: number | null; padrino: string | null } | null;
  const pagos = (dePagos ?? []) as { id: string; importe: number; metodo: MetodoDePago; pagado_el: string; cubre_hasta: string; descuento_padrino: number | null; nota: string | null; donativo: boolean }[];
  const aviso = suscripcion as { pago_avisado_en: string | null; pago_avisado_metodo: MetodoDePago | null } | null;
  const invitacionesDePresidente = (pendientes ?? []) as { id: string; nombre: string | null; email: string | null; creada_en: string; caduca_en: string }[];
  const plan = (suscripcion as { plan: Plan; fundador: boolean; importe_anual: number | null; pagado_hasta: string | null } | null) ?? {
    plan: "club" as Plan,
    fundador: true,
    importe_anual: null,
    pagado_hasta: null,
  };
  const club = ((clubes ?? []) as ClubAdmin[]).find((c) => c.id === id);
  if (!club) notFound();
  const miembros = (gente ?? []) as Miembro[];
  // Club o grupo de amigos: cambia cómo se llaman los roles (si no se puede leer, como un club).
  const { data: deTipo } = await supabase.from("clubes").select("tipo, revisado").eq("id", id).maybeSingle();
  const tipo = (deTipo as { tipo: TipoClub } | null)?.tipo ?? "club";
  // Creado desde «Crea tu club» y sin revisar: privado hasta que se dé por bueno (migración 142).
  const sinRevisar = (deTipo as { revisado?: boolean } | null)?.revisado === false;
  const planReal = planQueToca(plan.plan, miembros.filter((m) => m.activo).length, tipo, plan.pagado_hasta);
  const NOMBRE_ROL = nombresDeRol(tipo);

  const { invitacion } = await searchParams;
  const sitio = await direccionDelSitio();
  const enlace = invitacion && ES_TOKEN.test(invitacion) ? `${sitio}/c/${club.slug}/unirse/${invitacion}` : null;

  // De cada invitación de presidente sin usar: su enlace (para pasarlo por WhatsApp cuando se quiera, no solo al
  // crearla) y si se mandó por correo, cuándo y si salió. Solo lo ve la administración (arriba ya se ha comprobado con
  // `admin_clubes`). El 8/12/2026, con RODALMERIA, no había forma de saber si a su presidente le había llegado nada.
  const servicio = invitacionesDePresidente.length ? crearClienteDeServicio() : null;
  const extras = new Map<string, { enlace: string | null; correo: { creado_en: string; estado: string } | null }>();
  if (servicio) {
    const ids = invitacionesDePresidente.map((i) => i.id);
    const [{ data: tokens }, { data: correos }] = await Promise.all([
      servicio.from("invitaciones").select("id, token").in("id", ids),
      servicio.from("correos_enviados").select("ref, creado_en, estado").eq("tipo", "invitacion").or(ids.map((x) => `ref.like.${x}*`).join(",")).order("creado_en", { ascending: false }),
    ]);
    for (const i of invitacionesDePresidente) {
      const token = ((tokens ?? []) as { id: string; token: string }[]).find((t) => t.id === i.id)?.token;
      const correo = ((correos ?? []) as { ref: string; creado_en: string; estado: string }[]).find((c) => c.ref.startsWith(i.id)) ?? null;
      extras.set(i.id, { enlace: token ? `${sitio}/c/${club.slug}/unirse/${token}` : null, correo });
    }
  }

  return (
    <>
      <Link href="/admin" className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Clubes
      </Link>

      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-1 size-8 shrink-0 rounded-lg border" style={{ background: club.color }} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight font-extrabold tracking-tight">{club.nombre}</h1>
          <p className="text-sm text-muted-foreground">
            {[club.localidad, club.provincia].filter(Boolean).join(" · ") || "Sin localidad"} · creado el {fechaCorta(club.creado_en)} · {club.imagenes} de{" "}
            {club.limite_imagenes} imágenes
          </p>
        </div>
        {club.activo ? null : <Badge variant="aviso">Desactivado</Badge>}
      </header>
      {sinRevisar && club.activo ? (
        <Card className="flex flex-col gap-3 border-primary">
          <h2 className="text-lg font-bold">Sin revisar</h2>
          <p className="text-sm">
            Lo han creado desde «Crea tu club». Hasta que lo des por bueno es privado: no sale en la lista de clubes, ni en Google, ni en las rutas, y
            su gente no puede hacerlo público. Mira el nombre y su web.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Formulario accion={revisarClubAdmin.bind(null, club.id, true)} boton="Está bien: hacerlo público" />
            <Formulario
              accion={revisarClubAdmin.bind(null, club.id, false)}
              boton="Rechazar: borrar y bloquear"
              variante="peligro"
              confirmar="Se borra entero y quien lo creó ya no podrá pedir otro club ni grupo con ese correo. ¿Seguro?"
            />
          </div>
        </Card>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <form action={entrarAArreglar.bind(null, club.id, club.slug)} className="contents">
          <Button type="submit">
            <Wrench />
            Entrar a arreglarlo todo
          </Button>
        </form>
        <Button asChild variant="outline">
          <a href={`/c/${club.slug}`} target="_blank" rel="noreferrer">
            <ExternalLink />
            Ver su web
          </a>
        </Button>
      </div>
      <p className="-mt-5 text-sm text-muted-foreground">
        Dentro del club puedes hacer lo mismo que su presidente: editar, cancelar o borrar salidas y noticias, moderar los chats, cambiar roles y retocar su web.
        {club.activo
          ? " Todo lo que cambies se ve al momento."
          : " Está desactivado: lo ves tú, pero su gente no entra ni su web se ve hasta que lo actives en «Datos del club»."}
      </p>

      {enlace ? (
        <section>
          <TituloSeccion>Invitación de presidente</TituloSeccion>
          <p className="mb-3 text-sm text-muted-foreground">
            Pásasela a quien preside el club. Vale 14 días y para una sola persona; al entrar, ya es presidente. Si el club venía de una petición de «Crea tu
            club o grupo» con email, ya le ha llegado por correo.
          </p>
          <EnlaceDeInvitacion
            enlace={enlace}
            mensaje={`Hola. Ya tienes ${club.nombre} en Jauría. Abre este enlace para crear tu cuenta y entrar como ${tipo === "grupo" ? "quien lo lleva" : "presidente"}:`}
          />
        </section>
      ) : null}

      {/* En un ordenador ancho, dos columnas: el club (datos, plan, invitaciones y borrar) a la izquierda y su gente a la derecha. */}
      <div data-ancho className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <TituloSeccion>Datos del club</TituloSeccion>
            <Card>
              <Formulario accion={guardarClubAdmin.bind(null, club.id)} boton="Guardar" vaciar={false}>
                <Campo etiqueta="Nombre" htmlFor="nombre">
                  <Input id="nombre" name="nombre" required maxLength={120} defaultValue={club.nombre} />
                </Campo>
                <Campo etiqueta="Dirección" htmlFor="direccion" ayuda="Cambiarla rompe los enlaces que ya se hayan pasado.">
                  <Input id="direccion" name="direccion" required maxLength={40} defaultValue={club.slug} autoCapitalize="none" spellCheck={false} />
                </Campo>
                <Campo etiqueta="Tope de imágenes" htmlFor="limite">
                  <Input id="limite" name="limite" type="number" inputMode="numeric" min={0} max={5000} defaultValue={club.limite_imagenes} />
                </Campo>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="checkbox" name="activo" defaultChecked={club.activo} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                  <span>
                    <span className="block font-semibold">Club activo</span>
                    <span className="text-sm text-muted-foreground">Desactivado, su web desaparece y nadie entra en él, pero no se borra nada.</span>
                  </span>
                </label>
              </Formulario>
            </Card>
          </section>

          <section>
            <TituloSeccion>Plan y pagos</TituloSeccion>
            {(() => {
              const anual = importeAnual(planReal, plan.fundador, plan.importe_anual === null ? null : Number(plan.importe_anual));
              const toca = importeAPagar(anual, estado?.descuento === null || estado?.descuento === undefined ? null : Number(estado.descuento));
              const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
              return (
                <Card className="mb-4 flex flex-col gap-3">
                  <p className="text-lg">
                    <strong>{estado ? ESTADO_ADMIN[estado.estado] : "Sin plan"}</strong>
                    {estado && estado.estado !== "gratis" ? ` · vence el ${dia(estado.vence)}, se corta el ${dia(estado.corte)}` : ""}
                  </p>
                  {estado?.padrino ? <p className="text-sm text-muted-foreground">Lo trajo {estado.padrino} (club padrino).</p> : null}
                  {estado?.descuento ? (
                    <p className="text-sm">Tiene {euros(Number(estado.descuento))} de descuento por traer a otro club (como mucho la mitad): en su próximo pago, {toca === null ? "a medida" : euros(toca)}.</p>
                  ) : null}
                  {aviso?.pago_avisado_en ? (
                    <p className="border-l-4 border-amber-500 py-1.5 pl-3">
                      Dice que ya ha pagado{aviso.pago_avisado_metodo ? ` por ${METODOS_DE_PAGO[aviso.pago_avisado_metodo]}` : ""} ({fechaCorta(aviso.pago_avisado_en)} a las {hora(aviso.pago_avisado_en)}). Cuando lo veas en la cuenta, apúntalo aquí abajo.
                    </p>
                  ) : null}
                  <Formulario accion={apuntarPagoAdmin.bind(null, club.id)} boton="Apuntar el pago" vaciar={false}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Campo etiqueta="Importe (€)" htmlFor="pago-importe">
                        <Input id="pago-importe" name="importe" inputMode="decimal" maxLength={10} required defaultValue={toca ?? ""} />
                      </Campo>
                      <Campo etiqueta="Cómo" htmlFor="pago-metodo">
                        <select id="pago-metodo" name="metodo" defaultValue={aviso?.pago_avisado_metodo ?? "bizum"} className="h-11 rounded-lg border border-input bg-background px-3 text-base">
                          {Object.entries(METODOS_DE_PAGO).map(([v, n]) => (
                            <option key={v} value={v}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </Campo>
                      <Campo etiqueta="Día" htmlFor="pago-dia">
                        <Input id="pago-dia" name="pagado_el" type="date" required defaultValue={hoy} />
                      </Campo>
                    </div>
                    <Campo etiqueta="Nota (opcional)" htmlFor="pago-nota">
                      <Input id="pago-nota" name="nota" maxLength={300} />
                    </Campo>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                      <input type="checkbox" name="donativo" className="mt-1 size-5 shrink-0 accent-(--primary)" />
                      <span>
                        <span className="block font-semibold">Es un donativo</span>
                        <span className="text-sm text-muted-foreground">Se apunta y se agradece, pero no alarga el plan. Si llega al precio de su plan, mejor como pago.</span>
                      </span>
                    </label>
                    <p className="text-sm text-muted-foreground">
                      Alarga un año desde que vencía (o desde hoy si ya estaba cortado). El primer pago antes del 1 de mayo de 2027 cubre hasta el 31 de mayo de 2028.
                    </p>
                  </Formulario>
                  {pagos.length ? (
                    <ul className="flex flex-col divide-y divide-tono/10 border-t border-tono/10">
                      {pagos.map((g) => (
                        <li key={g.id} className="flex flex-wrap items-center gap-3 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">
                              {euros(Number(g.importe))} · {METODOS_DE_PAGO[g.metodo]} · {dia(g.pagado_el)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {g.donativo ? "Donativo" : `Cubre hasta el ${dia(g.cubre_hasta)}`}
                              {g.descuento_padrino ? ` · con ${euros(Number(g.descuento_padrino))} de descuento de padrino` : ""}
                              {g.nota ? ` · ${g.nota}` : ""}
                            </p>
                          </div>
                          <Formulario accion={borrarPagoAdmin.bind(null, g.id)} boton="Borrar" variante="outline" tamano="sm" confirmar="¿Borrar este pago? El «pagado hasta» vuelve al del pago anterior." />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Aún no ha pagado nada.</p>
                  )}
                </Card>
              );
            })()}
            <Card>
              <p className="mb-3 text-sm text-muted-foreground">
                {(() => {
                  const i = importeAnual(planReal, plan.fundador, plan.importe_anual === null ? null : Number(plan.importe_anual));
                  const hasta = plan.pagado_hasta ? ` · pagado hasta el ${fechaConAnio(`${plan.pagado_hasta}T12:00:00`)}` : "";
                  const cuanto = i === null ? "un precio a medida" : `${euros(i)} al año`;
                  if (enAnioGratis()) return `Gratis hasta el 30 de abril de 2027; desde el 1 de mayo pagará ${cuanto}${hasta}. `;
                  return `Ahora le toca pagar ${cuanto}${hasta || " · no ha pagado nunca"}. `;
                })()}
                Aquí se cambia el plan o el precio pactado. Los pagos, mejor con «Apuntar el pago»: así queda el historial.
              </p>
              <Formulario accion={guardarPlanAdmin.bind(null, club.id)} boton="Guardar el plan" vaciar={false}>
                <Campo etiqueta="Plan" htmlFor="plan">
                  <select id="plan" name="plan" defaultValue={plan.plan} className="h-11 rounded-lg border border-input bg-background px-3 text-base">
                    {ORDEN_PLANES.map((p) => (
                      <option key={p} value={p}>
                        {PLANES[p].nombre} {PLANES[p].anio !== null ? `(${euros(PLANES[p].anio!)} al año)` : "(a medida)"}
                      </option>
                    ))}
                  </select>
                </Campo>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-input p-3 has-checked:border-primary has-checked:bg-primary/10">
                  <input type="checkbox" name="fundador" defaultChecked={plan.fundador} className="mt-1 size-5 shrink-0 accent-(--primary)" />
                  <span>
                    <span className="block font-semibold">Fundador</span>
                    <span className="text-sm text-muted-foreground">Entró antes del 1 de mayo de 2027: paga la mitad mientras siga.</span>
                  </span>
                </label>
                <Campo etiqueta="Precio pactado al año (€)" htmlFor="importe" ayuda="Vacío = el de la tarifa (a mitad si es fundador).">
                  <Input id="importe" name="importe" inputMode="decimal" maxLength={10} defaultValue={plan.importe_anual ?? ""} />
                </Campo>
                <Campo etiqueta="Pagado hasta" htmlFor="pagado_hasta" ayuda="Último día que cubre lo que ha pagado. Vacío = nada pagado.">
                  <Input id="pagado_hasta" name="pagado_hasta" type="date" defaultValue={plan.pagado_hasta ?? ""} />
                </Campo>
              </Formulario>
            </Card>
          </section>

          {invitacionesDePresidente.length ? (
            <section>
              <TituloSeccion>Invitaciones de presidente sin usar ({invitacionesDePresidente.length})</TituloSeccion>
              <p className="mb-3 text-sm text-muted-foreground">Si una se mandó a quien no era o se ha perdido, anúlala: ese enlace deja de servir.</p>
              <ul className="flex flex-col gap-2">
                {invitacionesDePresidente.map((i) => (
                  <li key={i.id}>
                    <Card className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{i.nombre || "Sin nombre"}</p>
                        <p className="text-sm text-muted-foreground">
                          Creada el {fechaCorta(i.creada_en)} · caduca el {fechaCorta(i.caduca_en)}
                          {i.email ? ` · ${i.email}` : ""}
                        </p>
                        <p className="text-sm">
                          {(() => {
                            const c = extras.get(i.id)?.correo;
                            if (!c) return "No se ha mandado por correo: pásale el enlace.";
                            if (c.estado === "enviado") return `Mandada por correo el ${fechaCorta(c.creado_en)} a las ${hora(c.creado_en)}. Aún no la ha abierto.`;
                            return `El correo del ${fechaCorta(c.creado_en)} a las ${hora(c.creado_en)} no salió: pásale el enlace.`;
                          })()}
                        </p>
                      </div>
                      {extras.get(i.id)?.correo ? (
                        <Formulario accion={reenviarInvitacionAdmin.bind(null, club.id, i.id)} boton="Mandar otra vez" variante="outline" tamano="sm" />
                      ) : null}
                      <Formulario
                        accion={anularInvitacionAdmin.bind(null, club.id, i.id)}
                        boton="Anular"
                        variante="outline"
                        tamano="sm"
                        confirmar="¿Anular esta invitación? Su enlace dejará de servir."
                      />
                    </Card>
                    {/* La recién creada ya sale arriba, en «Invitación de presidente»: aquí no se repite. */}
                    {extras.get(i.id)?.enlace && extras.get(i.id)!.enlace !== enlace ? (
                      <div className="mt-2">
                        <EnlaceDeInvitacion
                          enlace={extras.get(i.id)!.enlace!}
                          mensaje={`Hola. Ya tienes ${club.nombre} en Jauría. Abre este enlace para crear tu cuenta y entrar como ${tipo === "grupo" ? "quien lo lleva" : "presidente"}:`}
                        />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section id="presidente" className="scroll-mt-24">
            <TituloSeccion>Nueva invitación de presidente</TituloSeccion>
            <Card>
              <Formulario accion={invitarPresidenteAdmin.bind(null, club.id)} boton="Crear invitación de presidente" variante="outline">
                <Campo etiqueta="Nombre" htmlFor="nombre-presidente" ayuda="Si se perdió el enlace o cambia la directiva.">
                  <Input id="nombre-presidente" name="nombre" maxLength={120} />
                </Campo>
              </Formulario>
            </Card>
          </section>

          <section>
            <TituloSeccion>Borrar el club</TituloSeccion>
            <Card className="border-destructive/40">
              <p className="mb-3 text-sm text-muted-foreground">
                Se borra todo: noticias, salidas, fotos, chat y la pertenencia de cada socio. Las cuentas de la gente no se borran.{" "}
                <strong>No se puede deshacer.</strong> Si solo quieres pararlo, desactívalo arriba.
              </p>
              <Formulario accion={borrarClubAdmin.bind(null, club.id)} boton="Borrar el club para siempre" variante="peligro">
                <Campo etiqueta={`Para confirmar, escribe su dirección: ${club.slug}`} htmlFor="confirmacion">
                  <Input id="confirmacion" name="confirmacion" required autoComplete="off" autoCapitalize="none" spellCheck={false} />
                </Campo>
              </Formulario>
            </Card>
          </section>
        </div>
        <div className="min-w-0">
          <section>
            <TituloSeccion>Gente del club ({miembros.filter((m) => m.activo).length})</TituloSeccion>
            {miembros.length ? (
              // Una fila por persona (antes, una tarjeta con su «Guardar» debajo): el rol, «En el club» y «Guardar» en la misma línea.
              <ul className="flex flex-col border-t border-tono/10">
                {miembros.map((m) => (
                  <li key={m.usuario_id} className={`border-b border-tono/10 py-3 ${m.activo ? "" : "opacity-60"}`}>
                    <p className="font-semibold">
                      {m.mote ? `${m.mote} (${m.nombre})` : m.nombre}
                      {m.cargo ? <span className="font-normal text-muted-foreground"> · {m.cargo}</span> : null}
                    </p>
                    <p className="mb-2 text-sm break-all text-muted-foreground">
                      {m.email} · último acceso: {m.ultimo_acceso ? fechaCorta(m.ultimo_acceso) : "nunca"}
                    </p>
                    <Formulario
                      accion={cambiarMiembroAdmin.bind(null, club.id, m.usuario_id)}
                      boton="Guardar"
                      variante="outline"
                      tamano="sm"
                      vaciar={false}
                      className="gap-2 sm:grid sm:grid-cols-[1fr_auto] sm:items-center sm:[&>button]:w-auto sm:[&>p]:col-span-2"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          name="rol"
                          defaultValue={m.rol}
                          aria-label={`Rol de ${m.nombre}`}
                          className="h-11 rounded-lg border border-input bg-background px-3 text-base"
                        >
                          {ORDEN_ROL.map((r) => (
                            <option key={r} value={r}>
                              {NOMBRE_ROL[r]}
                            </option>
                          ))}
                        </select>
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="activo" defaultChecked={m.activo} className="size-5 shrink-0 accent-(--primary)" />
                          En el club
                        </label>
                      </div>
                    </Formulario>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio>
                {invitacionesDePresidente.length
                  ? `Todavía no ha entrado nadie: falta que ${tipo === "grupo" ? "quien lo lleva" : "su presidente"} acepte la invitación (en «Invitaciones de presidente sin usar»). Cuando entre, te llega un correo.`
                  : "Todavía no ha entrado nadie."}
              </Vacio>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
