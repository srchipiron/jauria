import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { ArrowLeft, CircleCheck, CircleX, Mail, MessageCircle } from "lucide-react";
import { CopiarEnlace } from "@/components/copiar-enlace";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { anularInvitacion } from "@/lib/acciones";
import { fechaLarga } from "@/lib/formato";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";
import { nombresDeRol, type Rol } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

export const metadata: Metadata = { title: "Invitación" };

type Invitacion = {
  id: string;
  token: string;
  nombre: string;
  email: string | null;
  rol: Rol;
  estado: "pendiente" | "aceptada" | "anulada";
  caduca_en: string;
  solicitud: { email: string; telefono: string | null } | null;
};


// La invitación lista para pasarla: enlace, botones para compartir y QR para enseñarlo en persona.
export default async function PantallaDeInvitacion({ params }: { params: Promise<{ club: string; id: string }> }) {
  const { club: slug, id } = await params;
  const { club, puede } = await exigirSocio(slug);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  if (!puede("socios.gestionar")) redirect(`/c/${slug}/inicio`);
  if (!ES_UUID.test(id)) notFound();

  const supabase = await crearCliente();
  const { data } = await supabase
    .from("invitaciones")
    .select("id, token, nombre, email, rol, estado, caduca_en, solicitud:solicitudes(email, telefono)")
    .eq("id", id)
    .eq("club_id", club.id)
    .maybeSingle();
  if (!data) notFound();
  const invitacion = data as unknown as Invitacion;
  // Si viene de un «Quiero unirme», su teléfono, para mandárselo directo a su WhatsApp.
  const cifras = invitacion.solicitud?.telefono?.replace(/\D/g, "") ?? "";
  const telefono = cifras.length === 9 ? `34${cifras}` : cifras.length >= 10 ? cifras : null;
  const correo = invitacion.email ?? invitacion.solicitud?.email ?? null;
  // Con email en la invitación, la app se la manda sola por correo al crearla (`correoDeInvitacion`). Se dice, para que
  // nadie se la mande otra vez sin saberlo (auditoría del 9/12/2026), pero solo si de verdad salió.
  const { count: mandada } = invitacion.email
    ? ((await crearClienteDeServicio()?.from("correos_enviados").select("id", { count: "exact", head: true })
        .eq("tipo", "invitacion").eq("estado", "enviado").like("ref", `${invitacion.id}%`)) ?? { count: 0 })
    : { count: 0 };
  const yaPorCorreo = (mandada ?? 0) > 0;
  const noHaSalido = Boolean(invitacion.email) && !yaPorCorreo;

  const caducada = invitacion.estado === "pendiente" && new Date(invitacion.caduca_en) <= new Date();
  const abierta = invitacion.estado === "pendiente" && !caducada;
  const enlace = `${await direccionDelSitio()}/c/${slug}/unirse/${invitacion.token}`;
  const mensaje = `Hola, ${invitacion.nombre.split(" ")[0]}. Te invitamos a ${club.nombre}. Abre este enlace para crear tu cuenta y entrar en el ${club.tipo === "grupo" ? "grupo" : "club"}:`;
  const qr = abierta ? await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;

  return (
    <>
      <Link href={`/c/${slug}/junta#invitaciones`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {club.tipo === "grupo" ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <header>
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          <Badge>{NOMBRE_ROL[invitacion.rol]}</Badge>
          {invitacion.estado === "aceptada" ? <Badge variant="exito">Aceptada</Badge> : null}
          {invitacion.estado === "anulada" ? <Badge variant="aviso">Anulada</Badge> : null}
          {caducada ? <Badge variant="aviso">Caducada</Badge> : null}
        </div>
        <h1 className="text-2xl leading-tight font-extrabold tracking-tight">Invitación para {invitacion.nombre}</h1>
        {abierta ? <p className="mt-1 text-muted-foreground">Vale hasta el {fechaLarga(invitacion.caduca_en).toLowerCase()}, y para una sola persona.</p> : null}
      </header>

      {abierta && qr ? (
        <>
          <section>
            <TituloSeccion>Pásale el enlace</TituloSeccion>
            <div className="flex flex-col gap-3">
              {yaPorCorreo ? (
                <p role="status" className="border-l-4 border-exito py-1 pl-3 text-foreground/85">
                  Ya le hemos mandado la invitación a su correo. Por si no lo mira, pásale también el enlace por WhatsApp.
                </p>
              ) : noHaSalido ? (
                <p role="status" className="border-l-4 border-amber-400 py-1 pl-3 text-foreground/85">
                  El correo con la invitación no ha salido. Pásale tú el enlace por WhatsApp o desde tu correo.
                </p>
              ) : null}
              <Button asChild size="lg" variant="outline" className="h-auto min-h-12 py-2 whitespace-normal">
                <a href={`https://wa.me/${telefono ?? ""}?text=${encodeURIComponent(`${mensaje} ${enlace}`)}`} target="_blank" rel="noreferrer">
                  <MessageCircle />
                  {telefono ? `Enviar a su WhatsApp (${invitacion.solicitud!.telefono})` : "Enviar por WhatsApp"}
                </a>
              </Button>
              {correo ? (
                <Button asChild size="lg" variant="outline" className="h-auto min-h-12 py-2 whitespace-normal">
                  <a href={`mailto:${correo}?subject=${encodeURIComponent(`Invitación a ${club.nombre}`)}&body=${encodeURIComponent(`${mensaje}\n\n${enlace}`)}`}>
                    <Mail />
                    <span className="min-w-0 text-center">
                      {yaPorCorreo ? "Mandárselo también desde tu correo" : "Enviar por correo"}
                      <span className="block text-sm font-normal break-all text-muted-foreground">{correo}</span>
                    </span>
                  </a>
                </Button>
              ) : null}
              <CopiarEnlace enlace={enlace} texto={mensaje} />
              <p data-testid="enlace-invitacion" className="rounded-lg border border-dashed p-3 text-sm break-all text-muted-foreground select-all">
                {enlace}
              </p>
            </div>
          </section>

          <section>
            <TituloSeccion>O enséñale este código</TituloSeccion>
            <Card className="flex flex-col items-center gap-3">
              {/* El QR lo genera el servidor a partir del enlace: no viene de fuera. */}
              <div className="w-full max-w-64 rounded-lg bg-white p-3" role="img" aria-label="Código QR de la invitación" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="text-center text-sm text-muted-foreground">Que lo enfoque con la cámara del móvil.</p>
            </Card>
          </section>

          <section>
            <TituloSeccion>¿Te has equivocado?</TituloSeccion>
            <Formulario accion={anularInvitacion.bind(null, slug, invitacion.id)} boton="Anular invitación" variante="outline" confirmar="¿Anular esta invitación? Su enlace dejará de servir." />
          </section>
        </>
      ) : invitacion.estado === "aceptada" ? (
        <p className="flex items-center gap-2 border-l-4 border-exito py-2 pl-4 font-semibold text-exito">
          <CircleCheck className="size-6 shrink-0" />
          {invitacion.nombre} ya ha entrado en el {club.tipo === "grupo" ? "grupo" : "club"}.
        </p>
      ) : (
        <p className="flex items-center gap-2 border-l-4 border-destructive py-2 pl-4 font-semibold text-destructive">
          <CircleX className="size-6 shrink-0" />
          {caducada ? "Esta invitación ha caducado." : "Esta invitación está anulada."} El enlace ya no sirve; crea otra desde el panel.
        </p>
      )}
    </>
  );
}
