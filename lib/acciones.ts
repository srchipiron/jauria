"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio, formaDeLaClaveDeServicio } from "@/lib/supabase/servicio";
import { mensajeDeError } from "@/lib/errores";
import { fechaLocalAIso } from "@/lib/formato";
import { ficherosDe, MAXIMO_DE_FOTOS } from "@/lib/fotos";
import { borrarFotos, carpetaDeUsuario, subirFotos } from "@/lib/fotos-servidor";
import { leerRuta, type Punto } from "@/lib/gpx";
import { DIFICULTADES, TIPOS_DE_MOTO, type EstadoAccion, type MiClub } from "@/lib/tipos";
import { ES_UUID } from "@/lib/tipos";

// La interfaz solo avisa rápido de lo evidente; quien manda es la base de datos (RLS y disparadores).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const textoONada = (datos: FormData, campo: string) => texto(datos, campo) || null;

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

export async function entrar(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const email = texto(datos, "email");
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!email || !contrasena) return { error: "Escribe tu email y tu contraseña." };

  const supabase = await crearCliente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (error) return { error: "Email o contraseña incorrectos." };

  const { data } = await supabase.rpc("mis_clubes");
  const clubes = (data ?? []) as MiClub[];
  const pedido = texto(datos, "club");
  const destino = clubes.find((c) => c.slug === pedido) ?? clubes[0];
  if (!destino) {
    // Quien administra Jauría puede no ser de ningún club.
    const { data: admin } = await supabase.rpc("estado_admin");
    if (admin) redirect("/admin");
    await supabase.auth.signOut();
    return { error: "Tu cuenta todavía no pertenece a ningún club. Habla con la junta del tuyo." };
  }
  redirect(`/c/${destino.slug}/inicio`);
}

export async function salir() {
  const supabase = await crearCliente();
  await supabase.auth.signOut();
  redirect("/");
}

export async function apuntarse(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("asistencias").insert({ salida_id: salidaId });
  // Ya estaba apuntado (doble toque): se da por bueno.
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Apuntado. ¡Nos vemos en la salida!" };
}

export async function desapuntarse(slug: string, salidaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { error } = await supabase.from("asistencias").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Hecho: ya no estás en la lista." };
}

export async function publicarNoticia(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "cuerpo");
  const visibilidad = texto(datos, "visibilidad") === "publica" ? "publica" : "socios";
  if (!titulo || !cuerpo) return { error: "Pon un título y el texto de la noticia." };

  const ficheros = ficherosDe(datos, "fotos");
  if (ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos por noticia.` };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const subidas = await subirFotos(supabase, clubId, ficheros);
  if ("error" in subidas) return { error: subidas.error };
  const { error } = await supabase
    .from("noticias")
    .insert({ club_id: clubId, titulo, cuerpo, visibilidad, fotos: subidas.rutas, fijada: datos.get("fijada") === "on" });
  if (error) {
    await borrarFotos(supabase, subidas.rutas);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: visibilidad === "publica" ? "Noticia publicada. Ya sale en la web del club." : "Noticia publicada para los socios." };
}

/** «Lo he leído»: el socio deja constancia de que ha visto la noticia. */
export async function marcarLeida(slug: string, noticiaId: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("noticias_leidas").insert({ noticia_id: noticiaId });
  // Ya estaba marcada (doble toque): se da por bueno.
  if (error && error.code !== "23505") return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Marcada como leída." };
}

export async function guardarNoticia(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const titulo = texto(datos, "titulo");
  const cuerpo = texto(datos, "cuerpo");
  const visibilidad = texto(datos, "visibilidad") === "publica" ? "publica" : "socios";
  if (!titulo || !cuerpo) return { error: "Pon un título y el texto de la noticia." };

  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("noticias").select("club_id, fotos").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra la noticia." };
  const antes = (actual.fotos as string[]) ?? [];

  // Se quedan las que no se han quitado en el formulario (solo valen las que ya eran de esta noticia) y se añaden las nuevas.
  const pedidas = datos.getAll("fotos_conservar").map(String);
  const conservadas = antes.filter((ruta) => pedidas.includes(ruta));
  const ficheros = ficherosDe(datos, "fotos");
  if (conservadas.length + ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos por noticia.` };
  const subidas = await subirFotos(supabase, actual.club_id as string, ficheros);
  if ("error" in subidas) return { error: subidas.error };

  const { data, error } = await supabase
    .from("noticias")
    .update({ titulo, cuerpo, visibilidad, fijada: datos.get("fijada") === "on", fotos: [...conservadas, ...subidas.rutas] })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, subidas.rutas);
    return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar esta noticia." };
  }
  await borrarFotos(supabase, antes.filter((ruta) => !conservadas.includes(ruta)));
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/noticias/${id}`);
}

export async function borrarNoticia(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("noticias").delete().eq("id", id).select("fotos");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para borrar esta noticia." };
  await borrarFotos(supabase, (data[0]!.fotos as string[]) ?? []);
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/junta#noticias`);
}

