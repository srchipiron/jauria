import { createServer, type Server } from "node:http";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Quien apaga sus correos en la app queda apuntado también en Brevo (lib/correo/bajas-en-brevo.ts). La app habla aquí con
// un Brevo de mentira (BREVO_API_URL), que apunta lo que le piden. Lo que no se puede romper: que una baja no llegue, y que
// se cierre `no-responder@` (dejaría a esa persona sin el correo de la contraseña).

const PUERTO = 56399;
const EMAIL = "socio2@demo.test";
type Peticion = { que: string; clave: string | undefined; cuerpo: Record<string, unknown> | null };

const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
let brevo: Server;
let pedidas: Peticion[] = [];
let contesta = 204;
// Los que el Brevo de mentira tiene cerrados para hola@, como los da el de verdad.
let cerrados: { email: string; senderEmail: string; reason: { code: string } }[] = [];
const CERRADO = { email: EMAIL, senderEmail: "hola@jauria.club", reason: { code: "contactFlaggedAsSpam" } };
const quien = encodeURIComponent(EMAIL);
const ABRIR = [`PUT /contacts/${quien}`, `DELETE /smtp/blockedContacts/${quien}`];
let yo = "";
let token = "";

const deEl = () => pedidas.filter((p) => p.cuerpo?.email === EMAIL || p.que.includes(encodeURIComponent(EMAIL)));
const BAJA = { que: "POST /contacts", clave: "prueba-local", cuerpo: { email: EMAIL, emailBlacklisted: true, smtpBlacklistSender: ["hola@jauria.club"], updateEnabled: true } };
const poner = (campos: object) => servicio.from("preferencias_correo").update({ salidas: true, recordatorios: true, club: true, todo: true, ...campos }).eq("usuario_id", yo);
const tarea = async (request: APIRequestContext) =>
  (await request.get("/api/cron/correos", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? "prueba-local"}` }, timeout: 50_000 })).json();
const enlace = (tipo: string) => `/api/correo/baja?t=${token}&tipo=${tipo}`;

test.beforeAll(async () => {
  brevo = createServer((q, r) => {
    let b = "";
    q.on("data", (d) => (b += d)).on("end", () => {
      pedidas.push({ que: `${q.method} ${q.url}`, clave: q.headers["api-key"] as string | undefined, cuerpo: b ? JSON.parse(b) : null });
      if (q.method === "GET" && contesta < 400) r.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(cerrados.length ? { contacts: cerrados, count: cerrados.length } : {}));
      else {
        // Como el de verdad: quitar los bloqueos de alguien quita los de todos los remitentes.
        if (q.method === "DELETE" && q.url!.startsWith("/smtp/") && contesta < 400) cerrados = cerrados.filter((c) => !q.url!.endsWith(encodeURIComponent(c.email)));
        r.writeHead(contesta).end();
      }
    });
  });
  await new Promise<void>((ok, mal) => brevo.once("error", mal).listen(PUERTO, "127.0.0.1", ok));
  const { data } = await servicio.auth.admin.listUsers({ perPage: 1000 });
  yo = data.users.find((u) => u.email === EMAIL)!.id;
  const { data: d } = await servicio.rpc("correo_destinatarios", { p_usuarios: [yo] });
  token = d![0].token;
});
test.beforeEach(async () => {
  await poner({});
  pedidas = [];
  contesta = 204;
  cerrados = [];
});
test.afterAll(async () => {
  await poner({});
  await new Promise((ok) => brevo.close(ok));
});

test("el «Darse de baja» del programa de correo llega a Brevo, y solo cierra hola@", async ({ request }) => {
  expect((await request.post(enlace("todo"))).status()).toBe(200);
  await expect.poll(deEl).toEqual([BAJA]);
});

test("«No quiero recibir estos correos» llega a Brevo", async ({ page }) => {
  await page.goto(`/correo/baja/${token}?tipo=todo`);
  await page.getByRole("button", { name: /^No quiero/ }).click();
  await expect(page.getByText(/Ya no recibes/)).toBeVisible();
  await expect.poll(deEl).toEqual([BAJA]);
});

test("apagar solo las salidas no lo da de baja en Brevo; apagar las cosas del club, sí", async ({ request }) => {
  expect((await request.post(enlace("salidas"))).status()).toBe(200);
  await new Promise((r) => setTimeout(r, 1500));
  expect(deEl()).toEqual([]);
  expect((await request.post(enlace("club"))).status()).toBe(200);
  await expect.poll(deEl).toEqual([BAJA]);
});

test("en «Avisos»: al apagarlos se cierra, al volver a encenderlos se abre y guardar sin cambiar nada no toca Brevo", async ({ page }) => {
  await page.context().addInitScript(() => localStorage.setItem("jauria:sin-tutorial", "1"));
  await page.goto("/entrar?club=demo");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Contraseña").fill("Jauria-local-2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  const guardar = async (quiere: boolean) => {
    pedidas = [];
    await page.goto("/c/demo/avisos");
    const formulario = page.locator("form").filter({ hasText: "Quiero correos de Jauría" });
    await formulario.getByLabel("Quiero correos de Jauría").setChecked(quiere);
    await formulario.getByRole("button", { name: "Guardar avisos por correo" }).click();
    await expect(formulario.getByText("Guardado.")).toBeVisible();
  };
  await guardar(true);
  await page.waitForTimeout(1500);
  expect(deEl()).toEqual([]);
  await guardar(false);
  await expect.poll(deEl).toEqual([BAJA]);
  await guardar(true);
  await expect.poll(() => deEl().map((p) => p.que)).toEqual(ABRIR);
  expect(deEl()[0]!.cuerpo).toEqual({ emailBlacklisted: false });
});

test("si Brevo falla, la baja vale igual y la tarea diaria la repite", async ({ request }) => {
  contesta = 500;
  expect((await request.post(enlace("todo"))).status()).toBe(200);
  await expect.poll(deEl).toEqual([BAJA]);
  const { data } = await servicio.from("preferencias_correo").select("todo").eq("usuario_id", yo).single();
  expect(data!.todo).toBe(false);
  expect((await tarea(request)).fallos).toContain("bajas en Brevo");
  contesta = 204;
  pedidas = [];
  const r = await tarea(request);
  expect(r.fallos).not.toContain("bajas en Brevo");
  expect(r.bajas.cerradas).toBeGreaterThan(0);
  expect(deEl()).toEqual([BAJA]);
  // Y si ya está cerrado en Brevo, no se repite cada día.
  cerrados = [CERRADO];
  pedidas = [];
  await tarea(request);
  expect(deEl()).toEqual([]);
});

test("si falla al volver a encenderlos, la tarea diaria lo abre; un bloqueo por otra cosa no se toca", async ({ request }) => {
  await poner({ cambiado_en: new Date().toISOString() });
  cerrados = [{ ...CERRADO, reason: { code: "unsubscribedViaEmail" } }];
  await tarea(request);
  expect(deEl()).toEqual([]);
  cerrados = [CERRADO];
  const r = await tarea(request);
  expect(r.bajas.abiertas).toBe(1);
  expect(deEl().map((p) => p.que)).toEqual(ABRIR);
});

test("quien toca el «Cancelar suscripción» de Brevo se queda sin avisos, pero no sin el correo de la contraseña", async ({ request }) => {
  const suyo = { email: EMAIL, senderEmail: "no-responder@jauria.club", reason: { code: "unsubscribedViaEmail" } };
  // No se tocan un rebote, una queja, un rebote en otro remitente ni a quien no tiene cuenta.
  const nadie = { ...suyo, email: "nadie@demo.test" };
  for (const otros of [
    [{ ...suyo, reason: { code: "hardBounce" } }, nadie],
    [{ ...suyo, reason: { code: "contactFlaggedAsSpam" } }],
    [suyo, { ...suyo, senderEmail: "hola@jauria.club", reason: { code: "hardBounce" } }],
  ]) {
    cerrados = otros;
    expect((await tarea(request)).bajas.devueltos).toBe(0);
  }
  expect(deEl()).toEqual([]);
  expect(pedidas.filter((p) => p.que.includes("nadie"))).toEqual([]);

  cerrados = [suyo];
  const r = await tarea(request);
  expect(r.fallos).not.toContain("bajas en Brevo");
  expect(r.bajas.devueltos).toBe(1);
  expect(deEl().map((p) => p.que)).toEqual([`DELETE /smtp/blockedContacts/${quien}`, "POST /contacts"]);
  expect(deEl()[1]).toEqual(BAJA);
  const { data } = await servicio.from("preferencias_correo").select("todo").eq("usuario_id", yo).single();
  expect(data!.todo).toBe(false);
});

test("con el email sin confirmar no se desbloquea: puede ser el de otra persona", async ({ request }) => {
  const email = `sin-confirmar-${Date.now()}@demo.test`;
  const { data } = await servicio.auth.admin.createUser({ email, password: "Jauria-local-2026", email_confirm: true, user_metadata: { nombre: "Sin Confirmar" } });
  try {
    const { error } = await servicio.from("correo_verificado").upsert({ usuario_id: data.user!.id, verificado_en: null }, { onConflict: "usuario_id" });
    expect(error).toBeNull();
    cerrados = [{ email, senderEmail: "no-responder@jauria.club", reason: { code: "unsubscribedViaEmail" } }];
    expect((await tarea(request)).bajas.devueltos).toBe(0);
    expect(pedidas.filter((p) => p.que.includes(encodeURIComponent(email)))).toEqual([]);
  } finally {
    await servicio.auth.admin.deleteUser(data.user!.id);
  }
});

test("al borrar la cuenta, su email se borra también de Brevo", async ({ page }) => {
  const email = `borrar-brevo-${Date.now()}@demo.test`;
  const { data } = await servicio.auth.admin.createUser({ email, password: "Jauria-local-2026", email_confirm: true, user_metadata: { nombre: "Se Va" } });
  try {
    await page.context().addInitScript(() => localStorage.setItem("jauria:sin-tutorial", "1"));
    await page.goto("/entrar");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Contraseña").fill("Jauria-local-2026");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).not.toHaveURL(/\/entrar/);
    await page.goto("/mi-cuenta");
    const formulario = page.locator("form").filter({ has: page.getByRole("button", { name: "Borrar mi cuenta para siempre" }) });
    await formulario.getByLabel(/contraseña/i).fill("Jauria-local-2026");
    await formulario.getByRole("checkbox").check();
    await formulario.getByRole("button", { name: "Borrar mi cuenta para siempre" }).click();
    await expect(page).toHaveURL(/hasta-pronto/);
    const suyo = encodeURIComponent(email);
    await expect.poll(() => pedidas.map((p) => p.que)).toEqual([`DELETE /contacts/${suyo}`, `DELETE /smtp/blockedContacts/${suyo}`]);
  } finally {
    await servicio.auth.admin.deleteUser(data.user!.id).catch(() => undefined);
  }
});

test("un enlace que no existe no apunta a nadie", async ({ request }) => {
  await request.post(`/api/correo/baja?t=${"0".repeat(48)}&tipo=todo`);
  await new Promise((r) => setTimeout(r, 1500));
  expect(pedidas).toEqual([]);
});
