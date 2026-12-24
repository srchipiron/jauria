import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CircleCheck, Download, ExternalLink, Headphones, MessageCircle } from "lucide-react";
import { Formulario } from "@/components/formulario";
import { Pestanas } from "@/components/pestanas";
import { TituloSeccion } from "@/components/tarjetas";
import { Card } from "@/components/ui/card";
import { Campo, Input, Textarea } from "@/components/ui/input";
import { guardarBtTalk, guardarRadio, quitarRadio, usamosIntercom } from "@/lib/acciones-radio";
import { COLUMNAS_RADIO, leerRadio, mensajeInstalarBtTalk, nombreDeLaRadio } from "@/lib/radio";
import { enlaceWhatsApp } from "@/lib/formato";
import { direccionDelSitio, exigirSocio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { nombreVisible, palabras } from "@/lib/tipos";

export const metadata: Metadata = { title: "Hablar en ruta" };

// La radio del grupo en otra app: una llamada de WhatsApp (o un canal de Zello…) o un grupo de BT Talk, que siguen con
// el móvil bloqueado y suenan por el intercomunicador. Arriba, lo que hay puesto y cómo lo ven en la salida; después,
// elegir entre las dos (pestañas) con solo los pasos de la elegida.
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
  const intercom = radio?.app === "intercom";
  const porcentaje = lista.length ? Math.round((conBtTalk.length / lista.length) * 100) : 0;

  const pasoWhatsApp = (
    <section className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        <Paso n={1} titulo="Crea el enlace en WhatsApp">
          Abre WhatsApp, ve a la pestaña <strong>Llamadas</strong> y toca <strong>Crear enlace de llamada</strong>. Elige{" "}
          <strong>Voz</strong> y luego <strong>Copiar enlace</strong>.
        </Paso>
        <Paso n={2} titulo="Pégalo aquí y guarda">
          <Formulario accion={guardarRadio.bind(null, slug)} boton={enlace ? "Guardar el enlace nuevo" : "Guardar el enlace"} vaciar={false}>
            <Campo etiqueta="Enlace de la llamada" htmlFor="radio-enlace" ayuda="Empieza por https://call.whatsapp.com/…">
              <Input id="radio-enlace" name="enlace" type="url" inputMode="url" required maxLength={300} defaultValue={enlace ?? ""} placeholder="https://call.whatsapp.com/voice/…" />
            </Campo>
          </Formulario>
        </Paso>
        <Paso n={3} titulo="Listo para siempre">
          El enlace no caduca: vale para todas las salidas. El día de la ruta, cada uno toca el botón y entra en la llamada.
        </Paso>
      </ol>
      <p className="text-sm text-muted-foreground">
        ¿Preferís walkie-talkie? También vale un canal de <strong>Zello</strong> (pulsar para hablar), o un enlace de
        Telegram, Discord o Google Meet: se pega en el mismo sitio.
      </p>
    </section>
  );

  const pasoBtTalk = (
    <section id="bttalk" className="flex flex-col gap-4">
      <p className="text-muted-foreground">
        BT Talk no tiene enlace para entrar: cada uno se registra con su teléfono y tú los metes en el grupo desde los
        contactos de tu móvil. Lleva un rato la primera vez; aquí lo tienes paso a paso.
      </p>
      <ol className="flex flex-col gap-4">
        <Paso n={1} titulo="Que todos la instalen">
          <p>Manda al WhatsApp del {pal.club} las instrucciones: instalarla, registrarse y marcar «Tengo BT Talk» en su Perfil de Jauría.</p>
          <a
            href={enlaceWhatsApp(null, mensajeInstalarBtTalk(club.nombre, sitio, slug))}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 font-bold text-black hover:opacity-90"
          >
            <MessageCircle className="size-5" />
            Mandar las instrucciones por WhatsApp
          </a>
        </Paso>
        <Paso n={2} titulo={`Quién la tiene ya: ${conBtTalk.length} de ${lista.length}`}>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full bg-exito" style={{ width: `${porcentaje}%` }} />
          </div>
          {conBtTalk.length ? (
            <ul className="mt-3 flex flex-col">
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
            <p className="mt-2 text-sm text-muted-foreground">Todavía nadie ha marcado «Tengo BT Talk».</p>
          )}
          {sinBtTalk.length ? (
            <p className="mt-2 text-sm text-muted-foreground">
              <strong>Todavía no:</strong> {sinBtTalk.map((g) => nombreVisible(g)).join(", ")}.
            </p>
          ) : null}
        </Paso>
        <Paso n={3} titulo="Guarda sus teléfonos en tu móvil">
          <p>Un fichero con los contactos de quien tiene BT Talk. Ábrelo y elige «Importar» o «Guardar contactos»; si ya los tienes, el móvil los junta.</p>
          {conTelefono ? (
            <a
              href={`/c/${slug}/junta/radio/contactos`}
              download
              className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-input px-4 font-bold hover:bg-muted"
            >
              <Download className="size-5" />
              Descargar contactos ({conTelefono})
            </a>
          ) : (
            <p className="mt-2 text-sm text-amber-300">Saldrá aquí cuando alguien marque «Tengo BT Talk» con su teléfono puesto.</p>
          )}
        </Paso>
        <Paso n={4} titulo="Crea el grupo en BT Talk">
          Abre BT Talk, ve a los <strong>grupos</strong> y crea uno nuevo. Elige a los miembros entre tus contactos (solo
          salen los que tienen la app) y guarda. A cada uno le llega un aviso para entrar: tienen que aceptarlo.
        </Paso>
        <Paso n={5} titulo={bttalk ? "El grupo puesto en Jauría" : "Escribe aquí el nombre del grupo"}>
          <Formulario accion={guardarBtTalk.bind(null, slug)} boton="Guardar BT Talk" vaciar={false}>
            <Campo etiqueta="Nombre del grupo en BT Talk" htmlFor="radio-grupo">
              <Input id="radio-grupo" name="grupo" required maxLength={80} defaultValue={bttalk?.grupo ?? ""} placeholder={club.nombre.slice(0, 80)} />
            </Campo>
            <Campo etiqueta="Cómo entrar (opcional)" htmlFor="radio-nota" ayuda="Por ejemplo: «Si no te ha llegado la invitación, pídemela por el chat».">
              <Textarea id="radio-nota" name="nota" maxLength={300} rows={2} defaultValue={bttalk?.nota ?? ""} />
            </Campo>
          </Formulario>
        </Paso>
      </ol>
      <p className="text-sm text-muted-foreground">
        Cuando entre alguien nuevo: que marque «Tengo BT Talk», descargas otra vez los contactos y lo añades al grupo desde la app.
      </p>
    </section>
  );

  return (
    <>
      <Link href={`/c/${slug}/junta`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {esGrupo ? "Organizar el grupo" : "Panel de la junta"}
      </Link>

      <header>
        <h1 className="titular text-3xl">Hablar en ruta</h1>
        <p className="mt-1 text-muted-foreground">
          Para hablar todos en ruta, gratis, con el móvil en el bolsillo y por el intercomunicador del casco. Se pone una
          vez aquí y en cada salida sale un botón para entrar. Si ya os habláis con los intercomunicadores, no hace falta
          nada: díselo a Jauría con un toque.
        </p>
      </header>

      {/* Lo que hay ahora y cómo lo ven en la salida. */}
      <section className="flex flex-col gap-3">
        <TituloSeccion>Ahora mismo</TituloSeccion>
        {intercom ? (
          <Card className="flex flex-col gap-4">
            <p className="flex items-center gap-2 font-bold text-exito">
              <CircleCheck className="size-5 shrink-0" />
              Habláis con vuestros intercomunicadores
            </p>
            <p className="text-sm text-muted-foreground">
              No hace falta nada más: en las salidas no sale ningún botón para hablar ni los mensajes de voz de Jauría.
            </p>
            <Formulario accion={quitarRadio.bind(null, slug)} boton="Quitarlo" variante="outline" confirmar="¿Quitarlo? En las salidas volverán a salir los mensajes de voz de Jauría." />
          </Card>
        ) : radio ? (
          <Card className="flex flex-col gap-4">
            <p className="flex items-center gap-2 font-bold text-exito">
              <CircleCheck className="size-5 shrink-0" />
              Tenéis puesto: {nombreDeLaRadio(radio)}
              {bttalk ? `, grupo «${bttalk.grupo}»` : ""}
            </p>
            <div>
              <p className="rotulo text-muted-foreground">Así lo ven en cada salida</p>
              <div className="mt-2 flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-exito px-4 text-center font-black text-background" aria-hidden="true">
                <Headphones className="size-5 shrink-0" />
                {bttalk ? "Abrir BT Talk" : `Entrar en la llamada del ${pal.club}`}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Solo a quien va a la salida, desde 2 horas antes hasta que acaba. No sale en la web pública.
              </p>
            </div>
            {enlace ? (
              <a href={enlace} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 self-start font-semibold underline">
                <ExternalLink className="size-4" />
                Probar la llamada ahora
              </a>
            ) : null}
            <Formulario accion={quitarRadio.bind(null, slug)} boton="Quitarlo" variante="outline" confirmar="¿Quitarlo? En las salidas dejará de salir el botón." />
            <p className="text-sm text-muted-foreground">
              {enlace
                ? "Si el enlace ha llegado a quien no debía: crea otro en WhatsApp, pégalo abajo y borra el viejo desde «Llamadas»."
                : `Si alguien que ya no es del ${pal.club} sigue en BT Talk, sácalo desde la propia app.`}
            </p>
          </Card>
        ) : (
          <Card className="flex flex-col gap-3">
            <p className="font-semibold">Todavía no tenéis nada puesto.</p>
            <p className="text-sm text-muted-foreground">
              Mientras tanto, en las salidas solo hay mensajes de voz de Jauría (pulsar y hablar), que necesitan la pantalla
              encendida. Elige abajo cómo queréis hablar: en dos minutos está.
            </p>
          </Card>
        )}
      </section>

      {/* Quien ya se habla con los intercomunicadores emparejados no tiene que montar nada (pedido por el dueño, 15/12/2026). */}
      {intercom ? null : (
        <section className="flex flex-col gap-3">
          <TituloSeccion>¿Usáis intercomunicadores?</TituloSeccion>
          <Card className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Si os habláis con los intercomunicadores del casco (Cardo, Sena, Midland…) emparejados entre vosotros, no
              hace falta llamada ni app: toca aquí y en las salidas no saldrá nada de esto.
            </p>
            <Formulario accion={usamosIntercom.bind(null, slug)} boton="Usamos nuestros intercomunicadores" variante="outline" vaciar={false} />
          </Card>
        </section>
      )}

      {/* Cuál elegir: lo justo para decidir sin leer los pasos. */}
      <section className="flex flex-col gap-3">
        <TituloSeccion>{intercom ? "Si algún día queréis hablar con el móvil" : radio ? "Cambiar a la otra" : "Elige cómo con el móvil"}</TituloSeccion>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="flex flex-col gap-2">
            <p className="font-bold">WhatsApp</p>
            <p className="text-sm text-muted-foreground">Una llamada de grupo: habláis todos a la vez, como en una conversación.</p>
            <ul className="flex flex-col gap-1 text-sm">
              <li>✓ Ya lo tiene todo el mundo</li>
              <li>✓ Se monta en dos minutos</li>
              <li>✓ Hasta 32 personas</li>
            </ul>
          </Card>
          <Card className="flex flex-col gap-2">
            <p className="font-bold">BT Talk (Midland)</p>
            <p className="text-sm text-muted-foreground">Un walkie-talkie: se pulsa para hablar y no se pisan.</p>
            <ul className="flex flex-col gap-1 text-sm">
              <li>✓ Pensado para el casco</li>
              <li>– Cada uno la instala y se registra</li>
              <li>– Tú montas el grupo desde tus contactos</li>
            </ul>
          </Card>
        </div>
        <p className="text-sm text-muted-foreground">Si no lo tenéis claro, empezad con WhatsApp. Guardar una sustituye a la otra.</p>
      </section>

      <Pestanas
        etiqueta="Cómo hablar en ruta"
        inicial={bttalk ? "bttalk" : "whatsapp"}
        pestanas={[
          { id: "whatsapp", titulo: "Con WhatsApp", contenido: pasoWhatsApp },
          { id: "bttalk", titulo: "Con BT Talk", contenido: pasoBtTalk },
        ]}
      />

    </>
  );
}

function Paso({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-primary font-black text-primary">{n}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-bold leading-8">{titulo}</h3>
        <div className="text-[0.95rem] leading-relaxed text-foreground/90">{children}</div>
      </div>
    </li>
  );
}