// ---------------------------------------------------------------------------------------------
// Web del club
// ---------------------------------------------------------------------------------------------

const ES_COLOR = /^#[0-9a-fA-F]{6}$/;
const ES_HTTPS = /^https:\/\/\S+$/;

/** Quien administra el club personaliza su portada: textos, color, logo, foto grande y contacto. */
export async function guardarWebDelClub(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  if (!nombre) return { error: "El club tiene que tener nombre." };
  const elegido = texto(datos, "color");
  const color = elegido === "otro" ? texto(datos, "color_otro") : elegido;
  if (!ES_COLOR.test(color)) return { error: "Elige un color para el club." };
  const fundado = texto(datos, "fundado_en");
  if (fundado && !/^(19|20)\d\d$/.test(fundado)) return { error: "El año de fundación tiene que ser un año, como 2009." };

  const enlaces: Record<string, string | null> = {};
  for (const [campo, etiqueta] of [["enlace_instagram", "Instagram"], ["enlace_facebook", "Facebook"], ["enlace_web", "la web"]] as const) {
    let valor = texto(datos, campo);
    // Lo normal es pegarlo sin el «https://»: se lo ponemos.
    if (valor && !/^https?:\/\//i.test(valor)) valor = `https://${valor}`;
    valor = valor.replace(/^http:\/\//i, "https://");
    if (valor && !ES_HTTPS.test(valor)) return { error: `El enlace de ${etiqueta} no parece correcto.` };
    enlaces[campo] = valor || null;
  }
  const email = texto(datos, "email_contacto").toLowerCase();
  if (email && !ES_EMAIL.test(email)) return { error: "El email de contacto no parece correcto." };

  const supabase = await crearCliente();
  const { data: club } = await supabase.from("clubes").select("id, logo_ruta, portada_ruta").eq("slug", slug).maybeSingle();
  if (!club) return { error: "No se encuentra el club." };

  // Logo y foto de portada: una nueva sustituye a la anterior; si se ha quitado en el formulario, se queda sin ella.
  const imagenes: Record<string, string | null> = {};
  const sobran: string[] = [];
  const nuevas: string[] = [];
  for (const campo of ["logo", "portada"] as const) {
    const anterior = club[`${campo}_ruta`] as string | null;
    const [fichero] = ficherosDe(datos, campo);
    if (fichero) {
      const subida = await subirFotos(supabase, club.id as string, [fichero], campo);
      if ("error" in subida) {
        await borrarFotos(supabase, nuevas);
        return { error: subida.error };
      }
      imagenes[`${campo}_ruta`] = subida.rutas[0]!;
      nuevas.push(subida.rutas[0]!);
      if (anterior) sobran.push(anterior);
    } else if (anterior && !datos.getAll(`${campo}_conservar`).includes(anterior)) {
      imagenes[`${campo}_ruta`] = null;
      sobran.push(anterior);
    }
  }

  const { data, error } = await supabase
    .from("clubes")
    .update({
      nombre,
      lema: textoONada(datos, "lema"),
      descripcion: textoONada(datos, "descripcion"),
      localidad: textoONada(datos, "localidad"),
      provincia: textoONada(datos, "provincia"),
      fundado_en: fundado ? Number(fundado) : null,
      color,
      email_contacto: email || null,
      telefono_contacto: textoONada(datos, "telefono_contacto"),
      ...enlaces,
      ...imagenes,
    })
    .eq("id", club.id)
    .select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, nuevas);
    return { error: error ? mensajeDeError(error) : "Solo quien administra el club puede cambiar su web." };
  }
  await borrarFotos(supabase, sobran);
  revalidatePath(`/c/${slug}`, "layout");
  revalidatePath("/");
  return { ok: "Guardado. Ya se ve en la web del club." };
}

