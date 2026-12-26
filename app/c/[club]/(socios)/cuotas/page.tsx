import type { Metadata } from "next";
import { CircleCheck, CircleDashed, FileSpreadsheet, MessageCircle, Wallet } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Formulario } from "@/components/formulario";
import { TituloSeccion, Vacio } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input } from "@/components/ui/input";
import { borrarCuota, crearCuota, marcarPago } from "@/lib/acciones";
import { enlaceWhatsApp, fechaConAnio, isoAFechaLocal, recordatorioDeCuotaParaElGrupo } from "@/lib/formato";
import { exigirSocio } from "@/lib/sesion";
import { clubConPlan } from "@/lib/cobro";
import { CandadoDePlan } from "@/components/sin-plan";
import { crearCliente } from "@/lib/supabase/server";
import { todas } from "@/lib/supabase/todas";
import { redirect } from "next/navigation";
import { usaCuotas, nombreVisible } from "@/lib/tipos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Cuotas" };

type Cuota = { id: string; nombre: string; importe: number; vence: string | null };
type Pago = { cuota_id: string; usuario_id: string; pagada_en: string };
type Miembro = { usuario_id: string; alta_en: string; vuelta_en: string | null; perfiles: { nombre: string; mote: string | null; foto_ruta: string | null } | null };

/** Una cuota es para quien estaba en el club cuando vencía: no para quien entró (o volvió) después. Igual en el inicio y en el carné. */
const leToca = (c: Cuota, m: { alta_en: string; vuelta_en: string | null } | null) => !c.vence || !m || c.vence >= isoAFechaLocal(m.vuelta_en ?? m.alta_en).slice(0, 10);

const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

