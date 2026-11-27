import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Headphones } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarBtTalk, guardarRadio, quitarRadio } from "@/lib/acciones-radio";
import { BTTALK_PLAY, COLUMNAS_RADIO, leerRadio, nombreDeLaRadio } from "@/lib/radio";
import { exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { palabras } from "@/lib/tipos";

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
  const { data } = await supabase.from("radio_del_club").select(COLUMNAS_RADIO).eq("club_id", club.id).maybeSingle();
  const radio = leerRadio(data);
  const enlace = radio?.app === "enlace" ? radio.enlace : null;
  const bttalk = radio?.app === "bttalk" ? radio : null;

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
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

      <section className="flex flex-col gap-3">
        <TituloSeccion>{bttalk ? "Cambiar el grupo de BT Talk" : "O con BT Talk (Midland)"}</TituloSeccion>
        <Card>
          <ol className="mb-4 flex list-decimal flex-col gap-2 pl-5">
            <li>
              Todos instalan <strong>BT Talk</strong> ({" "}
              <a href={BTTALK_PLAY} target="_blank" rel="noreferrer" className="underline">Google Play</a> o App Store) y se dan de alta.
            </li>
            <li>Quien lleva la radio crea un grupo en BT Talk y mete a los demás.</li>
            <li>Escribe aquí el nombre del grupo y cómo se entra. En cada salida saldrá el botón «Abrir BT Talk» con esos datos.</li>
          </ol>
          <Formulario accion={guardarBtTalk.bind(null, slug)} boton="Guardar BT Talk" vaciar={false}>
            <Campo etiqueta="Nombre del grupo en BT Talk" htmlFor="radio-grupo">
              <Input id="radio-grupo" name="grupo" required maxLength={80} defaultValue={bttalk?.grupo ?? ""} placeholder="Pá onde vamos" />
            </Campo>
            <Campo etiqueta="Cómo entrar (opcional)" htmlFor="radio-nota" ayuda="Por ejemplo: «Pide a Mariano que te añada» o el código del grupo.">
              <Textarea id="radio-nota" name="nota" maxLength={300} rows={2} defaultValue={bttalk?.nota ?? ""} />
            </Campo>
          </Formulario>
          <p className="mt-3 text-sm text-muted-foreground">
            BT Talk sigue con el móvil bloqueado y suena por el intercomunicador del casco. Si guardáis
            BT Talk, sustituye a la llamada de WhatsApp, y al revés.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        {radio ? (
          <>
            <Formulario accion={quitarRadio.bind(null, slug)} boton="Quitar la radio" variante="outline" />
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