/** Lee y repasa los campos del formulario de una salida (el de crear y el de editar son el mismo). */
function leerSalida(datos: FormData) {
  const titulo = texto(datos, "titulo");
  const punto = texto(datos, "punto_encuentro");
  const fecha = fechaLocalAIso(texto(datos, "fecha"));
  const plazasTexto = texto(datos, "plazas");
  const plazas = plazasTexto ? Number(plazasTexto) : null;
  if (!titulo || !punto) return { error: "Pon un título y el punto de encuentro." };
  if (!fecha) return { error: "Elige el día y la hora de la salida." };
  if (plazas !== null && (!Number.isInteger(plazas) || plazas < 1)) return { error: "Las plazas tienen que ser un número (o déjalo vacío si no hay límite)." };
  const tipos_moto = datos.getAll("tipos_moto").map(String).filter((t) => TIPOS_DE_MOTO.some((x) => x.tipo === t));
  const campos = { titulo, punto_encuentro: punto, fecha, plazas, descripcion: textoONada(datos, "descripcion"), abierta: datos.get("abierta") === "on", tipos_moto };
  // El bloque del mapa solo va en el formulario de editar.
  if (!datos.has("con_mapa")) return { campos };

  const lat = texto(datos, "encuentro_lat");
  const lon = texto(datos, "encuentro_lon");
  const enlace = texto(datos, "ruta_enlace");
  const rutaTexto = texto(datos, "ruta");
  let ruta: Punto[] | null = null;
  if (rutaTexto) {
    try {
      ruta = leerRuta(JSON.parse(rutaTexto));
    } catch {
      ruta = null;
    }
    if (!ruta) return { error: "La ruta no se ha leído bien. Vuelve a importar el GPX." };
  }
  if (enlace && !/^https:\/\/\S+$/.test(enlace)) return { error: "El enlace a la ruta tiene que empezar por https://" };
  return {
    campos: {
      ...campos,
      encuentro_lat: lat && lon ? Number(lat) : null,
      encuentro_lon: lat && lon ? Number(lon) : null,
      ruta,
      ruta_nombre: ruta ? textoONada(datos, "ruta_nombre") : null,
      ruta_enlace: enlace || null,
      comida: textoONada(datos, "comida"),
      precio: textoONada(datos, "precio"),
      repostaje: textoONada(datos, "repostaje"),
      vuelta: textoONada(datos, "vuelta"),
      llevar: textoONada(datos, "llevar"),
      dificultad: DIFICULTADES.find((d) => d.valor === texto(datos, "dificultad"))?.valor ?? null,
    },
  };
}

export async function crearSalida(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };
  if (new Date(leido.campos.fecha) < new Date()) return { error: "Esa fecha ya ha pasado. Revisa el día y el año." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase.from("salidas").insert({ club_id: clubId, ...leido.campos }).select("id").single();
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  // A la pantalla de editar, por si quiere marcar el punto en el mapa o subir la ruta.
  redirect(`/c/${slug}/salidas/${data.id as string}/editar?nueva=1`);
}

