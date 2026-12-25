"use server";

import { contrasenaFloja } from "@/lib/contrasenas";
import { esUnaPersona, MENSAJE_ANTIRROBOTS } from "@/lib/antirrobots";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { apuntarSinConfirmar, correoDeBienvenida, correoParaConfirmar } from "@/lib/correo/avisos";
import { trasEntrar } from "@/lib/enlace-de-entrada";
import { mensajeDeError } from "@/lib/errores";
import { direccionDelSitio } from "@/lib/sesion";
import { crearCliente } from "@/lib/supabase/server";
import { crearClienteDeServicio, formaDeLaClaveDeServicio } from "@/lib/supabase/servicio";
import { ES_UUID, type EstadoAccion } from "@/lib/tipos";
import { claveDeVoy, cookieDeVoy } from "@/lib/voy-sin-cuenta";

// Entrada abierta con un enlace (migración 47): quien lleva a la gente abre, cambia o cierra el enlace; quien lo
// recibe se crea la cuenta (o usa la suya) y entra. Las reglas las pone la base de datos (`enlace_entrada_*`).

const texto = (datos: FormData, campo: string) => String(datos.get(campo) ?? "").trim();
const ES_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ES_TOKEN = /^[0-9a-f]{64}$/;

async function idDelClub(slug: string) {
  const supabase = await crearCliente();
  const { data } = await supabase.from("clubes").select("id").eq("slug", slug).maybeSingle();
  return { supabase, clubId: (data?.id as string | undefined) ?? null };
}

/** Abre la entrada con enlace (o la vuelve a abrir con el mismo enlace). Con `nuevo`, cambia el enlace: el viejo deja de valer. */
export async function abrirEntrada(slug: string, nuevo: boolean, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase.rpc("enlace_entrada_abrir", { p_club: clubId, p_nuevo: nuevo });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: nuevo ? "Enlace cambiado: el de antes ya no sirve." : "Entrada abierta: el enlace vale 90 días desde hoy." };
}