// Cuotas: el cuaderno del tesorero. La junta las crea y marca quién ha pagado; cada socio ve las suyas.
// No se cobra nada desde la app.
export default async function Cuotas({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, usuario, puede } = await exigirSocio(slug);
  // Las cuotas son de clubes: un grupo de amigos no las tiene.
  if (!usaCuotas(club)) redirect(`/c/${slug}/inicio`);
  const lleva = puede("socios.gestionar");

  const supabase = await crearCliente();
  const [{ data: cuotasData }, pagos, { data: miembrosData }, { data: listado }, conPlan, { data: yo }] = await Promise.all([
    supabase.from("cuotas").select("id, nombre, importe, vence").eq("club_id", club.id).order("creada_en", { ascending: false }),
    // Quien no sale en esta lista se pinta «sin pagar»: tiene que venir entera.
    todas<Pago>((desde, hasta) =>
      supabase.from("cuota_pagos").select("cuota_id, usuario_id, pagada_en").eq("club_id", club.id).order("cuota_id").order("usuario_id").range(desde, hasta),
    ),
    lleva
      ? supabase.from("miembros").select("usuario_id, alta_en, vuelta_en, perfiles(nombre, mote, foto_ruta)").eq("club_id", club.id).eq("activo", true).neq("rol", "simpatizante")
      : Promise.resolve({ data: [] }),
    lleva ? supabase.rpc("listado_socios", { p_club: club.id }) : Promise.resolve({ data: [] }),
    clubConPlan(club.id),
    supabase.from("miembros").select("rol, alta_en, vuelta_en").eq("club_id", club.id).eq("usuario_id", usuario.id).maybeSingle(),
  ]);
  const telefonos = new Map(((listado ?? []) as { usuario_id: string; telefono: string | null }[]).map((s) => [s.usuario_id, s.telefono]));
  const cuotas = (cuotasData ?? []) as Cuota[];
  const deTodos = ((miembrosData ?? []) as unknown as Miembro[]).sort((a, b) => nombreVisible(a.perfiles).localeCompare(nombreVisible(b.perfiles), "es"));
  const porPagar = new Map(pagos.map((p) => [`${p.cuota_id}/${p.usuario_id}`, p]));
  const pagado = (cuota: string, quien: string) => porPagar.get(`${cuota}/${quien}`);
  const mias = cuotas.filter((c) => pagado(c.id, usuario.id) || (yo?.rol !== "simpatizante" && leToca(c, yo as { alta_en: string; vuelta_en: string | null } | null)));
  // «Hoy» en hora peninsular (con la de Greenwich, entre las 00:00 y las 02:00 aún sería ayer).
  const hoy = isoAFechaLocal(new Date().toISOString()).slice(0, 10);

  return (
    <>
      <div>
        <h1 className="titular text-3xl">Cuotas</h1>
        <p className="mt-1 text-lg text-muted-foreground">
          {lleva ? "Toca a cada uno cuando pague, y olvídate de la libreta." : "Lo que te toca pagar y lo que ya has pagado."}
        </p>
      </div>

      {/* Lo mío, para todos */}
      <section>
        <TituloSeccion>Mis cuotas</TituloSeccion>
        {mias.length ? (
          <ul className="border-y border-tono/10">
            {mias.map((c) => {
              const mio = pagado(c.id, usuario.id);
              const vencida = !mio && c.vence !== null && c.vence < hoy;
              return (
                <li
                  key={c.id}
                  className={cn(
                    // Una lista con rayas; la pagada y la vencida, con una raya de su color al margen (sin caja teñida).
                    "flex items-center gap-4 border-l-4 py-3 pl-3 not-first:border-t not-first:border-t-tono/10",
                    mio ? "border-l-exito" : vencida ? "border-l-destructive" : "border-l-transparent",
                  )}
                >
                  {mio ? <CircleCheck className="size-8 shrink-0 text-exito" /> : <CircleDashed className={cn("size-8 shrink-0", vencida ? "text-destructive" : "text-muted-foreground")} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-bold">{c.nombre}</p>
                    <p className="text-muted-foreground">
                      {mio ? `Pagada el ${fechaConAnio(mio.pagada_en)}` : vencida ? `Venció el ${fechaConAnio(c.vence!)}` : c.vence ? `Antes del ${fechaConAnio(c.vence)}` : "Pendiente"}
                    </p>
                  </div>
                  <p className="text-xl font-black tabular-nums">{euros.format(Number(c.importe))}</p>
                </li>
              );
            })}
          </ul>
        ) : (
          <Vacio>{cuotas.length ? "No te toca ninguna cuota." : "No hay cuotas puestas en el club."}</Vacio>
        )}
      </section>

      {lleva ? (
        <>
          {cuotas.map((c) => {
            const miembros = deTodos.filter((m) => pagado(c.id, m.usuario_id) || leToca(c, m));
            const pagaron = miembros.filter((m) => pagado(c.id, m.usuario_id)).length;
            return (
              <section key={c.id}>
                <TituloSeccion>
                  {c.nombre} · {pagaron} de {miembros.length}
                </TituloSeccion>
                <div className="mb-3 h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${miembros.length ? (pagaron / miembros.length) * 100 : 0}%` }} />
                </div>
                <p className="mb-3 text-muted-foreground">
                  Recaudado: <strong className="text-foreground">{euros.format(pagaron * Number(c.importe))}</strong> de {euros.format(miembros.length * Number(c.importe))}
                  {pagaron < miembros.length ? ". Con «Recordar» le mandas un WhatsApp ya escrito." : null}
                </p>
                {pagaron < miembros.length ? (
                  <a
                    href={enlaceWhatsApp(
                      null,
                      recordatorioDeCuotaParaElGrupo({
                        club: club.nombre,
                        cuota: c.nombre,
                        importe: euros.format(Number(c.importe)),
                        vence: c.vence ? fechaConAnio(c.vence) : null,
                        faltan: miembros.length - pagaron,
                        total: miembros.length,
                      }),
                    )}
                    target="_blank"
                    rel="noreferrer"
                    data-recordar-grupo
                    className="mb-3 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-semibold text-exito hover:bg-muted"
                  >
                    <MessageCircle className="size-5" />
                    Recordarlo a todos en el grupo
                  </a>
                ) : null}
                <ul className="divide-y divide-tono/10 border-y border-tono/10">
                  {miembros.map((m) => {
                    const pago = pagado(c.id, m.usuario_id);
                    return (
                      <li key={m.usuario_id} className="flex items-center gap-3 py-2">
                        <Avatar nombre={nombreVisible(m.perfiles)} foto={m.perfiles?.foto_ruta ?? null} className="size-10" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg leading-snug font-semibold break-words">{nombreVisible(m.perfiles)}</span>
                          {!pago ? (
                            <a
                              href={enlaceWhatsApp(
                                telefonos.get(m.usuario_id),
                                `Hola, ${nombreVisible(m.perfiles)}. Te recuerdo que está pendiente «${c.nombre}» del club ${club.nombre}: ${euros.format(Number(c.importe))}${c.vence ? `, antes del ${fechaConAnio(c.vence)}` : ""}. ¡Gracias!`,
                              )}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Recordar la cuota a ${nombreVisible(m.perfiles)} por WhatsApp`}
                              className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-exito"
                            >
                              <MessageCircle className="size-4" />
                              Recordar
                            </a>
                          ) : null}
                        </span>
                        <Formulario
                          accion={marcarPago.bind(null, slug, c.id, m.usuario_id, !pago)}
                          boton={pago ? "✓ Pagada" : "Marcar pagada"}
                          // Quitar un pago se pregunta: un toque sin querer perdía el día en que pagó (auditoría del 23/12/2026).
                          confirmar={pago ? `¿Quitar el pago de ${nombreVisible(m.perfiles)}? Pagó el ${fechaConAnio(pago.pagada_en)}. Volverá a salir como pendiente y dejará de contar en las cuentas.` : undefined}
                          variante={pago ? "default" : "outline"}
                          vaciar={false}
                          className="min-w-38 shrink-0 gap-1"
                        />
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-3">
                  <Formulario accion={borrarCuota.bind(null, slug, c.id)} boton="Borrar esta cuota" variante="ghost">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="seguro" className="size-5 shrink-0 accent-(--primary)" />
                      Sí, borrarla con todos sus pagos apuntados
                    </label>
                  </Formulario>
                </div>
              </section>
            );
          })}

          {cuotas.length ? (
            <a
              href={`/c/${slug}/junta/exportar?que=cuotas`}
              download
              className="inline-flex h-11 items-center gap-2 self-start rounded-full border px-4 font-semibold hover:bg-muted"
            >
              <FileSpreadsheet className="size-5 text-primary" />
              Sacar las cuotas a Excel
            </a>
          ) : null}

          {conPlan ? null : <CandadoDePlan que="Crear cuotas" slug={slug} administra={puede("club.administrar")} />}
          <section hidden={!conPlan}>
            <TituloSeccion>Nueva cuota</TituloSeccion>
            <Card>
              <Formulario accion={crearCuota.bind(null, slug)} boton="Crear la cuota" tamano="lg">
                <Campo etiqueta="Nombre" htmlFor="cuota-nombre">
                  <Input id="cuota-nombre" name="nombre" required maxLength={80} placeholder={`Cuota ${new Date().getFullYear() + 1}`} />
                </Campo>
                <div className="grid grid-cols-2 gap-3">
                  <Campo etiqueta="Importe (€)" htmlFor="cuota-importe">
                    <Input id="cuota-importe" name="importe" inputMode="decimal" required maxLength={8} placeholder="40" />
                  </Campo>
                  <Campo etiqueta="Pagar antes de" htmlFor="cuota-vence">
                    <Input id="cuota-vence" name="vence" type="date" />
                  </Campo>
                </div>
              </Formulario>
            </Card>
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
              <Wallet className="mt-0.5 size-4 shrink-0" />
              <span>
                La app no cobra: es vuestro cuaderno. Quien está al día lo enseña en su carné digital. Lo cobrado entra solo en las{" "}
                <a href={`/c/${slug}/cuentas`} className="font-semibold text-primary underline underline-offset-4">cuentas del club</a>.
              </span>
            </p>
          </section>
        </>
      ) : null}
    </>
  );
}
