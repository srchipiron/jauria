import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { urlDeFoto } from "@/lib/fotos";
import { COLUMNAS_PREFERENCIAS, PREFERENCIAS_DE_PARTIDA, type Aviso, type PreferenciasAvisos } from "@/lib/avisos";
import { COLUMNAS_CLUB, ES_RUTA_DEL_CLUB, nombreVisible, type Club, type MiClub, type Genero, type Permiso, type TipoMoto } from "@/lib/tipos";

/**
 * Quién ha entrado. Con `getClaims` la firma de la sesión se comprueba aquí mismo (con las claves públicas del proyecto,
 * que se guardan) en vez de preguntar al servidor de cuentas en cada pantalla: un viaje menos por página. Si el
 * proyecto aún firma con la clave antigua, `getClaims` pregunta al servidor como antes.
 */
export const usuarioActual = cache(async (): Promise<{ id: string; email: string | undefined; laboratorio: boolean } | null> => {
  const supabase = await crearCliente();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  // `app_metadata` solo lo pone el servidor: el usuario no puede marcarse a sí mismo como de laboratorio.
  const laboratorio = (claims.app_metadata as { laboratorio?: boolean } | undefined)?.laboratorio === true;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined, laboratorio };
});

/** Clubes del usuario con su rol y permisos. Vacío si no hay sesión. */
export const misClubes = cache(async (): Promise<MiClub[]> => (await leerMisClubes()).clubes);

/** Lo mismo, diciendo si ha fallado: «no se ha podido mirar» no es «no está en ningún club». */
const leerMisClubes = cache(async (): Promise<{ clubes: MiClub[]; error: unknown }> => {
  if (!(await usuarioActual())) return { clubes: [], error: null };
  const supabase = await crearCliente();
  const { data, error } = await supabase.rpc("mis_clubes");
  // Tiene la verificación en dos pasos y aún no ha escrito el código (por si la sesión guardada no lo sabía todavía).
  if (error?.hint === "JAU157") redirect("/entrar/codigo");
  return { clubes: (data ?? []) as MiClub[], error };
});

/**
 * Sus clubes y grupos para cambiar de uno a otro (con el logo pequeño de cada uno), o `null` si solo está en uno: con
 * uno no hay a dónde cambiar.
 */
export const clubesParaCambiar = cache(async (): Promise<{ slug: string; nombre: string; color: string; logo: string | null }[] | null> => {
  const clubes = await misClubes();
  if (clubes.length < 2) return null;
  const supabase = await crearCliente();
  const { data } = await supabase
    .from("clubes")
    .select("id, logo_ruta")
    .in(
      "id",
      clubes.map((c) => c.club_id),
    );
  const logos = new Map((data ?? []).map((c) => [c.id as string, c.logo_ruta as string | null]));
  return clubes.map((c) => ({ slug: c.slug, nombre: c.nombre, color: c.color, logo: urlDeFoto(logos.get(c.club_id) ?? null, "pequena") }));
});

/**
 * Lo que ya sabemos de quien ha entrado, para no preguntárselo otra vez en los formularios de fuera (pedir unirse a
 * otro club, inscribirse en su salida abierta). `null` sin sesión. El teléfono es suyo: solo se le enseña a él.
 */
export type MisDatos = { nombre: string; email: string; telefono: string; moto: string; club: string };
export const misDatosParaRellenar = cache(async (): Promise<MisDatos | null> => {
  const yo = await usuarioActual();
  if (!yo) return null;
  const supabase = await crearCliente();
  const [{ data: perfil }, { data: reservado }, { data: motos }, clubes] = await Promise.all([
    supabase.from("perfiles").select("nombre").eq("id", yo.id).maybeSingle(),
    supabase.from("perfiles_reservados").select("telefono").eq("usuario_id", yo.id).maybeSingle(),
    supabase.from("motos").select("nombre").eq("usuario_id", yo.id).order("principal", { ascending: false }).order("creado_en").limit(1),
    misClubes(),
  ]);
  const nombre = ((perfil?.nombre as string | null) ?? "").trim();
  return {
    nombre,
    email: yo.email ?? "",
    telefono: (reservado?.telefono as string | null) ?? "",
    moto: (motos?.[0]?.nombre as string | null) ?? "",
    club: clubes[0]?.nombre ?? "",
  };
});

