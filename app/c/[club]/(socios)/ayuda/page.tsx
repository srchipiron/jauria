import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { BuscadorAyuda } from "@/components/buscador-ayuda";
import { TituloSeccion } from "@/components/tarjetas";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ajustesManada } from "@/lib/ajustes-manada";
import { preguntasConAjustes } from "@/lib/ayuda";
import { exigirSocio } from "@/lib/sesion";
import { nombresDeRol, ORDEN_ROL, type Permiso, type Rol } from "@/lib/tipos";

export const metadata: Metadata = { title: "Ayuda" };

// Lo que hace cada rol con el reparto de partida. Cada club puede tener el suyo, así que arriba se enseña
// también lo que de verdad puede hacer quien mira, sacado de sus permisos.
const ROLES: Record<Rol, { resumen: string; puede: string[] }> = {
  presidente: {
    resumen: "Lleva el club entero.",
    puede: ["Todo lo de la junta", "Personalizar la web del club: logo, portada, color y textos", "Dar o quitar el cargo de presidente"],
  },
  junta: {
    resumen: "Secretaría, tesorería y vocales.",
    puede: ["Invitar socios, cambiar roles y dar de baja", "Publicar, corregir y borrar noticias", "Crear y editar salidas", "Ver quién ha leído cada noticia", "Ver teléfonos y contactos de emergencia"],
  },
  jefe_ruta: {
    resumen: "Organiza las salidas.",
    puede: ["Crear, editar y cancelar salidas", "Pasar lista después de la salida", "Marcar el punto de encuentro y subir la ruta (GPX)", "Limitar una salida a ciertos tipos de moto", "Ver teléfonos y contactos de emergencia de quien va"],
  },
  socio: {
    resumen: "Miembro de pleno derecho.",
    puede: ["Ver todas las noticias y salidas del club", "Apuntarse a las salidas y ver quién va", "Ver el directorio, las fichas y el ranking"],
  },
  aspirante: {
    resumen: "Socio a prueba.",
    puede: ["Lo mismo que un socio mientras dura la prueba"],
  },
  simpatizante: {
    resumen: "Amigo del club.",
    puede: ["Ver las noticias públicas y las salidas abiertas", "No ve el directorio ni se apunta desde la app"],
  },
};

const LO_MIO: { permiso: Permiso; texto: string }[] = [
  { permiso: "privado.ver", texto: "Ver las noticias y salidas de socios, el directorio y el ranking" },
  { permiso: "salidas.apuntarse", texto: "Apuntarte a las salidas" },
  { permiso: "salidas.organizar", texto: "Crear, editar y cancelar salidas" },
  { permiso: "noticias.publicar", texto: "Publicar noticias y ver quién las ha leído" },
  { permiso: "socios.gestionar", texto: "Invitar socios, cambiar roles y dar de baja" },
  { permiso: "club.administrar", texto: "Personalizar la web del club" },
];

const CONSEJOS: { titulo: string; texto: string }[] = [
  { titulo: "Instálala en el móvil", texto: "Va más rápido y la tienes a mano. En «Perfil» está el paso a paso para iPhone y Android." },
  { titulo: "Rellena tu perfil", texto: "Tu foto, tu moto y su tipo, y sobre todo tu contacto de emergencia: solo lo ven la junta y los jefes de ruta, y es lo que hace falta si pasa algo en una salida." },
  { titulo: "Apúntate en cuanto sepas que vas", texto: "Quien organiza cuenta con los apuntados para reservar y para esperar en el punto de encuentro. Si al final no puedes, pulsa «Ya no voy»." },
  { titulo: "Mira el punto de encuentro en el mapa", texto: "En cada salida tienes botones para llegar con Google Maps, Waze o Apple Maps, y la ruta para descargarla en tu GPS." },
  { titulo: "Marca «Lo he leído»", texto: "Así la junta sabe que el aviso te ha llegado y no tiene que perseguirte por WhatsApp." },
  { titulo: "Ponte un mote si te llaman por él", texto: "Es lo que saldrá en las listas en vez de tu nombre." },
];

export default async function Ayuda({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, miClub }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const mios = LO_MIO.filter(({ permiso }) => miClub.permisos.includes(permiso));

  return (
    <>
      <Link href={`/c/${slug}/perfil`} className="-mb-4 inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Perfil
      </Link>

      <div>
        <h1 className="titular text-3xl">Ayuda</h1>
        <p className="mt-2 text-muted-foreground">Busca tu duda, mira qué puede hacer cada uno en el club y cómo sacarle partido a la app.</p>
      </div>

      <section aria-label="Preguntas frecuentes">
        <BuscadorAyuda slug={slug} preguntas={preguntasConAjustes(aj)} />
      </section>

      <section>
        <TituloSeccion>Tú, en este club</TituloSeccion>
        <Card className="border-primary/40">
          <p className="flex flex-wrap items-center gap-2">
            Entras como <Badge>{miClub.cargo ?? NOMBRE_ROL[miClub.rol]}</Badge>
          </p>
          {mios.length ? (
            <ul className="mt-3 flex flex-col gap-2">
              {mios.map(({ permiso, texto }) => (
                <li key={permiso} className="flex items-start gap-2">
                  <Check className="mt-1 size-4 shrink-0 text-primary" />
                  {texto}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-muted-foreground">Ves las noticias públicas y las salidas abiertas del club. Si quieres apuntarte a las salidas, habla con la junta.</p>
          )}
        </Card>
      </section>

      <section>
        <TituloSeccion>Qué hace cada rol</TituloSeccion>
        <div className="flex flex-col gap-3">
          {ORDEN_ROL.map((rol) => (
            <Card key={rol} className={rol === miClub.rol ? "border-primary/40" : undefined}>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold">{NOMBRE_ROL[rol]}</span>
                {rol === miClub.rol ? <Badge>El tuyo</Badge> : null}
              </p>
              <p className="text-sm text-muted-foreground">{ROLES[rol].resumen}</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {ROLES[rol].puede.map((cosa) => (
                  <li key={cosa} className="flex items-start gap-2 text-foreground/90">
                    <Check className="mt-1 size-4 shrink-0 text-primary" />
                    {cosa}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Este es el reparto de partida. Tu club puede haberlo ajustado; arriba tienes lo que puedes hacer tú.</p>
      </section>

      <section>
        <TituloSeccion>Para usarla bien</TituloSeccion>
        <ol className="flex flex-col gap-3">
          {CONSEJOS.map(({ titulo, texto }, i) => (
            <li key={titulo}>
              <Card className="flex gap-3">
                <span className="brillo flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-extrabold text-primary-foreground">{i + 1}</span>
                <span>
                  <span className="block font-bold">{titulo}</span>
                  <span className="text-muted-foreground">{texto}</span>
                </span>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