export async function guardarSalida(slug: string, id: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const leido = leerSalida(datos);
  if ("error" in leido) return { error: leido.error };

  const supabase = await crearCliente();
  const { data: actual } = await supabase.from("salidas").select("club_id, cartel_ruta").eq("id", id).maybeSingle();
  if (!actual) return { error: "No se encuentra la salida." };

  // Cartel: uno nuevo sustituye al anterior; si se ha quitado en el formulario, la salida se queda sin él.
  const anterior = (actual.cartel_ruta as string | null) ?? null;
  const cartel: { cartel_ruta?: string | null } = {};
  let nuevo: string | null = null;
  const [fichero] = ficherosDe(datos, "cartel");
  if (fichero) {
    const subida = await subirFotos(supabase, actual.club_id as string, [fichero], "cartel", "cartel.");
    if ("error" in subida) return { error: subida.error };
    nuevo = subida.rutas[0]!;
    cartel.cartel_ruta = nuevo;
  } else if (anterior && !datos.getAll("cartel_conservar").includes(anterior)) {
    cartel.cartel_ruta = null;
  }

  const { data, error } = await supabase.from("salidas").update({ ...leido.campos, ...cartel }).eq("id", id).select("id");
  if (error || !data?.length) {
    await borrarFotos(supabase, [nuevo]);
    return { error: error ? mensajeDeError(error) : "No tienes permiso para cambiar esta salida." };
  }
  if (anterior && "cartel_ruta" in cartel) await borrarFotos(supabase, [anterior]);
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/salidas/${id}`);
}

/** Cancelar una salida (o volver a ponerla en pie). Los apuntados se conservan. */
export async function cambiarEstadoDeSalida(slug: string, id: string, estado: "programada" | "cancelada", _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salidas").update({ estado }).eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar esta salida." };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/salidas/${id}`);
}

// ---------------------------------------------------------------------------------------------
// Fichas de socios
// ---------------------------------------------------------------------------------------------

/** Cada socio guarda su perfil: lo que ven los compañeros y lo reservado (teléfono y contacto de emergencia). */
export async function guardarMiPerfil(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  if (!nombre) return { error: "El nombre no puede quedar vacío." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };

  // Foto del socio y de su moto: una nueva sustituye a la anterior; si se ha quitado en el formulario, se queda sin ella.
  const { data: actual } = await supabase.from("perfiles").select("foto_ruta, moto_foto_ruta").eq("id", sesion.user.id).maybeSingle();
  const imagenes: Record<string, string | null> = {};
  const sobran: string[] = [];
  const nuevas: string[] = [];
  for (const [campo, columna, clase] of [["foto", "foto_ruta", "cara"], ["moto_foto", "moto_foto_ruta", "moto"]] as const) {
    const anterior = (actual?.[columna] as string | null | undefined) ?? null;
    const [fichero] = ficherosDe(datos, campo);
    if (fichero) {
      // La anterior se borra solo cuando la nueva ya está guardada: si algo falla, el perfil no se queda sin foto.
      const subida = await subirFotos(supabase, carpetaDeUsuario(sesion.user.id), [fichero], clase);
      if ("error" in subida) {
        await borrarFotos(supabase, nuevas);
        return { error: subida.error };
      }
      imagenes[columna] = subida.rutas[0]!;
      nuevas.push(subida.rutas[0]!);
      if (anterior) sobran.push(anterior);
    } else if (anterior && !datos.getAll(`${campo}_conservar`).includes(anterior)) {
      imagenes[columna] = null;
      sobran.push(anterior);
    }
  }

  const { error: alGuardar } = await supabase
    .from("perfiles")
    .update({
      nombre,
      mote: textoONada(datos, "mote"),
      moto: textoONada(datos, "moto"),
      moto_tipo: TIPOS_DE_MOTO.some((x) => x.tipo === texto(datos, "moto_tipo")) ? texto(datos, "moto_tipo") : null,
      localidad: textoONada(datos, "localidad"),
      sobre_mi: textoONada(datos, "sobre_mi"),
      ...imagenes,
    })
    .eq("id", sesion.user.id);
  if (alGuardar) {
    await borrarFotos(supabase, nuevas);
    return { error: mensajeDeError(alGuardar) };
  }
  await borrarFotos(supabase, sobran);

  const { error: alGuardarReservado } = await supabase.from("perfiles_reservados").upsert({
    usuario_id: sesion.user.id,
    telefono: textoONada(datos, "telefono"),
    telefono_visible: datos.get("telefono_visible") === "on",
    emergencia_nombre: textoONada(datos, "emergencia_nombre"),
    emergencia_telefono: textoONada(datos, "emergencia_telefono"),
  });
  if (alGuardarReservado) return { error: mensajeDeError(alGuardarReservado) };

  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Perfil guardado." };
}

