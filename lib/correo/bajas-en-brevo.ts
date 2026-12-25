import "server-only";
import { esDireccionInventada } from "./enviar";
import { crearClienteDeServicio } from "@/lib/supabase/servicio";

// Quien apaga sus correos en la app queda apuntado también en Brevo, para que no le salga ninguno desde allí: ni una
// campaña ni uno suelto de `hola@jauria.club`. (El 25/12/2026 se felicitó por error a dos personas que los habían apagado.)
//
// Solo se cierra `hola@`: los de la app salen de `no-responder@`, que ya mira sus preferencias, y si se cerrara también se
// quedaría sin el de la contraseña. Brevo lo permite por remitente (`smtpBlacklistSender`).
//
// Variable (servidor): BREVO_API_CLAVE, una clave API («xkeysib-…»), no la de SMTP. Sin ella no se hace nada. Nunca lanza
// errores: lo que falle al darse de baja lo repite la tarea diaria.

const REMITENTE = "hola@jauria.club";
const DE_LA_APP = "no-responder@jauria.club";

type Preferencias = { usuario_id: string; email: string; club: boolean; todo: boolean };
/** Los correos sueltos a quien lleva un club son «cosas del club»: con eso o con todo apagado, no los quiere. */
export const quiereCorreosDeJavi = (p: { club: boolean; todo: boolean }) => p.todo && p.club;

const clave = () => (process.env.BREVO_API_CLAVE ?? "").trim() || null;

