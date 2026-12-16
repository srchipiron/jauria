import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { aguanta } from "./atacar";
import { CLUB } from "./personas";
import { sql } from "./sql";

// Noche del 16/12/2026: la verificación en dos pasos para todos (0.89.14, migración 158; con Google no se pide, 160).
// Quien tiene el código del móvil activado y entra solo con la contraseña (sesión `aal1`) no debería leer ni llamar a
// nada hasta escribir el código. Se ataca como lo haría quien ha robado la contraseña: leer, llamar funciones, quitar
// el código desde esa sesión o darse de alta un código suyo.

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const opciones = { auth: { persistSession: false, autoRefreshToken: false } } as const;
const EMAIL = "dos.pasos@aud.test";
const CLAVE = "Jauria-local-2026";
let id = "";
let secreto = "";

/** Las 6 cifras de una app de autenticación para ese secreto (RFC 6238, 30 s). */
function codigo(base32: string, desfase = 0): string {
  const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of base32.replace(/=+$/, "").toUpperCase()) bits += letras.indexOf(c).toString(2).padStart(5, "0");
  const clave = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + desfase));
  const h = createHmac("sha1", clave).update(contador).digest();
  const o = h[h.length - 1]! & 0xf;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

async function soloConContrasena(): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, opciones);
  const { error } = await c.auth.signInWithPassword({ email: EMAIL, password: CLAVE });
  expect(error, error?.message).toBeNull();
  return c;
}

test.beforeAll(async () => {
  const admin = createClient(URL, SERVICIO, opciones);
  const { data, error } = await admin.auth.admin.createUser({ email: EMAIL, password: CLAVE, email_confirm: true, user_metadata: { nombre: "Dos Pasos" } });
  expect(error, error?.message).toBeNull();
  id = data.user!.id;
  sql(`insert into public.miembros (club_id, usuario_id, rol) values ('${CLUB}', '${id}', 'socio') on conflict do nothing;`);
  // Activa el código del móvil como lo haría la persona: alta, reto y las 6 cifras.
  const yo = await soloConContrasena();
  const { data: alta, error: e1 } = await yo.auth.mfa.enroll({ factorType: "totp", friendlyName: "Ataque" });
  expect(e1, e1?.message).toBeNull();
  secreto = alta!.totp.secret;
  const { error: e2 } = await yo.auth.mfa.challengeAndVerify({ factorId: alta!.id, code: codigo(secreto) });
  expect(e2, e2?.message).toBeNull();
});
test.afterAll(async () => {
  sql(`begin; set local session_replication_role = replica; delete from public.miembros where usuario_id = '${id}'; commit;`);
  if (id) await createClient(URL, SERVICIO, opciones).auth.admin.deleteUser(id);
});

test.describe("verificación en dos pasos", () => {
  test("con solo la contraseña no se lee ni se llama a nada", async () => {
    const ladron = await soloConContrasena();
    const { data: s } = await ladron.auth.getSession();
    expect(s.session?.user.id).toBe(id);
    aguanta("leer su perfil", await ladron.from("perfiles").select("id, nombre").eq("id", id), { rechazo: true, hint: "JAU157" });
    aguanta("leer las salidas del club", await ladron.from("salidas").select("id").eq("club_id", CLUB), { rechazo: true, hint: "JAU157" });
    aguanta("leer sus datos reservados", await ladron.rpc("mis_datos"), { rechazo: true, hint: "JAU157" });
    aguanta("ver sus clubes", await ladron.rpc("mis_clubes"), { rechazo: true, hint: "JAU157" });
    aguanta("escribir en el chat", await ladron.from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: "Ataque" }).select("id"), { rechazo: true, hint: "JAU157" });
    aguanta("cambiarse el nombre", await ladron.from("perfiles").update({ nombre: "Robado" }).eq("id", id).select("id"), { rechazo: true, hint: "JAU157" });
    aguanta("llamar a la función de antes de cada petición para ver qué pasa",
      await ladron.rpc("antes_de_cada_peticion"), { rechazo: true, hint: "JAU157" });
  });

  test("refrescar la sesión no la sube de nivel", async () => {
    const ladron = await soloConContrasena();
    const { data, error } = await ladron.auth.refreshSession();
    expect(error, error?.message).toBeNull();
    const nivel = JSON.parse(Buffer.from(data.session!.access_token.split(".")[1]!, "base64url").toString()).aal;
    expect(nivel, "ROTO: al refrescar, la sesión sin código ha pasado a aal2").toBe("aal1");
    aguanta("leer tras refrescar", await ladron.from("perfiles").select("id").eq("id", id), { rechazo: true, hint: "JAU157" });
  });

  test("con solo la contraseña no se quita el código ni se da de alta otro", async () => {
    const ladron = await soloConContrasena();
    const { data: lista } = await ladron.auth.mfa.listFactors();
    const suyo = lista?.totp?.[0];
    expect(suyo, "debería tener su código activado").toBeTruthy();
    const { error: alQuitar } = await ladron.auth.mfa.unenroll({ factorId: suyo!.id });
    expect(alQuitar, "ROTO: con solo la contraseña se ha quitado el código del móvil").not.toBeNull();
    // Darse de alta un código propio y verificarlo para llegar a aal2 sin el móvil de la persona.
    const { data: otro, error: alAlta } = await ladron.auth.mfa.enroll({ factorType: "totp", friendlyName: "Del ladrón" });
    if (!alAlta && otro) {
      const { error: alVerificar } = await ladron.auth.mfa.challengeAndVerify({ factorId: otro.id, code: codigo(otro.totp.secret) });
      expect(alVerificar, "ROTO: con solo la contraseña se ha dado de alta y verificado un código propio (aal2 sin el móvil)").not.toBeNull();
    }
    const n = Number(sql(`select count(*) from auth.mfa_factors where user_id = '${id}' and status = 'verified';`)[0]);
    expect(n, `ROTO: ahora tiene ${n} códigos verificados`).toBe(1);
  });

  test("con el código de verdad sí entra (para saber que la prueba mira bien)", async () => {
    const yo = await soloConContrasena();
    const { data: lista } = await yo.auth.mfa.listFactors();
    const { error } = await yo.auth.mfa.challengeAndVerify({ factorId: lista!.totp[0]!.id, code: codigo(secreto) });
    expect(error, error?.message).toBeNull();
    const { data, error: alLeer } = await yo.from("perfiles").select("id").eq("id", id);
    expect(alLeer, alLeer?.message).toBeNull();
    expect((data ?? []).length).toBe(1);
  });
});
