import { createServer } from "node:net";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { mandar } from "../lib/correo/reintento";

// Que un correo que no sale se note, que nadie se quede sin recordatorio y que pedir la contraseña no diga quién está
// dado de alta (repaso del 25/12/2026, pedido por el dueño: «que todo el sistema de correos funcione perfectamente»).

const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const BUZON = "http://127.0.0.1:56324/api/v1";
const CLUB = "c0000000-0000-4000-8000-000000000001";
const LLEVA = "10000000-0000-4000-8000-000000000004";
const VA = "10000000-0000-4000-8000-000000000007";
const CLAVE = { Authorization: `Bearer ${process.env.CRON_SECRET ?? "prueba-local"}` };
const MARCA = `correos${Date.now()}`; // sin guiones: el buscador del buzón se lía con ellos

const buzon = async (busca: string) =>
  ((await (await fetch(`${BUZON}/search?query=${encodeURIComponent(busca)}`)).json()) as { messages: { ID: string; Subject: string; Created: string }[] }).messages;
const tarea = async (request: APIRequestContext, ruta = "") => {
  const r = await request.get(`/api/cron/correos${ruta}`, { headers: CLAVE, timeout: 50_000 });
  return (await r.json()) as { correos: number; fallos: string[] };
};
/** Llena el tope del día (con filas de mentira): desde aquí, ningún correo normal sale. */
const llenarElTope = async () => {
  const { error } = await servicio.from("correos_enviados").insert(
    Array.from({ length: 300 }, (_, i) => ({ tipo: "prueba", ref: `${MARCA}:${i}`, email: "nadie@demo.test", estado: "enviado" })),
  );
  expect(error, error?.message).toBeNull();
};
const vaciarElTope = () => servicio.from("correos_enviados").delete().eq("tipo", "prueba").like("ref", `${MARCA}:%`);
test.afterAll(vaciarElTope);

async function sinTutorial(pagina: Page) {
  await pagina.context().addInitScript(() => {
    try {
      localStorage.setItem("jauria:sin-tutorial", "1");
      // «Web del club»: las pruebas de siempre usan «Todo en una pantalla»; la del paso a paso lo cambia.
      if (!localStorage.getItem("jauria:web-del-club")) localStorage.setItem("jauria:web-del-club", "todo");
    } catch {}
  });
}

const pedirContrasena = async (page: Page, email: string) => {
  await page.goto("/recuperar");
  await page.getByLabel("Tu email").fill(email);
  await page.getByRole("button", { name: "Mandarme el enlace" }).click();
  const aviso = page.getByText(/te acabamos de mandar un correo/);
  await expect(aviso).toBeVisible();
  return aviso.innerText();
};

test("pedir la contraseña dice lo mismo exista o no la cuenta, también a la segunda", async ({ page }) => {
  const email = "socio3@demo.test";
  const antes = Date.now();
  const dichos = [await pedirContrasena(page, email), await pedirContrasena(page, email), await pedirContrasena(page, `${MARCA}@demo.test`), await pedirContrasena(page, `${MARCA}@demo.test`)];
  expect(new Set(dichos).size).toBe(1);
  // Y a quien tiene cuenta le llega uno, no dos.
  await expect(async () => {
    expect((await buzon(`to:${email} subject:"Pon una contraseña nueva"`)).filter((m) => Date.parse(m.Created) >= antes - 2000)).toHaveLength(1);
  }).toPass({ timeout: 15_000 });
  expect(await buzon(`to:${MARCA}@demo.test`)).toHaveLength(0);
});

