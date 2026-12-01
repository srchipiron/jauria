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
  const { data } = await supabase.from("enlaces_entrada").select("token, activo, usos").eq("club_id", club.id).maybeSingle();
  const abierto = Boolean(data?.activo);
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
            : `Cerrada: ahora solo se entra en el ${pal.club} con una invitación personal.`}
        </p>
      </header>

      {abierto && enlace && qr ? (
        <>
          <p className="-mt-3 flex items-center gap-2 rounded-xl border border-exito/40 bg-exito/10 p-3 font-semibold text-exito">
            <DoorOpen className="size-5 shrink-0" />
            {Number(data?.usos ?? 0) === 1 ? "Ha entrado 1 persona con este enlace." : `Han entrado ${Number(data?.usos ?? 0)} personas con este enlace.`}
          </p>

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
            <p className="flex items-center gap-2 font-semibold">
              <DoorClosed className="size-5 shrink-0 text-muted-foreground" />
              ¿Prefieres que entre quien quiera?
            </p>
            <p className="text-muted-foreground">
              Abre la entrada y tendrás un enlace único para pasarlo por WhatsApp. Quien lo abra se crea la cuenta y entra
              {esGrupo ? " como miembro" : " como aspirante (luego decides si lo pasas a socio)"}, sin que tengas que invitar uno a uno.
            </p>
            <Formulario accion={abrirEntrada.bind(null, slug, false)} boton="Abrir la entrada con un enlace" tamano="lg" />
          </Card>
          <p className="text-sm text-muted-foreground">
            Quien ya estuvo en el {pal.club} (se fue o se le dio de baja) no puede volver por el enlace: a esa persona hay que invitarla.
          </p>
        </section>
      )}
    </>
  );
}
