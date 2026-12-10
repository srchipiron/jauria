import { MarcarAyudaLeida } from "@/components/primeros-pasos";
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
import { esClub, nombresDeRol, ORDEN_ROL, papelEnElClub, type Permiso, type Rol } from "@/lib/tipos";

/** Pantallas que solo tienen los clubes (no los grupos de amigos): sus preguntas no salen en la ayuda de un grupo. */
const SOLO_DE_CLUBES = ["/cuotas", "/cuentas", "/comercios", "/documentos", "/actas", "/junta/libro-socios", "/sede", "/nevera", "/material", "/normas", "/buzon"];

/**
 * Las preguntas de la ayuda están escritas para un club. En un grupo de amigos se dicen con sus palabras: miembros en
 * vez de socios, quien lo lleva en vez de la junta o el presidente, grupo en vez de club.
 */
const EN_GRUPO: [RegExp, string][] = [
  // Antes que «club» suelto: si no, sale «otro grupo o grupo» (auditoría del 10/12/2026).
  [/\b(nuestro|mi|vuestro) club o grupo\b/g, "$1 grupo"],
  [/(?<!Crea )\btu club o grupo\b/g, "tu grupo"],
  [/\botro club o grupo\b/g, "otro grupo o club"],
  [/\bla junta y los jefes de ruta\b/g, "quienes organizan"],
  [/\bLa junta y los jefes de ruta\b/g, "Quienes organizan"],
  [/\bjefes de ruta\b/g, "guías de ruta"],
  [/\bjefe de ruta\b/g, "guía de ruta"],
  [/\bla junta\b/g, "quien lleva el grupo"],
  [/\bLa junta\b/g, "Quien lleva el grupo"],
  [/«Junta»/g, "«Organizar»"],
  [/\bel presidente\b/g, "quien lleva el grupo"],
  [/\bpresidente\b/g, "quien lleva el grupo"],
  [/\bsocios\b/g, "miembros"],
  [/\bSocios\b/g, "Miembros"],
  [/\bsocio\b/g, "miembro"],
  // «clubes» se deja: «Liga de clubes», «rutas de otros clubes» y los precios hablan de clubes de verdad.
  // «club o grupo» que queda (el botón «Crea tu club o grupo», «el nombre del club o grupo» que invitas) se deja.
  [/(?<!grupo o )\bclub\b(?! o grupo)/g, "grupo"],
];
const paraGrupo = (texto: string) => EN_GRUPO.reduce((t, [antes, despues]) => t.replace(antes, despues), texto);

/**
 * Preguntas que en un grupo de amigos no valen tal cual (se buscan por su texto en `lib/ayuda.ts`):
 * `null` = no se enseña; si no, se cambia por lo que va aquí, ya dicho para un grupo.
 * En un grupo no hay rutas libres (lo que propone un miembro nace oficial), ni cuotas («al día»), ni simpatizantes, ni presidente.
 */
