import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarClock, Check, Gift, HeartHandshake, Lock, MessageCircle, Smartphone, Users } from "lucide-react";
import { CopiarDato } from "@/components/copiar-dato";
import { EnlaceDeInvitacion } from "@/components/enlace-de-invitacion";
import { datosDeCobro } from "@/lib/cobro";
import { Formulario } from "@/components/formulario";
import { avisarDePago } from "@/lib/acciones";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaConAnio } from "@/lib/formato";
import { CON_PLAN, DIAS_DE_MARGEN, enAnioGratis, enlaceDeWhatsApp, GRATIS_SIEMPRE, telefonoLegible, euros, importeAnual, importeAPagar, METODOS_DE_PAGO, PLANES, planPorTamano, planQueToca, type EstadoPlan, type MetodoDePago, type Plan } from "@/lib/planes";
import { direccionDelSitio } from "@/lib/sesion";
import { clubPorSlug, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: club?.tipo === "grupo" ? "Plan del grupo" : "Plan del club" };
}

type Suscripcion = { plan: Plan; fundador: boolean; importe_anual: number | null; pagado_hasta: string | null; pago_avisado_en: string | null; pago_avisado_metodo: MetodoDePago | null };

const dia = (fecha: string) => fechaConAnio(`${fecha}T12:00:00Z`);