const ROLES = ["presidente", "junta", "jefe_ruta", "socio", "aspirante", "simpatizante"];

export async function cambiarRol(slug: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const rol = texto(datos, "rol");
  if (!ROLES.includes(rol)) return { error: "Elige un rol." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("miembros")
    .update({ rol, cargo: textoONada(datos, "cargo") })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para cambiar el rol de este socio." };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Rol cambiado." };
}

/** Baja del club: deja de ver lo interno. Su cuenta sigue existiendo; para volver, se le invita de nuevo. */
export async function darDeBaja(slug: string, usuarioId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (datos.get("seguro") !== "on") return { error: "Marca la casilla para confirmar." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("miembros")
    .update({ activo: false })
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .select("usuario_id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No tienes permiso para dar de baja a este socio." };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/socios`);
}

// ---------------------------------------------------------------------------------------------
// Alta de socios por invitación
// ---------------------------------------------------------------------------------------------

const ROLES_INVITABLES = ["socio", "aspirante", "simpatizante", "jefe_ruta", "junta"];
const ES_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** La junta crea una invitación y pasa a la pantalla donde está el enlace y el QR. */
export async function crearInvitacion(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email").toLowerCase() || null;
  const rol = ROLES_INVITABLES.includes(texto(datos, "rol")) ? texto(datos, "rol") : "socio";
  const solicitud = texto(datos, "solicitud");
  if (!nombre) return { error: "Pon el nombre de la persona a la que invitas." };
  if (email && !ES_EMAIL.test(email)) return { error: "Ese email no parece correcto. Puedes dejarlo vacío." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { data, error } = await supabase
    .from("invitaciones")
    .insert({ club_id: clubId, nombre, email, rol, cargo: textoONada(datos, "cargo"), solicitud_id: ES_UUID.test(solicitud) ? solicitud : null })
    .select("id")
    .single();
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  redirect(`/c/${slug}/junta/invitacion/${data.id as string}`);
}

export async function anularInvitacion(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("invitaciones").update({ estado: "anulada" }).eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Invitación anulada: ese enlace ya no sirve." };
}

export async function descartarSolicitud(slug: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { error } = await supabase.from("solicitudes").update({ estado: "rechazada" }).eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Solicitud descartada." };
}

/** Quien ya tiene cuenta en Jauría (por otro club) acepta la invitación con ella. */
export async function unirmeConMiCuenta(token: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data: slug, error } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

/** La persona invitada se crea su cuenta y entra en el club. */
export async function registrarmeConInvitacion(token: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email").toLowerCase();
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!nombre) return { error: "Dinos cómo te llamas." };
  if (!ES_EMAIL.test(email)) return { error: "Escribe un email válido: será tu usuario para entrar." };
  if (contrasena.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres." };

  const supabase = await crearCliente();
  const { data: filas } = await supabase.rpc("invitacion_ver", { p_token: token });
  const invitacion = (filas as { valida: boolean; email: string | null }[] | null)?.[0];
  if (invitacion?.valida && invitacion.email && invitacion.email.toLowerCase() !== email) {
    return { error: "Esta invitación es para otro email. Usa el que te dio la junta o pídele otra invitación." };
  }
  if (!invitacion?.valida) return { error: "La invitación ya no es válida: está usada, anulada o caducada. Pide otra a la junta." };

  // El registro libre está apagado: la cuenta la crea el servidor, y solo con una invitación válida delante.
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio todavía no está preparado para dar de alta socios. Avisa a quien te invitó." };
  const { error: alCrear } = await servicio.auth.admin.createUser({
    email,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, moto: textoONada(datos, "moto") },
  });
  if (alCrear) {
    console.error(`[alta por invitación] ${alCrear.status ?? "?"} ${alCrear.code ?? ""} ${alCrear.message} · clave de servicio: ${formaDeLaClaveDeServicio()}`);
    if (alCrear.code === "weak_password") return { error: "Esa contraseña es demasiado fácil. Prueba con otra más larga o con números." };
    const yaExiste = alCrear.code === "email_exists";
    return {
      error: yaExiste
        ? "Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace."
        : "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    };
  }

  const { error: alEntrar } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (alEntrar) return { error: "La cuenta está creada, pero no hemos podido entrar. Prueba desde «Entrar» y vuelve a abrir este enlace." };
  const { data: slug, error: alAceptar } = await supabase.rpc("invitacion_aceptar", { p_token: token });
  if (alAceptar) return { error: mensajeDeError(alAceptar) };
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(`/c/${slug as string}/inicio`);
}

// ---------------------------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------------------------

/** Manda un mensaje al chat general o al de la junta. Quién puede escribir en cada canal lo decide la base de datos. */
export async function enviarMensaje(slug: string, canal: "general" | "junta" | "salida", mensaje: string, salidaId?: string): Promise<EstadoAccion> {
  const limpio = mensaje.trim().slice(0, 2000);
  if (!limpio) return { error: "Escribe algo antes de enviar." };
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  if (canal === "salida" && !(salidaId && ES_UUID.test(salidaId))) return { error: "No se encuentra la salida." };
  const { error } = await supabase
    .from("chat_mensajes")
    .insert({ club_id: clubId, canal, salida_id: canal === "salida" ? salidaId : null, texto: limpio });
  if (error) return { error: mensajeDeError(error) };
  return {};
}

/** Borra un mensaje: el propio, o cualquiera si se modera el chat. */
export async function borrarMensaje(_slug: string, id: string): Promise<EstadoAccion> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("chat_mensajes").delete().eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  if (!data?.length) return { error: "No puedes borrar ese mensaje." };
  return {};
}

export async function pedirUnirse(slug: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const nombre = texto(datos, "nombre");
  const email = texto(datos, "email");
  if (!nombre || !email) return { error: "Dinos tu nombre y un email para contestarte." };

  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club." };
  const { error } = await supabase.from("solicitudes").insert({
    club_id: clubId,
    nombre,
    email,
    telefono: textoONada(datos, "telefono"),
    moto: textoONada(datos, "moto"),
    mensaje: textoONada(datos, "mensaje"),
  });
  if (error) return { error: mensajeDeError(error) };
  return { ok: "¡Recibido! La junta del club se pondrá en contacto contigo." };
}

/** Fotos de una salida ya celebrada: cada socio sube las suyas a la galería. */
export async function subirFotosDeSalida(slug: string, salidaId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const ficheros = ficherosDe(datos, "fotos");
  if (!ficheros.length) return { error: "Elige alguna foto." };
  if (ficheros.length > MAXIMO_DE_FOTOS) return { error: `Como mucho, ${MAXIMO_DE_FOTOS} fotos de cada vez.` };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { data: salida } = await supabase.from("salidas").select("club_id, fecha").eq("id", salidaId).maybeSingle();
  if (!salida) return { error: "No se encuentra la salida." };
  if (new Date(salida.fecha as string) > new Date()) return { error: "Las fotos se suben cuando la salida ya ha empezado." };

  const subida = await subirFotos(supabase, salida.club_id as string, ficheros, "foto", `g.${sesion.user.id}.`);
  if ("error" in subida) return { error: subida.error };
  const { error } = await supabase.from("salida_fotos").insert(subida.rutas.map((ruta) => ({ salida_id: salidaId, ruta })));
  if (error) {
    await borrarFotos(supabase, subida.rutas);
    return { error: mensajeDeError(error) };
  }
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
  return { ok: subida.rutas.length === 1 ? "Foto subida." : `${subida.rutas.length} fotos subidas.` };
}

/** Quitar una foto de la galería: la suya cada uno, y cualquiera quien organiza salidas. */
export async function borrarFotoDeSalida(slug: string, salidaId: string, fotoId: string, _datos: FormData): Promise<void> {
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("salida_fotos").delete().eq("id", fotoId).select("ruta");
  const borrada = data?.[0];
  if (error || !borrada) avisoEnLaSalida(slug, salidaId, error ? mensajeDeError(error) : "No se ha podido borrar esa foto.");
  await borrarFotos(supabase, [borrada.ruta as string]);
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
}

/** Vuelve a la salida con un aviso arriba (para las acciones que son botones sueltos, sin formulario). */
function avisoEnLaSalida(slug: string, salidaId: string, aviso: string): never {
  redirect(`/c/${slug}/salidas/${salidaId}?aviso=${encodeURIComponent(aviso)}`);
}

/** Votar «la moto del día» de una salida. Votar otra vez cambia el voto. */
export async function votarMotoDelDia(slug: string, salidaId: string, elegidoId: string, _datos: FormData): Promise<void> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) avisoEnLaSalida(slug, salidaId, "Vuelve a entrar para votar.");
  const { error } = await supabase
    .from("votos_moto_del_dia")
    .upsert({ salida_id: salidaId, votante_id: sesion.user.id, elegido_id: elegidoId }, { onConflict: "salida_id,votante_id" });
  if (error) avisoEnLaSalida(slug, salidaId, mensajeDeError(error));
  revalidatePath(`/c/${slug}/salidas/${salidaId}`);
}
/** Deja (o renueva) mi posición en una salida. La llama la pantalla cada minuto mientras se comparte. */
export async function compartirUbicacion(salidaId: string, lat: number, lon: number): Promise<EstadoAccion> {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { error: "No se ha podido saber dónde estás." };
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return { error: "Vuelve a entrar para continuar." };
  const { error } = await supabase
    .from("ubicaciones")
    .upsert({ salida_id: salidaId, usuario_id: sesion.user.id, lat, lon }, { onConflict: "salida_id,usuario_id" });
  return error ? { error: mensajeDeError(error) } : {};
}

/** Dejar de compartir: mi posición se borra. */
export async function dejarDeCompartirUbicacion(salidaId: string): Promise<void> {
  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user) return;
  await supabase.from("ubicaciones").delete().eq("salida_id", salidaId).eq("usuario_id", sesion.user.id);
}

/** Cambiar mi contraseña, sabiendo la actual. Cierra la sesión en los demás dispositivos. */
export async function cambiarContrasena(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const actual = String(datos.get("actual") ?? "");
  const nueva = String(datos.get("nueva") ?? "");
  const repetida = String(datos.get("repetida") ?? "");
  if (!actual || !nueva) return { error: "Escribe tu contraseña actual y la nueva." };
  if (nueva.length < 8) return { error: "La contraseña nueva tiene que tener al menos 8 caracteres." };
  if (nueva !== repetida) return { error: "Las dos veces que has escrito la contraseña nueva no coinciden." };
  if (nueva === actual) return { error: "La contraseña nueva es igual que la actual." };

  const supabase = await crearCliente();
  const { data: sesion } = await supabase.auth.getUser();
  if (!sesion.user?.email) return { error: "Vuelve a entrar para continuar." };
  const { error: noCoincide } = await supabase.auth.signInWithPassword({ email: sesion.user.email, password: actual });
  if (noCoincide) return { error: "La contraseña actual no es esa." };
  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) return { error: "No se ha podido cambiar la contraseña. Prueba con otra más larga o distinta." };
  await supabase.auth.signOut({ scope: "others" });
  return { ok: "Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos." };
}

/** Avisar de un problema o pedir ayuda a quien lleva Jauría. */
export async function avisarDeUnProblema(clubId: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const mensaje = texto(datos, "texto");
  if (!mensaje) return { error: "Cuéntanos qué pasa." };
  const supabase = await crearCliente();
  const { error } = await supabase.from("incidencias").insert({ club_id: clubId, texto: mensaje.slice(0, 4000) });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/c", "layout");
  return { ok: "Aviso enviado. Te contestaremos aquí mismo." };
}