/** Cierra la entrada: el enlace deja de valer y solo se entra con invitación personal. */
export async function cerrarEntrada(slug: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const { supabase, clubId } = await idDelClub(slug);
  if (!clubId) return { error: "No se encuentra el club o grupo." };
  const { error } = await supabase.rpc("enlace_entrada_cerrar", { p_club: clubId });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}`, "layout");
  return { ok: "Entrada cerrada: el enlace ya no sirve. Solo se entra con invitación." };
}

/** Quien ya tiene cuenta en Jauría entra con ella. */
export async function unirmeConEnlace(token: string, salida: string | null, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_TOKEN.test(token)) return { error: "Este enlace no es válido." };
  const supabase = await crearCliente();
  const { data: slug, error } = await supabase.rpc("enlace_entrada_aceptar", { p_token: token });
  if (error) return { error: mensajeDeError(error) };
  await bienvenida(slug as string);
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(await trasEntrar(supabase, slug as string, salida, true));
}

/** Correo de bienvenida a quien acaba de entrar (sale después de contestar). Sin exportar: no se llama desde fuera. */
async function bienvenida(slug: string, quien?: string) {
  const { supabase, clubId } = await idDelClub(slug);
  // Recién creada la cuenta, la sesión nueva aún no se lee en esta misma petición: se pasa quién es.
  const { data } = quien ? { data: null } : await supabase.auth.getClaims();
  const usuarioId = quien ?? (data?.claims.sub as string | undefined) ?? null;
  const sitio = await direccionDelSitio();
  if (clubId && usuarioId) after(() => correoDeBienvenida({ sitio, clubId, usuarioId }));
}

/** Quien llega con el enlace se crea su cuenta y entra. */
export async function registrarmeConEnlace(token: string, salida: string | null, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_TOKEN.test(token)) return { error: "Este enlace no es válido." };
  const nombre = texto(datos, "nombre").slice(0, 120);
  const email = texto(datos, "email").toLowerCase();
  const contrasena = String(datos.get("contrasena") ?? "");
  if (!nombre) return { error: "Dinos cómo te llamas." };
  if (!ES_EMAIL.test(email) || email.length > 200) return { error: "Escribe un email válido: será tu usuario para entrar." };
  const floja = await contrasenaFloja(contrasena, email);
  if (floja) return { error: floja };

  const supabase = await crearCliente();
  const { data: filas } = await supabase.rpc("enlace_entrada_ver", { p_token: token });
  if (!(filas as { valida: boolean }[] | null)?.[0]?.valida) {
    return { error: "Este enlace ya no sirve: lo han cerrado, cambiado o ha caducado. Pide el nuevo a quien te lo pasó." };
  }

  // El registro libre está apagado: la cuenta la crea el servidor, y solo con un enlace válido delante.
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Este sitio todavía no está preparado para dar de alta. Avisa a quien te pasó el enlace." };
  const moto = texto(datos, "moto").slice(0, 120) || null;
  const { data: creada, error: alCrear } = await servicio.auth.admin.createUser({
    email,
    password: contrasena,
    email_confirm: true,
    user_metadata: { nombre, moto },
  });
  if (alCrear) {
    console.error(`[alta por enlace] ${alCrear.status ?? "?"} ${alCrear.code ?? ""} ${alCrear.message} · clave de servicio: ${formaDeLaClaveDeServicio()}`);
    if (alCrear.code === "weak_password") return { error: "Esa contraseña es demasiado fácil. Prueba con otra más larga o con números." };
    return {
      error:
        alCrear.code === "email_exists"
          ? "Ya hay una cuenta con ese email. Entra con ella y vuelve a abrir este enlace."
          : "No se ha podido crear la cuenta. Inténtalo de nuevo.",
    };
  }

  // Si al final no entra (el enlace se cerró justo ahora, por ejemplo), la cuenta recién creada se borra.
  const deshacer = async () => {
    if (creada.user) await servicio.auth.admin.deleteUser(creada.user.id);
  };
  const { error: alEntrar } = await supabase.auth.signInWithPassword({ email, password: contrasena });
  if (alEntrar) {
    await deshacer();
    return { error: "No hemos podido crear tu cuenta. Inténtalo de nuevo." };
  }
  const { data: slug, error: alAceptar } = await supabase.rpc("enlace_entrada_aceptar", { p_token: token });
  if (alAceptar) {
    await supabase.auth.signOut();
    await deshacer();
    return { error: mensajeDeError(alAceptar) };
  }
  // Por el enlace abierto cualquiera puede escribir cualquier correo: hasta que lo confirme, Jauría no le manda nada
  // (en vez de la bienvenida, le llega el enlace para confirmarlo).
  if (creada.user) {
    const { clubId } = await idDelClub(slug as string);
    const sitio = await direccionDelSitio();
    const usuarioId = creada.user.id;
    await apuntarSinConfirmar(usuarioId);
    after(() => correoParaConfirmar({ sitio, usuarioId, clubId }));
  }
  revalidatePath(`/c/${slug as string}`, "layout");
  redirect(await trasEntrar(supabase, slug as string, salida, true));
}

/** «Voy» a la salida del enlace con solo el nombre, sin cuenta (migración 181). */
export async function decirQueVoy(slug: string, token: string, salida: string, _previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!ES_TOKEN.test(token) || !ES_UUID.test(salida)) return { error: "Este enlace no es válido." };
  // Campo trampa: las personas no lo ven.
  if (texto(datos, "web")) return {};
  if (!(await esUnaPersona(datos))) return { error: MENSAJE_ANTIRROBOTS };
  const galletas = await cookies();
  const servicio = crearClienteDeServicio();
  if (!servicio) return { error: "Ahora mismo no te puedes apuntar desde aquí. Díselo a quien te pasó el enlace." };
  // Con la página abierta dos veces, su clave: se le cambia el nombre en vez de apuntarle otra vez.
  const clave = claveDeVoy(galletas.get(cookieDeVoy(salida))?.value);
  const { data, error } = await servicio.rpc("voy_sin_cuenta", { p_token: token, p_salida: salida, p_nombre: texto(datos, "voy_nombre").slice(0, 80), p_clave: clave });
  if (error) return { error: mensajeDeError(error) };
  galletas.set(cookieDeVoy(salida), data as string, { httpOnly: true, sameSite: "lax", secure: (await direccionDelSitio()).startsWith("https"), path: "/", maxAge: 90 * 86_400 });
  revalidatePath(`/c/${slug}/salidas/${salida}`);
  return {};
}

/** «Ya no voy», sin cuenta. */
export async function yaNoVoySinCuenta(slug: string, salida: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  const galletas = await cookies();
  if (!ES_UUID.test(salida)) return { error: "No se encuentra la salida." };
  const clave = claveDeVoy(galletas.get(cookieDeVoy(salida))?.value);
  const servicio = clave ? crearClienteDeServicio() : null;
  if (servicio) {
    const { error } = await servicio.rpc("ya_no_voy_sin_cuenta", { p_salida: salida, p_clave: clave });
    if (error) return { error: mensajeDeError(error) };
  }
  galletas.delete(cookieDeVoy(salida));
  revalidatePath(`/c/${slug}/salidas/${salida}`);
  return {};
}

/** Quien lleva la salida quita a alguien sin cuenta (la base de datos decide si puede). */
export async function quitarSinCuenta(slug: string, salida: string, id: string, _previo: EstadoAccion, _datos: FormData): Promise<EstadoAccion> {
  if (!ES_UUID.test(id)) return { error: "No se encuentra a esa persona." };
  const supabase = await crearCliente();
  const { data, error } = await supabase.from("van_sin_cuenta").delete().eq("id", id).select("id");
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/c/${slug}/salidas/${salida}`);
  return data?.length ? { ok: "Quitado de la lista." } : { error: "Ya no estaba en la lista." };
}