// «Plan del club»: quien administra el club ve su plan, lo que costará, si es fundador, hasta cuándo ha pagado y
// cómo se paga (Bizum o Revolut, al año). Solo lo cambia la administración de Jauría.
export default async function PlanDelClub({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("club.administrar")) redirect(`/c/${slug}/junta`);

  const supabase = await crearCliente();
  const [{ data }, { count }, { data: deEstado }, { data: dePagos }, sitio, cobro] = await Promise.all([
    supabase.from("suscripciones").select("plan, fundador, importe_anual, pagado_hasta, pago_avisado_en, pago_avisado_metodo").eq("club_id", club.id).maybeSingle(),
    supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", club.id).eq("activo", true),
    supabase.rpc("estado_de_mi_plan", { p_club: club.id }).maybeSingle(),
    supabase.from("pagos").select("id, importe, metodo, pagado_el, cubre_hasta, donativo").eq("club_id", club.id).order("pagado_el", { ascending: false }).limit(10),
    direccionDelSitio(),
    datosDeCobro(),
  ]);
  const s = (data as Suscripcion | null) ?? {
    plan: club.tipo === "grupo" ? "gratis" : "club",
    fundador: true,
    importe_anual: null,
    pagado_hasta: null,
    pago_avisado_en: null,
    pago_avisado_metodo: null,
  };
  const estado = deEstado as { estado: EstadoPlan; vence: string; corte: string; descuento: number | null; padrino: string | null; en_prueba: boolean } | null;
  const pagos = (dePagos ?? []) as { id: string; importe: number; metodo: MetodoDePago; pagado_el: string; cubre_hasta: string; donativo: boolean }[];
  const descuento = estado?.descuento ? Number(estado.descuento) : null;
  const personas = count ?? 0;
  const gratis = enAnioGratis();
  const plan = planQueToca(s.plan, personas, club.tipo, s.pagado_hasta);
  const p = PLANES[plan];
  const pactado = s.importe_anual === null ? null : Number(s.importe_anual);
  // Con 15 justos (plan gratis) no entra nadie más sin pagar: aquí tienen que ver cuánto es y cómo, no «nada que pagar».
  const alTope = !gratis && plan === "gratis" && personas >= 15;
  const importe = importeAnual(alTope ? planPorTamano(16, club.tipo) : plan, s.fundador, pactado);
  const toca = planPorTamano(personas, club.tipo);
  const sePasa = p.hasta !== null && personas > p.hasta;
  const { bizum, revolut } = cobro;
  const concepto = `Jauría ${club.slug}`;
  const aPagar = importeAPagar(importe, descuento);
  const que = estado?.estado ?? (gratis ? "anio_gratis" : "al_dia");
  const nuestro = club.tipo === "grupo" ? "vuestro grupo" : "vuestro club";
  const enlacePadrino = `${sitio}/crear?padrino=${club.slug}`;

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <div>
        <h1 className="titular text-3xl">Plan del {club.tipo === "grupo" ? "grupo" : "club"}</h1>
        <p className="mt-1 text-muted-foreground">Lo que tenéis, lo que cuesta y cómo se paga.</p>
      </div>

      {/* En el ordenador, el plan y cómo pagar a la izquierda; qué va con el plan y traer a otro club a la derecha. */}
      <div data-pantalla-ancha className="flex flex-col gap-8 xl:grid xl:grid-cols-2 xl:items-start xl:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="titular text-4xl not-italic">{p.nombre}</p>
              {s.fundador ? (
                <Badge>
                  <BadgeCheck className="size-4" />
                  Fundador
                </Badge>
              ) : null}
            </div>
            <p className="flex items-center gap-2 text-lg">
              <Users className="size-5 shrink-0 text-primary" />
              Sois {personas} {personas === 1 ? "persona" : "personas"}
              {p.hasta !== null ? ` · el plan llega a ${p.hasta}` : ""}
            </p>
            {sePasa ? (
              <p className="border-l-4 border-amber-500 py-1.5 pl-3">
                Ya sois más de {p.hasta}: os corresponde el plan <strong>{PLANES[toca].nombre}</strong>. Os escribiremos para cambiarlo.
              </p>
            ) : null}
            <p className="flex items-start gap-2 text-lg">
              <CalendarClock className="mt-1 size-5 shrink-0 text-primary" />
              <span>
                {alTope && importe
                  ? `No tenéis que pagar nada mientras seáis 15. Para que entre más gente hace falta el plan ${PLANES[planPorTamano(16, club.tipo)].nombre}: ${euros(importe)} al año.`
                  : importe === 0
                  ? "No tenéis que pagar nada."
                  : importe === null
                    ? "Precio a medida: os lo diremos nosotros."
                    : `${euros(importe)} al año${s.fundador && s.importe_anual === null ? " (la mitad, por ser fundadores)" : ""}.`}
              </span>
            </p>
          </Card>

          <section>
            <TituloSeccion>Cómo está</TituloSeccion>
            {que === "anio_gratis" ? (
              <p className="flex items-start gap-3 border-l-4 border-primary py-2 pl-4 text-lg">
                <Gift className="mt-0.5 size-6 shrink-0 text-primary" />
                <span>
                  <strong>Gratis hasta el 30 de abril de 2027.</strong>{" "}
                  {importe
                    ? s.pagado_hasta
                      ? `Ya está pagado: cubre hasta el ${dia(s.pagado_hasta)}.`
                      : `A partir del 1 de mayo, ${euros(importe)} al año. Si pagáis antes de mayo, os cubre 13 meses (hasta el 31 de mayo de 2028).`
                    : "Y después también."}
                </span>
              </p>
            ) : importe === 0 || que === "gratis" ? (
              <p className="canto rounded-2xl p-4 text-lg">
                {alTope ? "Plan gratis, al completo: con 15 personas ya no puede entrar nadie más hasta que paguéis el plan." : "Plan gratis: no hay nada que pagar."}
              </p>
            ) : que === "al_dia" ? (
              <p className="canto rounded-2xl border-exito/50 p-4 text-lg">
                <strong>Pagado hasta el {dia(estado?.vence ?? s.pagado_hasta!)}.</strong> Gracias.
              </p>
            ) : que === "por_vencer" ? (
              <p className="border-l-4 border-amber-500 py-2 pl-4 text-lg">
                {estado!.en_prueba ? (
                  <>
                    <strong>Mes de prueba, con todo, hasta el {dia(estado!.vence)}.</strong> Para seguir igual, pagad antes{aPagar ? ` (${euros(aPagar)} al año)` : ""}.
                  </>
                ) : (
                  <>
                    <strong>Vence el {dia(estado!.vence)}.</strong> Para que no se pare nada, pagad antes{aPagar ? ` (${euros(aPagar)})` : ""}.
                  </>
                )}
              </p>
            ) : que === "en_margen" ? (
              <p className="border-l-4 border-amber-500 py-2 pl-4 text-lg">
                <strong>Venció el {dia(estado!.vence)}.</strong> Tenéis {DIAS_DE_MARGEN} días de margen: si no llega el pago antes del {dia(estado!.corte)}, lo del plan se queda quieto (no se borra nada).
              </p>
            ) : (
              <p className="border-l-4 border-destructive py-2 pl-4 text-lg">
                <strong>Lo del plan está parado desde el {dia(estado!.corte)}.</strong> Lo gratis sigue funcionando. En cuanto paguéis, vuelve todo tal cual estaba.
              </p>
            )}
          </section>

          {importe ? (
            <section>
              <TituloSeccion>{gratis && !s.pagado_hasta ? "Si queréis apoyar Jauría" : alTope ? "Si vais a ser más de 15" : "Cómo se paga"}</TituloSeccion>
              <Card className="flex flex-col gap-4">
                {gratis && !s.pagado_hasta ? (
                  <>
                    <p className="text-lg">
                      Hasta el 30 de abril <strong>no tenéis que pagar nada</strong>. Si queréis echar una mano, un donativo voluntario ayuda a que Jauría siga
                      adelante.
                    </p>
                    <p className="text-muted-foreground">
                      Os cuento los gastos: ahora mismo mantenerla me cuesta unos 90 € al mes (la herramienta con la que la construyo y la mejoro cada día) más el
                      dominio, y desde mayo se suman unos 50 € al mes del servidor y la base de datos del sitio de verdad. Sale todo de mi bolsillo: sin publicidad
                      y sin vender datos de nadie.
                    </p>
                    <p className="flex items-start gap-2">
                      <Gift className="mt-0.5 size-5 shrink-0 text-primary" />
                      <span>
                        Si el donativo llega a <strong>{euros(aPagar ?? importe)}</strong>, cuenta como vuestro primer año y os cubre hasta el 31 de mayo de 2028.
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="flex items-start gap-2 text-lg">
                    <Smartphone className="mt-1 size-5 shrink-0 text-primary" />
                    <span>
                      Una vez al año: <strong>{euros(aPagar ?? importe)}</strong> por <strong>Bizum</strong>
                      {revolut ? <> o con <strong>Revolut</strong></> : null}. Nada de tarjetas ni cobros automáticos.
                    </span>
                  </p>
                )}
                {bizum ? (
                  <div>
                    <p className="font-bold">Por Bizum</p>
                    <CopiarDato etiqueta="Teléfono" valor={telefonoLegible(bizum)} copia={bizum.replace(/^\+34/, "")} />
                    {gratis && !s.pagado_hasta ? null : <CopiarDato etiqueta="Importe" valor={euros(aPagar ?? importe)} copia={String(aPagar ?? importe).replace(".", ",")} />}
                    <CopiarDato etiqueta="Concepto" valor={concepto} />
                  </div>
                ) : null}
                {revolut ? (
                  <div className="flex flex-col gap-2">
                    <p className="font-bold">Con Revolut</p>
                    <a
                      href={revolut}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-12 items-center justify-center rounded-xl border-2 border-primary px-5 text-lg font-bold text-primary"
                    >
                      {gratis && !s.pagado_hasta ? "Abrir Revolut" : `Abrir Revolut y pagar ${euros(aPagar ?? importe)}`}
                    </a>
                    <p className="text-sm text-muted-foreground">
                      {gratis && !s.pagado_hasta ? "Pon lo que queráis" : `Pon ${euros(aPagar ?? importe)}`} y como concepto «{concepto}». Se puede pagar con tarjeta aunque no tengáis Revolut.
                    </p>
                  </div>
                ) : null}
                {!bizum && !revolut ? <p className="text-muted-foreground">Muy pronto os diremos aquí cómo pagar (Bizum o Revolut).</p> : null}
                {descuento && aPagar !== null && aPagar < importe ? (
                  <p className="flex items-start gap-2">
                    <HeartHandshake className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span>
                      Este pago lleva <strong>{euros(importe - aPagar)} de descuento</strong> por traer a otro club. Gracias.
                    </span>
                  </p>
                ) : null}
                <p className="text-sm text-muted-foreground">
                  {gratis && !s.pagado_hasta ? "Cuando llega, lo apuntamos y sale aquí abajo." : "Cuando lo recibimos, lo apuntamos y aquí sale «Pagado hasta…»."}{" "}
                  {club.tipo === "grupo" ? "Paga el grupo, no cada miembro." : "Paga el club, no cada socio."}
                </p>
                {s.pago_avisado_en ? (
                  <p className="border-l-4 border-primary py-1.5 pl-3">
                    Nos avisasteis el {fechaConAnio(s.pago_avisado_en)}
                    {s.pago_avisado_metodo ? ` (${METODOS_DE_PAGO[s.pago_avisado_metodo]})` : ""}. En cuanto lo veamos en la cuenta, lo apuntamos.
                  </p>
                ) : !bizum && !revolut ? null : (
                  <div className="flex flex-col gap-2 border-t border-tono/10 pt-3">
                    <p className="font-semibold">¿Ya lo habéis mandado? Avisadnos con un toque y lo apuntamos.</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {bizum ? (
                        <Formulario accion={avisarDePago.bind(null, club.id, slug)} boton={gratis && !s.pagado_hasta ? "Ya lo hemos mandado por Bizum" : "Ya hemos pagado por Bizum"} vaciar={false}>
                          <input type="hidden" name="metodo" value="bizum" />
                        </Formulario>
                      ) : null}
                      {revolut ? (
                        <Formulario accion={avisarDePago.bind(null, club.id, slug)} boton={gratis && !s.pagado_hasta ? "Ya lo hemos mandado con Revolut" : "Ya hemos pagado con Revolut"} vaciar={false}>
                          <input type="hidden" name="metodo" value="revolut" />
                        </Formulario>
                      ) : null}
                    </div>
                  </div>
                )}
                {bizum ? (
                  <a
                    href={enlaceDeWhatsApp(bizum, `Hola, os escribo de ${club.nombre} por el plan de Jauría (${concepto}).`)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary"
                  >
                    <MessageCircle className="size-5" />
                    ¿Dudas con el pago? Escríbenos por WhatsApp
                  </a>
                ) : null}
              </Card>
            </section>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {gratis || importe === 0 || alTope ? (
            <section>
              <TituloSeccion>{gratis ? "Desde el 1 de mayo de 2027" : "Lo que tenéis y lo que va con un plan"}</TituloSeccion>
              <Card className="flex flex-col gap-4">
                <p className="text-lg">
                  {gratis
                    ? "Este año lo tenéis todo. Desde mayo, esto sigue gratis para siempre, paguéis o no:"
                    : "Gratis para siempre:"}
                </p>
                <ul className="flex flex-col gap-1.5">
                  {GRATIS_SIEMPRE.map((x) => (
                    <li key={x} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-5 shrink-0 text-primary" />
                      {x}
                    </li>
                  ))}
                </ul>
                <p className="text-lg">Y esto va con el plan {club.tipo === "grupo" ? "Grupo" : "Club"} o mayor:</p>
                <ul className="flex flex-col gap-1.5">
                  {CON_PLAN.filter((x) => !x.soloClub || club.tipo !== "grupo").map(({ que }) => (
                    <li key={que} className="flex items-start gap-2">
                      <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                      {que}
                    </li>
                  ))}
                </ul>
                <p className="text-muted-foreground">
                  Si no pagáis, no se borra nada: lo del plan se queda quieto, con un mes de margen, y vuelve tal cual en cuanto paguéis.
                </p>
              </Card>
            </section>
          ) : null}

          {pagos.length ? (
            <section>
              <TituloSeccion>Lo que habéis pagado</TituloSeccion>
              <ul className="flex flex-col border-t border-tono/10">
                {pagos.map((g) => (
                  <li key={g.id} className="border-b border-tono/10 py-2">
                    <p className="font-semibold">
                      {euros(Number(g.importe))} · {METODOS_DE_PAGO[g.metodo]} · {dia(g.pagado_el)}
                    </p>
                    <p className="text-sm text-muted-foreground">{g.donativo ? "Donativo. ¡Gracias!" : `Cubre hasta el ${dia(g.cubre_hasta)}`}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {importe ? (
            <section>
              <TituloSeccion>Traed a otro club y pagad menos</TituloSeccion>
              <div className="flex flex-col gap-3">
                <p className="flex items-start gap-2 text-lg">
                  <HeartHandshake className="mt-1 size-5 shrink-0 text-primary" />
                  <span>
                    Si otro club o grupo entra en Jauría con vuestro enlace, cuando haga su primer pago os quitamos hasta <strong>la mitad</strong> del vuestro siguiente
                    {` (hasta ${euros(Math.floor(importe / 2))})`}.
                  </span>
                </p>
                <EnlaceDeInvitacion
                  enlace={enlacePadrino}
                  mensaje={`Nosotros llevamos ${nuestro === "vuestro grupo" ? "el grupo" : "el club"} con Jauría: salidas, mapa, chat y directo en ruta, todo en el móvil. Si os animáis, entrad desde aquí:`}
                />
                <p className="text-sm text-muted-foreground">
                  El descuento es lo que pague el otro club, sin pasar de la mitad de lo vuestro. No se suman: si traéis varios, cuenta el mayor.
                  {estado?.padrino ? ` A vosotros os trajo ${estado.padrino}.` : ""}
                </p>
              </div>
            </section>
          ) : null}
        </div>
      </div>
      <p className="text-muted-foreground">
        <Link href="/#precios" className="font-semibold text-primary">
          Ver todos los planes
        </Link>{" "}
        ·{" "}
        <Link href={`/c/${slug}/avisar`} className="font-semibold text-primary">
          ¿Dudas? Escribe a Jauría
        </Link>
      </p>
    </>
  );
}