async function brevo(metodo: string, ruta: string, cuerpo?: object): Promise<Response> {
  const r = await fetch(`${process.env.BREVO_API_URL ?? "https://api.brevo.com/v3"}${ruta}`, {
    method: metodo,
    headers: { "api-key": clave()!, "Content-Type": "application/json", Accept: "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  // 404: no estaba apuntado, que es lo que se quería.
  if (!r.ok && !(r.status === 404 && metodo !== "POST")) throw new Error(`${metodo} ${ruta.split(/[/?]/)[1]}: ${r.status}`);
  return r;
}

const cerrar = (email: string) =>
  brevo("POST", "/contacts", { email, emailBlacklisted: true, smtpBlacklistSender: [REMITENTE], updateEnabled: true });

/** Ha vuelto a pedirlos: con `smtpBlacklistSender: []` Brevo no lo quita (probado), hay que sacarlo de los bloqueados. Eso
 *  va lo último: si algo falla antes, sigue bloqueado y la tarea diaria lo ve y lo repite. */
async function abrir(email: string) {
  await brevo("PUT", `/contacts/${encodeURIComponent(email)}`, { emailBlacklisted: false });
  await brevo("DELETE", `/smtp/blockedContacts/${encodeURIComponent(email)}`);
}

type Bloqueo = { email: string; senderEmail?: string; reason?: { code?: string } };
/** Todos los bloqueos de Brevo: uno por email y remitente, con su motivo (`contactFlaggedAsSpam` es también como apunta los
 *  que cierra la app). */
async function bloqueosDeBrevo() {
  const todos: Bloqueo[] = [];
  for (let desde = 0; desde < 5000; desde += 100) {
    const r = await brevo("GET", `/smtp/blockedContacts?limit=100&offset=${desde}`);
    const { contacts = [] } = (await r.json()) as { contacts?: Bloqueo[] };
    todos.push(...contacts.map((c) => ({ ...c, email: c.email.toLowerCase() })));
    if (contacts.length < 100) break;
  }
  return todos;
}

async function deQuien(usuarios: string[]): Promise<Preferencias[]> {
  const servicio = crearClienteDeServicio();
  if (!servicio || !usuarios.length) return [];
  const { data, error } = await servicio.rpc("correo_destinatarios", { p_usuarios: usuarios });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Preferencias[]).filter((p) => !esDireccionInventada(p.email) || process.env.BREVO_API_URL);
}

const contar = (e: unknown) => console.error(`[brevo] bajas: ${e instanceof Error ? e.message : String(e)}`);

/** Desde el enlace de un correo, sin sesión: el token dice de quién es. Solo cierra, nunca abre. */
export async function bajaEnBrevoPorEnlace(token: string) {
  if (!clave()) return;
  try {
    const { data } = await crearClienteDeServicio()!.from("preferencias_correo").select("usuario_id").eq("token", token).maybeSingle();
    for (const p of await deQuien(data ? [data.usuario_id as string] : [])) if (!quiereCorreosDeJavi(p)) await cerrar(p.email);
  } catch (e) { contar(e); }
}

/** Desde «Avisos», con sesión. `queria`: lo que tenía antes; solo se abre si de verdad los ha vuelto a encender. */
export async function misCorreosEnBrevo(usuarioId: string, queria: boolean) {
  if (!clave()) return;
  try {
    for (const p of await deQuien([usuarioId])) {
      if (!quiereCorreosDeJavi(p)) await cerrar(p.email);
      else if (!queria) await abrir(p.email);
    }
  } catch (e) { contar(e); }
}

/** Al borrar la cuenta: que tampoco quede su email en Brevo (borrar la ficha no quita el bloqueo: son dos sitios). */
export async function olvidarEnBrevo(email: string | null | undefined) {
  if (!clave() || !email || (esDireccionInventada(email) && !process.env.BREVO_API_URL)) return;
  const quien = encodeURIComponent(email);
  for (const ruta of [`/contacts/${quien}`, `/smtp/blockedContacts/${quien}`]) await brevo("DELETE", ruta).catch(contar);
}

/** Los motivos de Brevo cuando es la propia persona quien toca su «Cancelar suscripción». */
const SE_DIO_DE_BAJA = new Set(["unsubscribedViaEmail", "unsubscribedViaMA"]);
const DEVUELTOS_AL_DIA = 10;

/** En los correos de la cuenta (contraseña, confirmar el email) Brevo pone su propio «Cancelar suscripción», y quien lo toca se
 *  queda también sin el de la contraseña. Aquí se le apagan los avisos, que es lo que pedía, y se le abren los de su cuenta (y
 *  los de servicio, como el pago del club). Solo a quien ha confirmado su email: sin confirmar puede ser el de otra persona, y su
 *  baja se respeta entera. Rebotes y quejas de «no deseado» no se tocan. Lo primero, apuntarlo en la app. */
async function devolverLosDeLaCuenta(servicio: NonNullable<ReturnType<typeof crearClienteDeServicio>>, bloqueos: Bloqueo[]) {
  const emails = new Set(bloqueos.filter((b) => b.senderEmail === DE_LA_APP && SE_DIO_DE_BAJA.has(b.reason?.code ?? "")).map((b) => b.email));
  // Quitar un bloqueo quita los de todos los remitentes: con otro que no sea una baja (un rebote, una queja), no se toca.
  for (const b of bloqueos) {
    if (!SE_DIO_DE_BAJA.has(b.reason?.code ?? "") && !(b.senderEmail === REMITENTE && b.reason?.code === "contactFlaggedAsSpam")) emails.delete(b.email);
  }
  const ids: string[] = [];
  for (let page = 1; emails.size && page <= 20; page++) {
    const { data, error } = await servicio.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    ids.push(...data.users.filter((u) => emails.has(u.email?.toLowerCase() ?? "")).map((u) => u.id));
    if (data.users.length < 1000) break;
  }
  const quienes = (await deQuien(ids)).slice(0, DEVUELTOS_AL_DIA);
  return enGrupos(quienes.map((p) => async () => {
    const { error } = await servicio.from("preferencias_correo").update({ todo: false, cambiado_en: new Date().toISOString() }).eq("usuario_id", p.usuario_id);
    if (error) throw new Error(error.message);
    await brevo("DELETE", `/smtp/blockedContacts/${encodeURIComponent(p.email)}`);
    return p.email.toLowerCase();
  }));
}

/** De cinco en cinco (Brevo admite diez por segundo) y, si un grupo falla entero, hasta mañana: esta tarea comparte su minuto
 *  con las demás. Lo que falla se cuenta y no para a los otros. */
async function enGrupos<T>(tareas: (() => Promise<T>)[]) {
  const hechas: T[] = [];
  let fallos = 0;
  for (let i = 0; i < tareas.length; i += 5) {
    const r = await Promise.allSettled(tareas.slice(i, i + 5).map((t) => t()));
    for (const x of r) if (x.status === "fulfilled") hechas.push(x.value); else { contar(x.reason); fallos++; }
    if (r.every((x) => x.status === "rejected")) break;
  }
  return { hechas, fallos };
}

/** Una vez al día: lo que no llegó en su momento. Cierra a quien los tiene apagados y no lo está en Brevo, y abre a quien los
 *  encendió en los últimos días y sigue cerrado. */
export async function repasarBajasEnBrevo(): Promise<{ cerradas: number; abiertas: number; devueltos: number } | null> {
  const servicio = crearClienteDeServicio();
  if (!clave() || !servicio) return null;
  const bloqueos = await bloqueosDeBrevo();
  // Lo primero: quita todos los bloqueos de esa persona, y lo de abajo le vuelve a cerrar `hola@`. Si falla, lo de abajo sigue.
  const devueltos = await devolverLosDeLaCuenta(servicio, bloqueos).catch((e) => { contar(e); return { hechas: [] as string[], fallos: 1 }; });
  const tabla = () => servicio.from("preferencias_correo").select("usuario_id").order("cambiado_en", { ascending: false }).limit(1000);
  const [apagados, recientes] = await Promise.all([
    tabla().or("todo.eq.false,club.eq.false"),
    tabla().eq("todo", true).eq("club", true).gte("cambiado_en", new Date(Date.now() - 3 * 86_400_000).toISOString()),
  ]);
  const error = apagados.error ?? recientes.error;
  if (error) throw new Error(error.message);
  const gente = await deQuien([...(apagados.data ?? []), ...(recientes.data ?? [])].map((f) => f.usuario_id as string));
  const cerrados = new Map(bloqueos.filter((b) => b.senderEmail === REMITENTE && !devueltos.hechas.includes(b.email)).map((b) => [b.email, b.reason?.code]));
  const porCerrar = gente.filter((p) => !quiereCorreosDeJavi(p) && !cerrados.has(p.email.toLowerCase()));
  const porAbrir = gente.filter((p) => quiereCorreosDeJavi(p) && cerrados.get(p.email.toLowerCase()) === "contactFlaggedAsSpam");
  const { fallos } = await enGrupos<unknown>([...porCerrar.map((p) => () => cerrar(p.email)), ...porAbrir.map((p) => () => abrir(p.email))]);
  if (fallos + devueltos.fallos) throw new Error(`${fallos + devueltos.fallos} sin apuntar`);
  return { cerradas: porCerrar.length, abiertas: porAbrir.length, devueltos: devueltos.hechas.length };
}
