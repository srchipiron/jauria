import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, DoorClosed, DoorOpen, MessageCircle } from "lucide-react";
import { CopiarEnlace } from "@/components/copiar-enlace";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { abrirEntrada, cerrarEntrada } from "@/lib/acciones-entrada";
import { fechaConAnio } from "@/lib/formato";
import { caducaElEnlace, DIAS_DEL_ENLACE } from "@/lib/enlace-de-entrada";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombresDeRol, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Entrada con enlace" };

// Abierto o cerrado: con la entrada abierta hay un enlace único para pasarlo por WhatsApp o enseñarlo como QR, y quien
// lo abre entra (en un grupo, como miembro; en un club, como aspirante). Cerrado, solo se entra con invitación personal.
export default async function EntradaConEnlace({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("socios.gestionar")) redirect(`/c/${slug}/inicio`);
  const pal = palabras(club.tipo);
  const esGrupo = club.tipo === "grupo";

  const supabase = await crearCliente();
  const [{ data }, { data: deAperturas }] = await Promise.all([
    supabase.from("enlaces_entrada").select("token, activo, usos, cambiado_en").eq("club_id", club.id).maybeSingle(),
    // Veces que se ha abierto sin cuenta (migración 172): si lo abren y no entra nadie, quien lo pasó lo sabe.
    supabase.rpc("enlace_entrada_aperturas", { p_club: club.id }),
  ]);
  const aperturas = Number(deAperturas ?? 0);
  const usos = Number(data?.usos ?? 0);
  // El enlace caduca a los 90 días de abrirlo, cambiarlo o alargarlo (migración 168): uno olvidado en un grupo de
  // WhatsApp no mete gente para siempre.
  const caduca = data?.cambiado_en ? caducaElEnlace(data.cambiado_en as string) : null;
  const caducado = Boolean(data?.activo) && caduca !== null && caduca.getTime() <= Date.now();
  const abierto = Boolean(data?.activo) && !caducado;
  const enlace = abierto ? `${await direccionDelSitio()}/c/${slug}/entra/${data!.token as string}` : null;
  const qr = enlace ? await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
  const comoEntra = nombresDeRol(club.tipo)[esGrupo ? "socio" : "aspirante"];
  const mensaje = `🏍️ Únete a ${club.nombre} en Jauría. Abre este enlace, crea tu cuenta y ya estás dentro:`;

  return (
    <>
      <Link href={`/c/${slug}/junta#invitar`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {esGrupo ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <header>
        <h1 className="titular text-3xl">Entrada con enlace</h1>
        <p className="mt-1 text-muted-foreground">
          {abierto
            ? `Abierta: quien tenga el enlace entra en el ${pal.club} como ${comoEntra.toLowerCase()}.`
            : caducado
              ? `El enlace caducó el ${fechaConAnio(caduca!.toISOString())}: ahora solo se entra en el ${pal.club} con una invitación personal.`
              : !data
                ? `Un solo enlace para vuestro grupo de WhatsApp: cada uno lo abre, se crea su cuenta y ya está en el ${pal.club}.`
              : `Cerrada: ahora solo se entra en el ${pal.club} con una invitación personal.`}
        </p>
      </header>

      {abierto && enlace && qr ? (
        <>
          <p className="-mt-3 flex items-center gap-2 border-l-4 border-exito py-1.5 pl-3 font-semibold text-exito">
            <DoorOpen className="size-5 shrink-0" />
            {usos === 1 ? "Ha entrado 1 persona con este enlace." : `Han entrado ${usos} personas con este enlace.`}
          </p>
          {aperturas ? (
            <p data-testid="aperturas" className="-mt-5 pl-4 text-sm text-muted-foreground">
              Gente sin cuenta lo ha abierto {aperturas === 1 ? "1 vez" : `${aperturas} veces`} (alguien puede haberlo abierto más de una).
              {usos === 0 ? (
                <>
                  {" "}
                  Si lo abren y no entran, pregunta en el grupo quién se ha atascado y mándale{" "}
                  <Link href={`/c/${slug}/junta/invitar?como=persona`} className="font-semibold text-primary underline underline-offset-2">
                    una invitación a su nombre
                  </Link>
                  .
                </>
              ) : null}
            </p>
          ) : null}

          <section>
            <TituloSeccion>Pásalo</TituloSeccion>
            <div className="flex flex-col gap-3">
              <Button asChild size="lg">
                <a href={`https://wa.me/?text=${encodeURIComponent(`${mensaje} ${enlace}`)}`} target="_blank" rel="noreferrer">
                  <MessageCircle />
                  Enviar por WhatsApp
                </a>
              </Button>
              <CopiarEnlace enlace={enlace} texto={mensaje} />
              <p data-testid="enlace-entrada" className="rounded-lg border border-dashed p-3 text-sm break-all text-muted-foreground select-all">
                {enlace}
              </p>
              <p className="text-sm text-muted-foreground">
                Pégalo en el grupo de WhatsApp de siempre: cada uno se crea su cuenta en un minuto.
                {esGrupo ? "" : " Entran como aspirantes; luego, desde su ficha, los pasas a socios."}
              </p>
            </div>
          </section>

          <section>
            <TituloSeccion>O enséñalo en persona</TituloSeccion>
            <Card className="flex flex-col items-center gap-3">
              {/* El QR lo genera el servidor a partir del enlace: no viene de fuera. */}
              <div className="w-full max-w-64 rounded-lg bg-white p-3" role="img" aria-label="Código QR del enlace de entrada" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="text-center text-sm text-muted-foreground">Que lo enfoquen con la cámara del móvil.</p>
            </Card>
          </section>

          <section className="flex flex-col gap-3">
            <TituloSeccion>Hasta cuándo vale</TituloSeccion>
            <p data-testid="enlace-caduca">
              Vale hasta el <strong>{fechaConAnio(caduca!.toISOString())}</strong>. Así, uno olvidado en un grupo de WhatsApp no sigue
              metiendo gente para siempre.
            </p>
            <Formulario accion={abrirEntrada.bind(null, slug, false)} boton={`Alargarlo ${DIAS_DEL_ENLACE} días desde hoy`} variante="outline" />
            <p className="text-sm text-muted-foreground">Es el mismo enlace: el que ya has pasado sigue sirviendo.</p>
          </section>

          <section className="flex flex-col gap-3">
            <TituloSeccion>Si el enlace ha llegado a quien no debía</TituloSeccion>
            <Formulario accion={abrirEntrada.bind(null, slug, true)} boton="Cambiar el enlace" variante="outline" confirmar="¿Cambiar el enlace? El que ya hayas pasado dejará de servir." />
            <p className="text-sm text-muted-foreground">Se crea otro y el de ahora deja de valer. Quien ya ha entrado sigue dentro.</p>
            <Formulario accion={cerrarEntrada.bind(null, slug)} boton="Cerrar la entrada" variante="outline" confirmar="¿Cerrar la entrada? El enlace dejará de servir y solo se entrará con invitación personal." />
            <p className="text-sm text-muted-foreground">El enlace deja de valer y solo se entra con invitación personal. Puedes volver a abrirla cuando quieras.</p>
          </section>
        </>
      ) : (
        <section className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            {/* A quien aún no lo ha sacado nunca no se le habla de puertas cerradas ni de «quien quiera»: de los nueve
                que crearon grupo en diciembre, dos llegaron aquí y se fueron sin él (23/12/2026). */}
            {data ? (
              <p className="flex items-center gap-2 font-semibold">
                <DoorClosed className="size-5 shrink-0 text-muted-foreground" />
                ¿Prefieres que entre quien quiera?
              </p>
            ) : null}
            <p className={data ? "text-muted-foreground" : "text-lg"}>
              {data ? "Abre la entrada y tendrás un enlace único para pasarlo por WhatsApp. Quien lo abra" : "Quien lo abra"} se crea la cuenta y entra
              {esGrupo ? " como miembro" : " como aspirante (luego decides si lo pasas a socio)"}, sin que tengas que invitar uno a uno.
              {data ? null : " Lo puedes cambiar o cerrar cuando quieras."}
            </p>
            <Formulario
              accion={abrirEntrada.bind(null, slug, false)}
              boton={caducado ? "Volver a abrirla con el mismo enlace" : data ? "Abrir la entrada con un enlace" : "Sacar el enlace"}
              tamano="lg"
            />
            <p className="text-sm text-muted-foreground">El enlace vale {DIAS_DEL_ENLACE} días; luego lo alargas con un botón.</p>
          </Card>
          <p className="text-sm text-muted-foreground">
            Quien ya estuvo en el {pal.club} (se fue o se le dio de baja) no puede volver por el enlace: a esa persona hay que invitarla.
          </p>
        </section>
      )}
    </>
  );
}