const EN_GRUPO_DISTINTAS: Record<string, { pregunta?: string; respuesta: string } | null> = {
  "¿Las rutas libres dan puntos?": null,
  "Soy simpatizante: ¿cómo paso a ser socio?": null,
  "Era simpatizante y me han hecho socio: ¿cómo me entero?": null,
  // Sede, nevera, normas, buzón y cuotas son cosa de clubes («Lo que usa el club» no sale en un grupo).
  "¿Cómo enciendo o apago cosas del club (sede, nevera, material, normas, buzón, cuotas)?": null,
  // Un grupo de amigos de hasta 15 no paga: sin precios de club ni «plan del grupo».
  "¿Cuánto cuesta Jauría?": {
    respuesta:
      "Para un grupo de amigos de hasta 15 personas, Jauría es gratis, también después de abril de 2027. Si el grupo crece mucho, quien lo lleva verá en «Organizar» qué le tocaría.",
  },
  "Estoy en varios clubes, ¿cómo cambio de uno a otro?": {
    pregunta: "Estoy en varios grupos o clubes, ¿cómo cambio de uno a otro?",
    respuesta: "Toca el nombre de arriba del todo (en el ordenador, el del menú de la izquierda): sale la lista de tus grupos y clubes y vas al que quieras de un toque. También desde «Perfil» → «Cambiar de club o grupo». Y en «Inicio» ves las próximas salidas de los demás.",
  },
  "¿Cómo veo las rutas de otros clubes?": {
    pregunta: "¿Cómo veo las rutas de otros clubes y grupos?",
    respuesta:
      "En «Salidas» → «Rutas abiertas» (también en la portada de Jauría) tienes en un mapa todas las salidas abiertas de los clubes y grupos de Jauría, y las filtras por provincia, tipo de moto y fecha. Para que las vuestras salgan ahí, márcalas como «abiertas» al crearlas.",
  },
  "¿Puedo salir como «Socia» o «Presidenta» en vez de «Socio» o «Presidente»?": {
    pregunta: "¿Puedo salir en femenino?",
    respuesta:
      "Sí. En Perfil, en «Lo que ven tus compañeros», elige «Cómo quieres que te nombremos»: «Masculino» o «Femenino». Si además estás en algún club, allí saldrás como «Socia», «Jefa de ruta»… Si no eliges nada, sale como hasta ahora.",
  },
  "¿Puedo proponer yo una ruta?": {
    respuesta:
      "Sí: en «Salidas» → «Proponer una salida». Sale como una salida más del grupo y la llevas tú: la puedes editar, cancelar y pasar lista. Quien organiza salidas también la puede cambiar o cancelar.",
  },
  "¿Cómo funciona el ranking?": {
    respuesta:
      "El ranking: puntos por salir a rodar, con una liga que empieza de cero cada año y tu rango de siempre. Lo que vale cada cosa está en el ranking → «Cómo se ganan puntos».",
  },
  "¿Para qué sirve el carné digital?": {
    respuesta:
      "Para demostrar que eres del grupo en un bar, un taller o una concentración. Enseña el QR: quien lo escanea ve tu nombre, tu foto y tu grupo. No enseña tu teléfono.",
  },
  "No me deja apuntarme a una salida": {
    respuesta:
      "Puede que esté completa, cancelada o que ya haya pasado. Algunas salidas son solo para ciertos tipos de moto: pon el tipo de la tuya en «Perfil».",
  },
  "¿Cómo me salgo del club o borro mi cuenta?": {
    pregunta: "¿Cómo me salgo del grupo o borro mi cuenta?",
    respuesta:
      "En «Perfil», abajo del todo: «Dejar el grupo» te saca de este grupo (y de las salidas que vienen) y «Borrar mi cuenta» lo borra todo, tus fotos incluidas, y no se puede deshacer. Si eres quien lleva el grupo, antes tienes que pasárselo a otro.",
  },
  "¿Hay un resumen del año para la asamblea?": {
    pregunta: "¿Hay un resumen del año?",
    respuesta:
      "Sí: «Resumen del año» (en el menú o en «Organizar»). Salidas, km, cuánta gente fue, gente nueva, noticias, fotos, la salida con más gente y el podio del ranking. Se puede imprimir o guardar en PDF.",
  },
};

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