test("la víspera, el recordatorio llega también a los inscritos, y la repesca no lo repite", async ({ request }) => {
  const FUERA = `fuera${MARCA}@demo.test`;
  expect((await request.get("/api/cron/correos/repesca")).status()).toBe(401);
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: CLUB, titulo: `Víspera ${MARCA}`, fecha: new Date(Date.now() + 86_400_000).toISOString(), punto_encuentro: "Venta de la prueba",
    encuentro_lat: 36.84, encuentro_lon: -2.46, creado_por: LLEVA,
  }).select("id").single();
  expect(error, error?.message).toBeNull();
  try {
    await servicio.from("asistencias").upsert({ salida_id: salida!.id, usuario_id: LLEVA, club_id: CLUB });
    // Directo a la tabla: el paso por la pantalla de inscribirse tiene su prueba.
    const { error: e2 } = await servicio.from("inscripciones").insert([
      { salida_id: salida!.id, club_id: CLUB, nombre: "Lola De Fuera", email: FUERA },
      { salida_id: salida!.id, club_id: CLUB, nombre: "Con Cuenta", usuario_id: VA },
      // La misma persona que la lleva, inscrita además sin entrar: recibe solo la suya.
      { salida_id: salida!.id, club_id: CLUB, nombre: "Marta Sin Entrar", email: "ruta@demo.test" },
    ]);
    expect(e2, e2?.message).toBeNull();
    expect((await tarea(request, "/repesca")).fallos).toEqual([]);
    const mandados = async () => ((await servicio.from("correos_enviados").select("usuario_id, email, tipo, estado").like("ref", `${salida!.id}:%`)).data ?? []);
    const primeros = await mandados();
    expect(primeros.map((c) => `${c.tipo} ${c.estado}`)).toEqual(Array(3).fill("recordatorio enviado"));
    expect(primeros.filter((c) => c.usuario_id).map((c) => c.usuario_id).sort()).toEqual([LLEVA, VA].sort());
    expect(primeros.find((c) => !c.usuario_id)?.email).toBe(FUERA);
    // El de fuera no lleva a una pantalla de dentro, que no puede abrir.
    const [correo] = await buzon(`to:${FUERA}`);
    const { HTML, Text } = (await (await fetch(`${BUZON}/message/${correo!.ID}`)).json()) as { HTML: string; Text: string };
    expect(HTML).toContain("Cómo llegar");
    expect(HTML).not.toContain(`/salidas/${salida!.id}`);
    // Ni los nombres de quienes van (no los ve en ningún otro sitio) ni «Todavía nadie» a quien va.
    const { data: lleva } = await servicio.from("perfiles").select("nombre, mote").eq("id", LLEVA).single();
    for (const n of [lleva!.nombre.split(" ")[0], lleva!.mote].filter(Boolean)) for (const v of [HTML, Text]) expect(v).not.toContain(n);
    expect(Text).not.toContain("Todavía nadie");
    await tarea(request, "/repesca");
    expect(await mandados()).toHaveLength(3);
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

test("si el correo de la invitación no sale, se dice; y la administración se entera", async ({ page, request }) => {
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const invitado = `invitado${MARCA}@demo.test`;
  await servicio.from("correos_enviados").delete().eq("tipo", "admin_correo");
  await llenarElTope();
  try {
    await sinTutorial(page);
    await page.goto("/entrar?club=demo");
    await page.getByLabel("Email").fill("junta@demo.test");
    await page.getByLabel("Contraseña").fill("Jauria-local-2026");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    await page.goto("/c/demo/junta/invitar?como=persona");
    await page.getByLabel("Nombre de la persona").fill("Sin Correo");
    await page.getByLabel("Email (opcional)").fill(invitado);
    await page.getByRole("button", { name: "Crear invitación" }).click();
    await expect(page.getByText(/El correo con la invitación no ha salido/)).toBeVisible();
    await expect(page.getByText(/Ya le hemos mandado/)).toHaveCount(0);
    // El aviso sale aunque el fallo sea haber llegado al tope.
    await tarea(request, "/repesca");
    const { data: aviso } = await servicio.from("correos_enviados").select("estado").eq("tipo", "admin_correo").eq("ref", hoy);
    expect(aviso).toEqual([{ estado: "enviado" }]);
  } finally {
    await vaciarElTope();
    await servicio.from("invitaciones").delete().eq("email", invitado);
    await servicio.from("correos_enviados").delete().eq("email", invitado);
  }
});

test("si se corta con el correo ya mandado no se repite, y si no se pudo conectar, sí", async () => {
  let mandados = 0;
  const servidor = createServer((c) => {
    let enDatos = false;
    c.on("error", () => undefined);
    c.write("220 prueba\r\n");
    c.on("data", (d) => {
      for (const linea of d.toString().split("\r\n").filter(Boolean)) {
        if (enDatos) {
          if (linea === ".") { mandados++; c.destroy(); }
        } else if (/^DATA/i.test(linea)) { enDatos = true; c.write("354 venga\r\n"); }
        else c.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  const port = (servidor.address() as { port: number }).port;
  const t = nodemailer.createTransport({ host: "127.0.0.1", port, ignoreTLS: true });
  await expect(mandar(t, { from: "a@demo.test", to: "b@demo.test", subject: "x", text: "x" })).rejects.toThrow();
  expect(mandados).toBe(1);
  await new Promise((ok) => servidor.close(ok));
  // Y ahora no hay nadie en ese puerto.
  let intentos = 0;
  await expect(mandar({ sendMail: (m: object) => (intentos++, t.sendMail(m)) } as never, { from: "a@demo.test", to: "b@demo.test", text: "x" })).rejects.toThrow();
  expect(intentos).toBe(2);
});

test("si el servidor de correo dice «ahora no», se prueba otra vez; si dice que no, no se insiste", async () => {
  for (const [codigo, veces] of [[421, 2], [550, 1]] as const) {
    let intentos = 0;
    // Un servidor de correo de mentira: rechaza al primer remitente y acepta los siguientes.
    const servidor = createServer((c) => {
      let enDatos = false;
      c.on("error", () => undefined);
      c.write("220 prueba\r\n");
      c.on("data", (d) => {
        for (const linea of d.toString().split("\r\n").filter(Boolean)) {
          if (enDatos) {
            if (linea === ".") { enDatos = false; c.write("250 ok\r\n"); }
          } else if (/^MAIL/i.test(linea)) c.write(++intentos === 1 ? `${codigo} ahora no\r\n` : "250 ok\r\n");
          else if (/^DATA/i.test(linea)) { enDatos = true; c.write("354 venga\r\n"); }
          else if (/^QUIT/i.test(linea)) c.end("221 adios\r\n");
          else c.write("250 ok\r\n");
        }
      });
    });
    await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
    const t = nodemailer.createTransport({ host: "127.0.0.1", port: (servidor.address() as { port: number }).port, ignoreTLS: true });
    const r = await mandar(t, { from: "a@demo.test", to: "b@demo.test", subject: "x", text: "x" }).then(() => "sale", () => "falla");
    expect([r, intentos]).toEqual([veces === 2 ? "sale" : "falla", veces]);
    servidor.close();
  }
});