export const clubPorSlug = cache(async (slug: string): Promise<Club | null> => {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("clubes").select(COLUMNAS_CLUB).eq("slug", slug).maybeSingle();
  // Un fallo pasajero no es «este club no existe»: sale la pantalla de error, con su «Reintentar».
  if (error) throw error;
  return data as Club | null;
});

/** Lo que hay sin ver en un club y qué avisos quiere el usuario (todo encendido si no ha dicho nada). */
export async function misAvisos(clubId: string): Promise<{ avisos: Aviso[]; preferencias: PreferenciasAvisos; error: unknown }> {
  const supabase = await crearCliente();
  const [{ data: avisos, error: sinAvisos }, { data: preferencias, error: sinPreferencias }] = await Promise.all([
    supabase.rpc("mis_avisos", { p_club: clubId }),
    supabase.from("preferencias_avisos").select(COLUMNAS_PREFERENCIAS).maybeSingle(),
  ]);
  return {
    avisos: (avisos ?? []) as Aviso[],
    preferencias: (preferencias as PreferenciasAvisos | null) ?? PREFERENCIAS_DE_PARTIDA,
    error: sinAvisos ?? sinPreferencias,
  };
}

/** Cómo entra la administración de Jauría en un club que no es suyo: con todo (menos apuntarse a salidas). */
export function comoAdministracion(club: { id: string; slug: string; nombre: string; color: string }, esMiembro = false) {
  return {
    club_id: club.id,
    slug: club.slug,
    nombre: club.nombre,
    color: club.color,
    rol: "presidente" as const,
    cargo: "Administración de Jauría",
    permisos: ["club.administrar", "socios.gestionar", "noticias.publicar", "salidas.organizar", "privado.ver"] as Permiso[],
    // Si además es de este club, puede volver a verlo como es (botón «Verlo como soy»).
    esMiembro,
  };
}

/** Galleta del modo «arreglar»: el club en el que la administración de Jauría ha entrado a tocarlo todo. */
export const GALLETA_ARREGLAR = "jauria_arreglar";

/**
 * Con qué permisos ve el club: los de su papel (`mis_clubes`), o todos si es la administración de Jauría y ha entrado
 * a arreglar (desde su panel) o no es de este club. Dentro de un club donde es un miembro más, lo ve como es.
 */
export async function miClubEn(club: { id: string; slug: string; nombre: string; color: string }, clubes: MiClub[]) {
  const mio = clubes.find((c) => c.club_id === club.id);
  if (mio && (await cookies()).get(GALLETA_ARREGLAR)?.value !== club.id) return mio;
  if ((await usuarioActual()) && (await soyAdmin())) return comoAdministracion(club, Boolean(mio));
  return mio;
}

