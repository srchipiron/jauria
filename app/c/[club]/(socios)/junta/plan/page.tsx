import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarClock, Gift, Smartphone, Users } from "lucide-react";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { fechaConAnio } from "@/lib/formato";
import { descuentoDeFundador, enAnioGratis, enlaceRevolut, euros, importeAnual, PLANES, planPorTamano, telefonoBizum, type Plan } from "@/lib/planes";
import { clubPorSlug, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ club: string }> }): Promise<Metadata> {
  const club = await clubPorSlug((await params).club);
  return { title: club?.tipo === "grupo" ? "Plan del grupo" : "Plan del club" };
}

type Suscripcion = { plan: Plan; fundador: boolean; importe_anual: number | null; pagado_hasta: string | null };

const dia = (fecha: string) => fechaConAnio(`${fecha}T12:00:00Z`);

// «Plan del club»: quien administra el club ve su plan, lo que costará, si es fundador, hasta cuándo ha pagado y
// cómo se paga (Bizum o Revolut, al año). Solo lo cambia la administración de Jauría.
export default async function PlanDelClub({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("club.administrar")) redirect(`/c/${slug}/junta`);

  const supabase = await crearCliente();
  const [{ data }, { count }] = await Promise.all([
    supabase.from("suscripciones").select("plan, fundador, importe_anual, pagado_hasta").eq("club_id", club.id).maybeSingle(),
    supabase.from("miembros").select("usuario_id", { count: "exact", head: true }).eq("club_id", club.id).eq("activo", true),
  ]);
  const s = (data as Suscripcion | null) ?? { plan: club.tipo === "grupo" ? "gratis" : "club", fundador: true, importe_anual: null, pagado_hasta: null };
  const p = PLANES[s.plan];
  const personas = count ?? 0;
  const importe = importeAnual(s.plan, s.fundador, s.importe_anual === null ? null : Number(s.importe_anual));
  const gratis = enAnioGratis();
  const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
  const alDia = s.pagado_hasta !== null && s.pagado_hasta >= hoy;
  const toca = planPorTamano(personas);
  const sePasa = p.hasta !== null && personas > p.hasta;
  const bizum = telefonoBizum();
  const revolut = enlaceRevolut();
  const concepto = `Jauría ${club.slug}`;

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <div>
        <h1 className="titular text-3xl">Plan del {club.tipo === "grupo" ? "grupo" : "club"}</h1>
        <p className="mt-1 text-muted-foreground">Lo que tenéis, lo que cuesta y cómo se paga.</p>
      </div>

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
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
            Ya sois más de {p.hasta}: os corresponde el plan <strong>{PLANES[toca].nombre}</strong>. No se corta nada; os escribiremos para cambiarlo.
          </p>
        ) : null}
        <p className="flex items-start gap-2 text-lg">
          <CalendarClock className="mt-1 size-5 shrink-0 text-primary" />
          <span>
            {importe === 0
              ? "No tenéis que pagar nada."
              : importe === null
                ? "Precio a medida: os lo diremos nosotros."
                : `${euros(importe)} al año${descuentoDeFundador(s.fundador) && s.importe_anual === null ? " (la mitad, por ser fundadores, hasta el 30 de abril de 2029)" : ""}.`}
          </span>
        </p>
      </Card>

      <section>
        <TituloSeccion>Cómo está</TituloSeccion>
        {gratis ? (
          <p className="canto flex items-start gap-3 rounded-2xl border-primary/50 bg-primary/10 p-4 text-lg">
            <Gift className="mt-0.5 size-6 shrink-0 text-primary" />
            <span>
              <strong>Gratis hasta el 30 de abril de 2027.</strong>{" "}
              {importe ? `A partir del 1 de mayo, ${euros(importe)} al año.` : "Y después también."}
            </span>
          </p>
        ) : importe === 0 ? (
          <p className="canto rounded-2xl p-4 text-lg">Plan gratis: no hay nada que pagar.</p>
        ) : alDia ? (
          <p className="canto rounded-2xl border-exito/50 p-4 text-lg">
            <strong>Pagado hasta el {dia(s.pagado_hasta!)}.</strong> Gracias.
          </p>
        ) : (
          <p className="canto rounded-2xl border-amber-500/50 bg-amber-500/10 p-4 text-lg">
            <strong>Pendiente de pago.</strong>
            {s.pagado_hasta ? ` Lo último pagado cubría hasta el ${dia(s.pagado_hasta)}.` : ""}
          </p>
        )}
      </section>

      {importe ? (
        <section>
          <TituloSeccion>Cómo se paga</TituloSeccion>
          <Card className="flex flex-col gap-3">
            <p className="flex items-start gap-2 text-lg">
              <Smartphone className="mt-1 size-5 shrink-0 text-primary" />
              <span>
                Una vez al año, por <strong>Bizum</strong> o con el <strong>enlace de Revolut</strong>. Nada de tarjetas ni cobros automáticos.
              </span>
            </p>
            {revolut ? (
              <a
                href={revolut}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 text-lg font-bold text-primary-foreground"
              >
                Pagar {euros(importe)} con Revolut
              </a>
            ) : null}
            {bizum ? (
              <dl className="grid gap-2 rounded-xl border p-3 text-lg sm:grid-cols-3">
                <div>
                  <dt className="text-sm text-muted-foreground">Bizum a</dt>
                  <dd className="font-bold tabular-nums">{bizum}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Importe</dt>
                  <dd className="font-bold">{euros(importe)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Concepto</dt>
                  <dd className="font-bold break-all">{concepto}</dd>
                </div>
              </dl>
            ) : revolut ? null : (
              <p className="text-muted-foreground">Antes de mayo de 2027 os diremos aquí cómo pagar (Bizum o Revolut).</p>
            )}
            {revolut ? <p className="text-sm text-muted-foreground">En el pago, pon como concepto «{concepto}».</p> : null}
            <p className="text-sm text-muted-foreground">
              Cuando lo recibimos, lo apuntamos y aquí sale «Pagado hasta…». {club.tipo === "grupo" ? "Paga el grupo, no cada miembro." : "Paga el club, no cada socio."}
            </p>
          </Card>
        </section>
      ) : null}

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
