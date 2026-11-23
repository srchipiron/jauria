// Novedades de Jauría, de la más reciente a la más antigua. Es lo que se enseña en /novedades.
// Al cerrar cada tanda de cambios: añadir aquí una entrada (en lenguaje llano, pensando en quien usa la app)
// y poner el mismo número en `version` de package.json. El primer elemento es la versión que se enseña al pie.

export type Novedad = {
  version: string;
  /** Día en que se cerró, AAAA-MM-DD. */
  fecha: string;
  titulo: string;
  cambios: string[];
};

export const NOVEDADES: Novedad[] = [
  {
    version: "0.6.0",
    fecha: "2026-11-23",
    titulo: "Mote, firmas y ranking",
    cambios: [
      "Puedes ponerte un mote: es lo que sale en las listas y en «quién va» en vez de tu nombre.",
      "Cada noticia dice quién la publicó y quién la modificó por última vez.",
      "Ranking del club: quién va más a las salidas, con puntos por salida y por kilómetros.",
    ],
  },
  {
    version: "0.5.0",
    fecha: "2026-11-23",
    titulo: "Tipos de moto",
    cambios: [
      "Cada socio dice de qué tipo es su moto (trail, naked, deportiva, custom, turismo, scooter, enduro, clásica…), con su dibujo.",
      "Una salida puede ser solo para ciertos tipos de moto: las demás no se pueden apuntar.",
      "Al pie de cada pantalla sale la versión de la app y esta página de novedades.",
    ],
  },
  {
    version: "0.4.0",
    fecha: "2026-11-23",
    titulo: "Tu foto y la de tu moto",
    cambios: [
      "Desde «Perfil» puedes subir tu foto y la de tu moto.",
      "Tu cara sale junto a tu nombre en el directorio, en «quién va» y en la cabecera; la moto, en grande en tu ficha.",
    ],
  },
  {
    version: "0.3.0",
    fecha: "2026-11-23",
    titulo: "La web del club a su gusto y noticias con fotos",
    cambios: [
      "El club personaliza su portada: logo, foto grande, color, textos, contacto y redes.",
      "Noticias con hasta 6 fotos, que se pueden fijar arriba, corregir y borrar.",
      "«Lo he leído» en cada noticia: tú marcas las que has visto y la junta ve a quién le ha llegado el aviso.",
      "Las fotos se reducen solas al subirlas para que carguen rápido y no ocupen de más.",
    ],
  },
  {
    version: "0.2.0",
    fecha: "2026-11-23",
    titulo: "Socios, fichas y rutas en el mapa",
    cambios: [
      "Alta de socios por invitación: la junta pasa un enlace o enseña un código QR y cada uno se crea su cuenta.",
      "Directorio de socios, ficha de cada uno y «Mi perfil», con teléfono y contacto de emergencia reservados.",
      "Las salidas se pueden editar y cancelar.",
      "Punto de encuentro y ruta en el mapa, con importación de GPX y enlaces para llegar con Google Maps, Waze o Apple Maps.",
    ],
  },
  {
    version: "0.1.0",
    fecha: "2026-11-23",
    titulo: "Primera versión",
    cambios: [
      "Web pública del club con noticias, próximas salidas abiertas y «quiero unirme».",
      "Entrada de socios, inicio con la próxima salida y las últimas noticias, y «me apunto».",
      "Panel de la junta para publicar noticias y crear salidas.",
      "Se puede instalar en el móvil como una app.",
    ],
  },
];

export const VERSION = NOVEDADES[0]!.version;

export type Entorno = "local" | "pruebas" | "real";

/**
 * En qué sitio se está viendo la app: el ordenador de desarrollo, el sitio de pruebas o el real.
 * Manda la variable `NEXT_PUBLIC_ENTORNO` si está puesta. Si no, se deduce: con la base de datos local es «local»,
 * y cualquier otro caso se da por «pruebas» (el sitio real tiene que decirlo expresamente).
 */
export function entorno(): Entorno {
  const dicho = process.env.NEXT_PUBLIC_ENTORNO;
  if (dicho === "local" || dicho === "pruebas" || dicho === "real") return dicho;
  return /127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "") ? "local" : "pruebas";
}

export const NOMBRE_ENTORNO: Record<Entorno, string> = { local: "desarrollo", pruebas: "pruebas", real: "final" };

/** Los 7 primeros caracteres del commit publicado, si el alojamiento lo dice. */
export const COMMIT = (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || null;
