import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CircleCheck, Download, Headphones, MessageCircle } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarBtTalk, guardarRadio, quitarRadio } from "@/lib/acciones-radio";
import { COLUMNAS_RADIO, leerRadio, mensajeInstalarBtTalk, nombreDeLaRadio } from "@/lib/radio";
import { enlaceWhatsApp } from "@/lib/formato";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Radio en ruta" };

// La radio del grupo en otra app: una llamada de WhatsApp (o un canal de Zello…) que sigue con el móvil bloqueado y
// por el intercomunicador. Se pega aquí una vez y en cada salida sale el botón que la abre.
export default async function RadioDelGrupo({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const { club, puede } = await exigirSocio(slug);
  if (!puede("socios.gestionar") && !puede("salidas.organizar")) redirect(`/c/${slug}/inicio`);
  const pal = palabras(club.tipo);
  const esGrupo = club.tipo === "grupo";

  const supabase = await crearCliente();
  const [{ data }, { data: gente }, sitio] = await Promise.all([
    supabase.from("radio_del_club").select(COLUMNAS_RADIO).eq("club_id", club.id).maybeSingle(),
    supabase.rpc("radio_bttalk", { p_club: club.id }),
    direccionDelSitio(),
  ]);
  type ConBtTalk = { usuario_id: string; nombre: string; mote: string | null; bttalk: boolean; telefono: string | null };
  const lista = (gente ?? []) as ConBtTalk[];
  const conBtTalk = lista.filter((g) => g.bttalk);
  const sinBtTalk = lista.filter((g) => !g.bttalk);
  const conTelefono = conBtTalk.filter((g) => (g.telefono ?? "").replace(/\D/g, "").length >= 9).length;
  const radio = leerRadio(data);
  const enlace = radio?.app === "enlace" ? radio.enlace : null;
  const bttalk = radio?.app === "bttalk" ? radio : null;

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {esGrupo ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <header>
        <h1 className="titular text-3xl">Radio del {pal.club}</h1>
        <p className="mt-1 text-muted-foreground">
          Hablar todos a la vez en ruta, gratis y con el móvil en el bolsillo: una llamada de grupo de WhatsApp o un grupo de
          BT Talk, que se abre desde cada salida con un botón. Elegid una de las dos.
        </p>
      </header>

      {radio ? (
        <p className="-mt-3 flex items-center gap-2 rounded-xl border border-exito/40 bg-exito/10 p-3 font-semibold text-exito">
          <Headphones className="size-5 shrink-0" />
          Puesta: {nombreDeLaRadio(radio)}
          {bttalk ? ` (grupo «${bttalk.grupo}»). En cada salida sale «Abrir BT Talk».` : `. En cada salida sale «Entrar en la radio del ${pal.club}».`}
        </p>
      ) : null}

      <section>
        <TituloSeccion>Con WhatsApp: cómo se crea (una sola vez)</TituloSeccion>
        <Card>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            <li>En WhatsApp, abre la pestaña <strong>Llamadas</strong>.</li>
            <li>Toca <strong>Crear enlace de llamada</strong>, elige <strong>Voz</strong> y luego <strong>Copiar enlace</strong>.</li>
            <li>Pégalo aquí abajo y guarda. El enlace no caduca: vale para todas las salidas.</li>
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">
            Con WhatsApp, la llamada sigue aunque bloquees el móvil o abras Google Maps, y suena por el intercomunicador del
            casco. Caben hasta 32 personas. Si preferís walkie-talkie (pulsar para hablar), vale también un canal de
            <strong> Zello</strong>; y también un enlace de Telegram, Discord o Google Meet.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <TituloSeccion>{enlace ? "Cambiar el enlace de WhatsApp" : "Pegar el enlace de WhatsApp"}</TituloSeccion>
        <Card>
          <Formulario accion={guardarRadio.bind(null, slug)} boton="Guardar el enlace">
            <Campo etiqueta="Enlace de la llamada" htmlFor="radio-enlace" ayuda="Empieza por https://call.whatsapp.com/… (o zello.com, t.me, discord.gg, meet.google.com).">
              <Input id="radio-enlace" name="enlace" type="url" inputMode="url" required maxLength={300} defaultValue={enlace ?? ""} placeholder="https://call.whatsapp.com/voice/…" />
            </Campo>
          </Formulario>
        </Card>
      </section>

      <section id="bttalk" className="flex flex-col gap-3">
        <TituloSeccion>O con BT Talk (Midland)</TituloSeccion>
        <p className="-mt-1 text-muted-foreground">
          BT Talk no tiene enlace para entrar: cada uno se registra con su teléfono y tú los metes en el grupo desde los
          contactos de tu móvil. Jauría te ayuda en cada paso.
        </p>

        <Card className="flex flex-col gap-3">
          <h3 className="font-bold">1. Que todos la instalen</h3>
          <p className="text-sm text-muted-foreground">
            Manda al WhatsApp del {pal.club} las instrucciones: instalar BT Talk, registrarse con su teléfono y marcar en su
            Perfil de Jauría «Tengo BT Talk».
          </p>
          <a
            href={enlaceWhatsApp(null, mensajeInstalarBtTalk(club.nombre, sitio, slug))}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 font-bold text-black hover:opacity-90"
          >
            <MessageCircle className="size-5" />
            Mandar las instrucciones por WhatsApp
          </a>
        </Card>

        <Card className="flex flex-col gap-3">
          <h3 className="font-bold">2. Quién la tiene ya</h3>
          {conBtTalk.length ? (
            <ul className="flex flex-col gap-1">
              {conBtTalk.map((g) => (
                <li key={g.usuario_id} className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 last:border-0">
                  <span className="flex items-center gap-2 font-semibold">
                    <CircleCheck className="size-4 shrink-0 text-exito" />
                    {nombreVisible(g)}
                  </span>
                  <span className={g.telefono ? "text-sm text-muted-foreground" : "text-sm text-amber-300"}>{g.telefono ?? "sin teléfono en Jauría"}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Todavía nadie ha marcado «Tengo BT Talk».</p>
          )}
          {sinBtTalk.length ? (
            <p className="text-sm text-muted-foreground">
              <strong>Todavía no ({sinBtTalk.length}):</strong> {sinBtTalk.map((g) => nombreVisible(g)).join(", ")}.
            </p>
          ) : null}
        </Card>

        <Card className="flex flex-col gap-3">
          <h3 className="font-bold">3. Guarda sus teléfonos en tu móvil</h3>
          <p className="text-sm text-muted-foreground">
            Un fichero con los contactos de quien tiene BT Talk. Ábrelo en el móvil y elige «Importar» o «Guardar
            contactos». Si ya los tienes, el móvil los junta.
          </p>
          {conTelefono ? (
            <a
              href={`/c/${slug}/junta/radio/contactos`}
              download
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-input px-4 font-bold hover:bg-muted"
            >
              <Download className="size-5" />
              Descargar contactos ({conTelefono})
            </a>
          ) : (
            <p className="text-sm text-amber-300">Cuando alguien marque «Tengo BT Talk» con su teléfono puesto, saldrá aquí.</p>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <h3 className="font-bold">4. Crea el grupo en BT Talk</h3>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            <li>Abre BT Talk y ve a los <strong>grupos</strong>.</li>
            <li>Crea un grupo nuevo y ponle nombre (por ejemplo, el del {pal.club}).</li>
            <li>Elige a los miembros entre tus contactos: solo salen los que ya tienen BT Talk.</li>
            <li>Guarda. A cada uno le llega un aviso de BT Talk para entrar: tienen que aceptarlo.</li>
          </ol>
          <p className="text-sm text-muted-foreground">
            Cuando entre alguien nuevo en el {pal.club}: que marque «Tengo BT Talk», descargas otra vez los contactos y lo
            añades al grupo desde BT Talk.
          </p>
        </Card>

        <Card className="flex flex-col gap-3">
          <h3 className="font-bold">5. {bttalk ? "El grupo puesto en Jauría" : "Pon aquí el nombre del grupo"}</h3>
          <Formulario accion={guardarBtTalk.bind(null, slug)} boton="Guardar BT Talk" vaciar={false}>
            <Campo etiqueta="Nombre del grupo en BT Talk" htmlFor="radio-grupo">
              <Input id="radio-grupo" name="grupo" required maxLength={80} defaultValue={bttalk?.grupo ?? ""} placeholder={club.nombre.slice(0, 80)} />
            </Campo>
            <Campo etiqueta="Cómo entrar (opcional)" htmlFor="radio-nota" ayuda="Por ejemplo: «Si no te ha llegado la invitación, escribe a Mariano».">
              <Textarea id="radio-nota" name="nota" maxLength={300} rows={2} defaultValue={bttalk?.nota ?? ""} />
            </Campo>
          </Formulario>
          <p className="text-sm text-muted-foreground">
            En cada salida, a quien va le sale «Abrir BT Talk» con el nombre del grupo. Guardar BT Talk sustituye a la
            llamada de WhatsApp, y al revés.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        {radio ? (
          <>
            <Formulario accion={quitarRadio.bind(null, slug)} boton="Quitar la radio" variante="outline" confirmar="¿Quitar la radio? En las salidas dejará de salir el botón." />
            <p className="text-sm text-muted-foreground">
              {enlace
                ? "Si el enlace ha llegado a quien no debía: en WhatsApp crea otro, pégalo aquí y borra el viejo desde «Llamadas»."
                : "Si alguien que ya no es del grupo sigue en BT Talk, sácalo desde la propia app."}
            </p>
          </>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Solo lo ven los {pal.socios}, en las salidas a las que van. No sale en la web pública.
        </p>
      </section>
    </>
  );
}