// Lo mismo para un grupo de amigos: sin junta, presidente ni socios.
const ROLES_GRUPO: Record<Rol, { resumen: string; puede: string[] }> = {
  presidente: {
    resumen: "Lleva el grupo entero.",
    puede: ["Todo lo de quien ayuda a llevarlo", "Personalizar la web del grupo: logo, portada, color y textos", "Pasar a otro el papel de llevar el grupo"],
  },
  junta: {
    resumen: "Echa una mano a quien lleva el grupo.",
    puede: ["Invitar gente, cambiar roles y dar de baja", "Publicar, corregir y borrar noticias", "Crear y editar salidas", "Ver quién ha leído cada noticia", "Ver teléfonos y contactos de emergencia"],
  },
  jefe_ruta: {
    resumen: "Organiza las salidas.",
    puede: ["Crear, editar y cancelar salidas", "Pasar lista después de la salida", "Marcar el punto de encuentro y subir la ruta (GPX)", "Limitar una salida a ciertos tipos de moto", "Ver teléfonos y contactos de emergencia de quien va"],
  },
  socio: {
    resumen: "Uno más del grupo.",
    puede: ["Ver todas las noticias y salidas del grupo", "Apuntarse a las salidas y ver quién va", "Proponer sus propias salidas", "Ver el directorio, las fichas y el ranking"],
  },
  aspirante: {
    resumen: "Acaba de llegar.",
    puede: ["Lo mismo que un miembro"],
  },
  simpatizante: {
    resumen: "Amigo del grupo.",
    puede: ["Ver las noticias públicas y las salidas abiertas", "No ve el directorio ni se apunta desde la app"],
  },
};

function loMio(grupo: boolean): { permiso: Permiso; texto: string }[] {
  return [
    { permiso: "privado.ver", texto: grupo ? "Ver las noticias y salidas del grupo, el directorio y el ranking" : "Ver las noticias y salidas de socios, el directorio y el ranking" },
    { permiso: "salidas.apuntarse", texto: "Apuntarte a las salidas" },
    { permiso: "salidas.organizar", texto: "Crear, editar y cancelar salidas" },
    { permiso: "noticias.publicar", texto: "Publicar noticias y ver quién las ha leído" },
    { permiso: "socios.gestionar", texto: grupo ? "Invitar gente, cambiar roles y dar de baja" : "Invitar socios, cambiar roles y dar de baja" },
    { permiso: "club.administrar", texto: grupo ? "Personalizar la web del grupo" : "Personalizar la web del club" },
  ];
}

function consejos(grupo: boolean): { titulo: string; texto: string }[] {
  return [
    { titulo: "Instálala en el móvil", texto: "Va más rápido y la tienes a mano. En «Perfil» está el paso a paso para iPhone y Android." },
    {
      titulo: "Rellena tu perfil",
      texto: `Tu foto, tu moto y su tipo, y sobre todo tu contacto de emergencia: solo lo ven ${grupo ? "quienes organizan" : "la junta y los jefes de ruta"}, y es lo que hace falta si pasa algo en una salida.`,
    },
    { titulo: "Apúntate en cuanto sepas que vas", texto: "Quien organiza cuenta con los apuntados para reservar y para esperar en el punto de encuentro. Si al final no puedes, pulsa «Ya no voy»." },
    { titulo: "Mira el punto de encuentro en el mapa", texto: "En cada salida tienes botones para llegar con Google Maps, Waze o Apple Maps, y la ruta para descargarla en tu GPS." },
    { titulo: "Marca «Lo he leído»", texto: `Así ${grupo ? "quien publica" : "la junta"} sabe que el aviso te ha llegado y no tiene que perseguirte por WhatsApp.` },
    { titulo: "Ponte un mote si te llaman por él", texto: "Es lo que saldrá en las listas en vez de tu nombre." },
  ];
}