/** Para las pantallas privadas: exige sesión y pertenecer al club. */
export const exigirSocio = cache(async (slug: string) => {
  // A la vez, no una detrás de otra: cada consulta es un viaje a la base de datos.
  const [club, usuario] = await Promise.all([clubPorSlug(slug), usuarioActual()]);
  // Antes que «no existe»: sin sesión, un club privado tampoco se ve, y a los suyos se les diría que ya no está.
  if (!usuario) {
    const ruta = (await headers()).get("x-jauria-ruta") ?? "";
    const vuelta = ES_RUTA_DEL_CLUB.test(ruta) && ruta.startsWith(`/c/${slug}/`) ? `&siguiente=${encodeURIComponent(ruta)}` : "";
    redirect(`/entrar?club=${slug}${vuelta}`);
  }
  if (!club) notFound();
  const supabase = await crearCliente();
  const [{ clubes, error: sinClubes }, { data: perfil }] = await Promise.all([
    leerMisClubes(),
    supabase.from("perfiles").select("nombre, mote, moto, moto_tipo, foto_ruta, moto_foto_ruta, genero").eq("id", usuario.id).maybeSingle(),
  ]);
  // Si no se ha podido mirar, no se le echa a la web pública como si ya no fuera de aquí.
  if (sinClubes) throw sinClubes;
  // La administración de Jauría entra en cualquier club para arreglar cosas (la base de datos le da todos los permisos
  // menos apuntarse a salidas); en los suyos, solo si ha entrado a arreglar desde su panel.
  const miClub = await miClubEn(club, clubes);
  // Quien no es de aquí (o ha dejado de serlo con la app abierta) va a la web pública, con una explicación.
  if (!miClub) redirect(`/c/${slug}?fuera=1`);
  const puede = (permiso: Permiso) => miClub.permisos.includes(permiso);
  return {
    club,
    // Con cómo prefiere que le nombren, para que su papel salga en masculino o en femenino («Socia», «Presidenta»).
    miClub: { ...miClub, genero: ((perfil?.genero as Genero | null | undefined) ?? null) as Genero | null },
    usuario,
    // Cómo se le llama en la app: su mote si lo tiene.
    nombre: nombreVisible(perfil as { nombre?: string; mote?: string | null } | null, usuario.email ?? ""),
    // Para el saludo: el mote entero, o el primer nombre.
    saludo: ((perfil?.mote as string | null | undefined)?.trim() || String(perfil?.nombre ?? usuario.email ?? "").split(" ")[0]) ?? "",
    foto: (perfil?.foto_ruta as string | null | undefined) ?? null,
    fotoDeMoto: (perfil?.moto_foto_ruta as string | null | undefined) ?? null,
    tipoDeMoto: (perfil?.moto_tipo as TipoMoto | null | undefined) ?? null,
    // El nombre de su moto (lo da al crearse la cuenta o en Perfil).
    nombreDeMoto: ((perfil?.moto as string | null | undefined) ?? "").trim() || null,
    puede,
  };
});

/** Dirección con la que se está viendo la app («https://…»), para construir enlaces que se mandan fuera. */
export async function direccionDelSitio() {
  const cabeceras = await headers();
  // En los sitios publicados, la dirección fija (los enlaces de invitación no dependen de cabeceras que llegan de fuera).
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const sitio = cabeceras.get("x-forwarded-host") ?? cabeceras.get("host") ?? "localhost:3002";
  const protocolo = cabeceras.get("x-forwarded-proto") ?? (sitio.startsWith("localhost") || sitio.startsWith("127.") ? "http" : "https");
  return `${protocolo}://${sitio}`;
}

/** ¿Tiene algo que hacer en el panel de la junta? */
export function entraEnElPanel(miClub: MiClub) {
  return (["noticias.publicar", "salidas.organizar", "socios.gestionar"] as Permiso[]).some((p) => miClub.permisos.includes(p));
}

/** ¿Administra Jauría entera? Lo decide la base de datos (`private.administradores`). */
export const soyAdmin = cache(async () => {
  if (!(await usuarioActual())) return false;
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("soy_admin");
  return data === true;
});

/**
 * Si administra Jauría: null si no; «falta_verificar» si le falta el código del móvil; «ok» si puede.
 * Sirve para enseñarle el camino a la administración aunque todavía no haya hecho el segundo paso.
 */
export const estadoAdmin = cache(async (): Promise<"ok" | "falta_verificar" | null> => {
  if (!(await usuarioActual())) return null;
  const supabase = await crearCliente();
  const { data } = await supabase.rpc("estado_admin");
  return data === "ok" || data === "falta_verificar" ? data : null;
});

/** A quién he bloqueado (no se enseñan sus mensajes ni sus fotos). Una consulta por petición. */
export const misBloqueados = cache(async (): Promise<string[]> => {
  const supabase = await crearCliente();
  const { data } = await supabase.from("bloqueos").select("bloqueado_id");
  return (data ?? []).map((b) => b.bloqueado_id as string);
});