export default async function Ayuda({ params }: { params: Promise<{ club: string }> }) {
  const { club: slug } = await params;
  const [{ club, miClub }, aj] = await Promise.all([exigirSocio(slug), ajustesManada()]);
  const NOMBRE_ROL = nombresDeRol(club.tipo);
  const grupo = club.tipo === "grupo";
  const ROLES_TIPO = grupo ? ROLES_GRUPO : ROLES;
  const mios = loMio(grupo).filter(({ permiso }) => miClub.permisos.includes(permiso));

  return (
    <>
      <MarcarAyudaLeida slug={slug} />
      <Link href={`/c/${slug}/perfil`} className="-mb-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Perfil
      </Link>

      <div>
        <h1 className="titular text-3xl">Ayuda</h1>
        <p className="mt-2 text-muted-foreground">Busca tu duda, mira qué puede hacer cada uno en el {grupo ? "grupo" : "club"} y cómo sacarle partido a la app.</p>
      </div>
      <Link href={`/c/${slug}/guias`} className="flex items-center gap-3 border-y border-tono/10 py-3 hover:text-primary">
        <span className="text-3xl" aria-hidden="true">🎓</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Guías paso a paso</span>
          <span className="text-sm text-muted-foreground">Cómo se usa la app, poco a poco y con letra grande.</span>
        </span>
      </Link>

      <section aria-label="Preguntas frecuentes" data-pantalla-ancha>
        <BuscadorAyuda
          slug={slug}
          grupo={!esClub(club.tipo)}
          // En un grupo de amigos no hay cuotas, descuentos ni documentos: sus preguntas no se enseñan.
          preguntas={
            esClub(club.tipo)
              ? preguntasConAjustes(aj).filter((p) => !club.sin_cuotas || p.donde?.ruta !== "/cuotas")
              : preguntasConAjustes(aj)
                  .filter((p) => !SOLO_DE_CLUBES.some((r) => p.donde?.ruta === r) && EN_GRUPO_DISTINTAS[p.pregunta] !== null)
                  .map((p) => {
                    const distinta = EN_GRUPO_DISTINTAS[p.pregunta];
                    return {
                      ...p,
                      clave: p.pregunta,
                      pregunta: distinta?.pregunta ?? paraGrupo(p.pregunta),
                      respuesta: distinta?.respuesta ?? paraGrupo(p.respuesta),
                      // Desde mayo, la web, el directo y las inscripciones van con plan también en un grupo pequeño.
                      donde: p.donde ? { ...p.donde, texto: paraGrupo(p.donde.texto) } : undefined,
                    };
                  })
          }
        />
      </section>

      <section>
        <TituloSeccion>Tú, en este {grupo ? "grupo" : "club"}</TituloSeccion>
        <Card className="border-primary/40">
          <p className="flex flex-wrap items-center gap-2">
            Entras como <Badge>{papelEnElClub(miClub, club.tipo)}</Badge>
          </p>
          {mios.length ? (
            <ul className="mt-3 grid gap-2 xl:grid-cols-2">
              {mios.map(({ permiso, texto }) => (
                <li key={permiso} className="flex items-start gap-2">
                  <Check className="mt-1 size-4 shrink-0 text-primary" />
                  {texto}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-muted-foreground">Ves las noticias públicas y las salidas abiertas del {grupo ? "grupo" : "club"}. Si quieres apuntarte a las salidas, habla con {grupo ? "quien lo lleva" : "la junta"}.</p>
          )}
        </Card>
      </section>

      <section>
        <TituloSeccion>Qué hace cada rol</TituloSeccion>
        <div className="grid gap-3 xl:grid-cols-2">
          {ORDEN_ROL.map((rol) => (
            <Card key={rol} className={rol === miClub.rol ? "border-primary/40" : undefined}>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold">{NOMBRE_ROL[rol]}</span>
                {rol === miClub.rol ? <Badge>El tuyo</Badge> : null}
              </p>
              <p className="text-sm text-muted-foreground">{ROLES_TIPO[rol].resumen}</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {ROLES_TIPO[rol].puede.map((cosa) => (
                  <li key={cosa} className="flex items-start gap-2 text-foreground/90">
                    <Check className="mt-1 size-4 shrink-0 text-primary" />
                    {cosa}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Este es el reparto de partida. Tu {grupo ? "grupo" : "club"} puede haberlo ajustado; arriba tienes lo que puedes hacer tú.</p>
      </section>

      <section>
        <TituloSeccion>Para usarla bien</TituloSeccion>
        <ol className="grid gap-3 xl:grid-cols-2">
          {consejos(grupo).map(({ titulo, texto }, i) => (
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
