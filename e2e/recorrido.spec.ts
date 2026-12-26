import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page, request as playwrightRequest } from "@playwright/test";
import { createHash, createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { crc32, deflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { claveDeSitio, dondeRepite } from "../lib/ruta-por-carretera";

// Usuarios y datos de supabase/seed.sql. `socio4` (Toni Herrera) no está apuntado a nada en los datos de ejemplo.
const CONTRASENA = "Jauria-local-2026";
const SALIDA = "Ruta de los pueblos blancos";
const TITULO_DE_PRUEBA = "Prueba de recorrido";

// Las noticias que escribe la prueba se retiran al acabar (como junta, con sus permisos de siempre),
// para que los datos de ejemplo sigan limpios para enseñar.
const NOMBRE_INVITADO = "Invitado de Recorrido";
const DOMINIO_INVITADO = "@recorrido.test";

test.afterAll(async () => {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  await supabase.auth.signInWithPassword({ email: "junta@demo.test", password: CONTRASENA });
  await supabase.from("noticias").delete().like("titulo", `${TITULO_DE_PRUEBA} %`);
  await supabase.auth.signOut();

  // La cuenta y la invitación que crea la prueba del alta: solo se pueden retirar con la clave de servicio local.
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await servicio.auth.admin.listUsers({ perPage: 200 });
  for (const usuario of data?.users ?? []) {
    if (usuario.email?.endsWith(DOMINIO_INVITADO)) await servicio.auth.admin.deleteUser(usuario.id);
  }
  await servicio.from("invitaciones").delete().eq("nombre", NOMBRE_INVITADO);
  await servicio.from("incidencias").delete().like("texto", `${TITULO_DE_PRUEBA} %`);
  await servicio.from("cuotas").delete().like("nombre", `${TITULO_DE_PRUEBA} %`);
  await servicio.from("movimientos").delete().like("concepto", `${TITULO_DE_PRUEBA} %`);
  await servicio.from("clubes").delete().eq("slug", "club-recorrido");
});

// Código de 6 cifras de una app de códigos (TOTP, RFC 6238) a partir de la clave que enseña la pantalla.
function codigoDelMovil(clave: string) {
  const alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const letra of clave.replace(/=+$/, "").toUpperCase()) bits += alfabeto.indexOf(letra).toString(2).padStart(5, "0");
  const secreto = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac("sha1", secreto).update(contador).digest();
  const desde = hmac[hmac.length - 1]! & 0xf;
  return String((hmac.readUInt32BE(desde) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

// La administración de ejemplo, con el segundo paso: se le quita el que tuviera y se da de alta otra vez.
async function quitarCodigoAlAdmin() {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ADMIN = "10000000-0000-4000-8000-000000000099";
  const { data } = await servicio.auth.admin.mfa.listFactors({ userId: ADMIN });
  for (const f of data?.factors ?? []) await servicio.auth.admin.mfa.deleteFactor({ id: f.id, userId: ADMIN });
}

async function entrarComoAdmin(pagina: Page) {
  await sinTutorial(pagina);
  await quitarCodigoAlAdmin();

  await pagina.goto("/entrar");
  await pagina.getByLabel("Email").fill("admin@jauria.test");
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(/\/admin$/);
  const clave = (await pagina.getByTestId("clave-dos-pasos").textContent())!.trim();
  await pagina.getByLabel("Código de 6 cifras").fill(codigoDelMovil(clave));
  await pagina.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(pagina.getByRole("link", { name: "Nuevo club" })).toBeVisible();
}

// Las confirmaciones («¿Seguro que…?») se aceptan: sin esto, Playwright las rechaza y la acción no se hace.
test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => void d.accept().catch(() => {}));
  await sinTutorial(page);
});

// «Salir» está en Perfil (no en la cabecera): se va al perfil del club en el que se esté y se pulsa.
async function salirDeLaCuenta(pagina: Page) {
  const club = new URL(pagina.url()).pathname.match(/^\/c\/([^/]+)/)?.[1] ?? "demo";
  await pagina.goto(`/c/${club}/perfil`);
  await pagina.getByRole("button", { name: "Salir de mi cuenta" }).click();
  await pagina.waitForURL((u) => !u.pathname.includes("/perfil"));
}

// El tutorial de la primera vez (y el de las novedades) taparía las pantallas: en las pruebas se apaga, salvo en la suya.
async function sinTutorial(pagina: Page) {
  await pagina.context().addInitScript(() => {
    try {
      localStorage.setItem("jauria:sin-tutorial", "1");
      // «Web del club»: las pruebas de siempre usan «Todo en una pantalla»; la del paso a paso lo cambia.
      if (!localStorage.getItem("jauria:web-del-club")) localStorage.setItem("jauria:web-del-club", "todo");
    } catch {}
  });
}

async function entrar(pagina: Page, email: string) {
  await sinTutorial(pagina);
  await pagina.goto("/entrar?club=demo");
  await pagina.getByLabel("Email").fill(email);
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(/\/c\/demo\/inicio$/);
}

/** Entrar con alguien de otro club (Cabo Mayor): acaba en el inicio de su club. */
async function entrarEnNorte(pagina: Page, email: string) {
  await sinTutorial(pagina);
  await pagina.goto("/entrar?club=ejemplo-norte");
  await pagina.getByLabel("Email").fill(email);
  await pagina.getByLabel("Contraseña").fill(CONTRASENA);
  await pagina.getByRole("button", { name: "Entrar" }).click();
  await expect(pagina).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
}

/** Las opciones de un mensaje del chat (en el móvil se mantiene pulsado; el botón pequeño hace lo mismo). */
async function opcionDelMensaje(mensaje: Locator, opcion: string) {
  await mensaje.getByRole("button", { name: "Más opciones del mensaje" }).first().click();
  await mensaje.getByRole("button", { name: opcion }).click();
}

test("la web pública del club se ve sin entrar y no enseña lo de los socios", async ({ page, request }) => {
  await page.goto("/c/demo");
  // Las cifras del último año y los datos para buscadores (con las salidas abiertas como eventos).
  await expect(page.getByRole("region", { name: "En cifras" })).toContainText("Salidas en un año");
  const paraBuscadores = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(paraBuscadores["@graph"][0].name).toBe("Motoclub Viento Sur");
  expect(paraBuscadores["@graph"].some((x: { "@type": string }) => x["@type"] === "Event")).toBe(true);
  // Las migas para Google (Jauría › Clubes y grupos › provincia › club) y el nombre con el pueblo, como se busca.
  const migas = paraBuscadores["@graph"].find((x: { "@type": string }) => x["@type"] === "BreadcrumbList");
  expect(migas.itemListElement.at(-1).name).toBe("Motoclub Viento Sur");
  expect(paraBuscadores["@graph"][0].alternateName?.[0]).toMatch(/^Motoclub Viento Sur \S/);
  await expect(page.getByRole("heading", { level: 1, name: "Motoclub Viento Sur" })).toBeVisible();
  await expect(page.getByText("Ya hay fecha para la concentración de primavera")).toBeVisible();
  await expect(page.getByText(SALIDA)).toBeVisible();
  // Las últimas rutas hechas, con sus km y cuántas motos fueron.
  const hechas = page.getByRole("region", { name: "Rutas que hemos hecho" });
  await expect(hechas).toContainText("Ruta de otoño por la costa");
  await expect(hechas).toContainText("97 km");
  // Solo para socios: ni la noticia de la cuota ni la cena del local.
  await expect(page.getByText("Cuota de 2027")).toHaveCount(0);
  await expect(page.getByText("Cena de socios en el local")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Quiero unirme" })).toBeVisible();
  // El calendario del club para suscribirse: las salidas abiertas, y nada de lo de los socios.
  await expect(page.getByRole("link", { name: "iPhone y otros calendarios" })).toHaveAttribute("href", /^webcal:\/\/.+\/c\/demo\/calendario\.ics$/);
  const calendario = await request.get("/c/demo/calendario.ics");
  expect(calendario.headers()["content-type"]).toContain("text/calendar");
  const ics = await calendario.text();
  expect(ics).toContain("X-WR-CALNAME:Salidas de Motoclub Viento Sur");
  expect(ics).toContain(SALIDA);
  expect(ics).not.toContain("Cena de socios en el local");

  // En el ordenador, dos columnas: lo que se lee a la izquierda y «Quiero unirme» a la derecha, a la misma altura.
  await page.setViewportSize({ width: 1440, height: 900 });
  const salidas = (await page.getByRole("heading", { name: "Próximas salidas abiertas" }).boundingBox())!;
  const unirme = (await page.getByRole("heading", { name: "Quiero unirme" }).boundingBox())!;
  expect(unirme.x).toBeGreaterThan(salidas.x + 500);
  expect(Math.abs(unirme.y - salidas.y)).toBeLessThan(5);
});

test("un club sin salidas abiertas también ofrece su calendario", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "ejemplo-norte").single();
  const { data: abiertas } = await servicio.from("salidas").select("id").eq("club_id", club!.id).eq("abierta", true);
  const ids = (abiertas ?? []).map((s) => s.id as string);
  try {
    if (ids.length) await servicio.from("salidas").update({ abierta: false }).in("id", ids);
    await page.goto("/c/ejemplo-norte");
    await expect(page.getByText("Ahora no hay ninguna salida abierta a la vista.")).toBeVisible();
    await expect(page.getByRole("link", { name: "iPhone y otros calendarios" })).toHaveAttribute("href", /\/c\/ejemplo-norte\/calendario\.ics$/);
  } finally {
    if (ids.length) await servicio.from("salidas").update({ abierta: true }).in("id", ids);
  }
});

test("los buscadores: mapa del sitio, páginas por provincia y lo privado fuera", async ({ page, request }) => {
  const mapa = await (await request.get("/sitemap.xml")).text();
  expect(mapa).toContain("/c/demo</loc>");
  expect(mapa).toContain("/clubes/almeria</loc>");
  expect(mapa).not.toContain("/inicio");

  await page.goto("/clubes");
  await page.getByRole("link", { name: "Motoclubs en Almería" }).click();
  await expect(page).toHaveURL(/\/clubes\/almeria$/);
  await expect(page.getByRole("heading", { level: 1, name: "Motoclubs y grupos moteros en Almería" })).toBeVisible();
  await expect(page.getByText("Motoclub Viento Sur").first()).toBeVisible();
  // Como lo lee Google: de la página que manda el servidor.
  expect(await (await request.get("/clubes/almeria")).text()).toMatch(/<link rel="canonical" href="[^"]*\/clubes\/almeria"/);
  // Una provincia sin clubes se ve, pero no se deja a los buscadores.
  await page.goto("/clubes/teruel");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  // La portada lleva las preguntas frecuentes para Google.
  await page.goto("/");
  expect(await page.locator('script[type="application/ld+json"]').first().textContent()).toContain("FAQPage");
});

test("el texto del buscador de clubes cabe entero en un móvil estrecho", async ({ page }) => {
  // «Busca por nombre o localidad» salía cortado a 360 px (23/12/2026).
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/clubes/almeria");
  const buscador = page.getByRole("searchbox", { name: "Buscar club" });
  await expect(buscador).toHaveAttribute("placeholder", "Nombre o localidad");
  const sobra = await buscador.evaluate((e: HTMLInputElement) => {
    const lienzo = document.createElement("canvas").getContext("2d")!;
    const estilo = getComputedStyle(e);
    lienzo.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
    return e.clientWidth - lienzo.measureText(e.placeholder).width;
  });
  expect(sobra).toBeGreaterThan(0);
});

test("el ejemplo de «El grupo en ruta» de la portada se lee entero en el móvil", async ({ page }) => {
  // «a 0,4 km de quien abre» salía cortado con puntos suspensivos (23/12/2026).
  await page.goto("/");
  const linea = page.getByText("Directo: hace 1 min, a 0,4 km de quien abre");
  await linea.scrollIntoViewIfNeeded();
  expect(await linea.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
});

test("en un móvil pequeño, el botón de crear el grupo se ve sin bajar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.locator("#cta-principal").getByRole("link", { name: "Crea tu club o grupo" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("ponen su nombre y tocan «Voy», sin crearse cuenta")).toBeVisible();
  // En uno normal, además, asoma la muestra de la app.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Próxima salida · faltan 3 días").first()).toBeInViewport();
});

test("en el móvil más estrecho ni la portada ni la web de un club se van de lado", async ({ page }) => {
  // A 320 px sobraban 13 px en la portada (el carné del móvil de muestra) y 3 en la web de un club con un correo
  // largo (24/12/2026).
  await page.setViewportSize({ width: 320, height: 640 });
  for (const ruta of ["/", "/c/demo"]) {
    await page.goto(ruta);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), ruta).toBeLessThanOrEqual(320);
  }
});

test("la víspera, a quien lleva una salida sin punto en el mapa le llega un solo correo, y a los demás el recordatorio", async ({ request }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const LLEVA = "10000000-0000-4000-8000-000000000004";
  const VA = "10000000-0000-4000-8000-000000000007";
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: CLUB,
    titulo: `${TITULO_DE_PRUEBA} víspera`,
    fecha: new Date(Date.now() + 86_400_000).toISOString(),
    punto_encuentro: "Venta de la prueba",
    abrir_obligatorio: true,
    creado_por: LLEVA,
  }).select("id").single();
  expect(error, error?.message).toBeNull();
  try {
    const { error: e2 } = await servicio.from("asistencias").upsert([LLEVA, VA].map((usuario_id) => ({ salida_id: salida!.id, usuario_id, club_id: CLUB })));
    expect(e2, e2?.message).toBeNull();
    const r = await request.get("/api/cron/correos", { headers: { Authorization: `Bearer ${process.env.CRON_SECRET ?? "prueba-local"}` }, timeout: 50_000 });
    // Lo de Brevo tiene su prueba (bajas-en-brevo.spec.ts): aquí no hay quien le conteste.
    expect(((await r.json()).fallos as string[]).filter((f) => f !== "bajas en Brevo")).toEqual([]);
    const { data } = await servicio.from("correos_enviados").select("usuario_id, tipo").like("ref", `${salida!.id}:%`);
    const de = (quien: string) => (data ?? []).filter((c) => c.usuario_id === quien).map((c) => c.tipo);
    expect(de(LLEVA)).toEqual(["sin_punto"]);
    expect(de(VA)).toEqual(["recordatorio"]);
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

test("la privacidad se lee sin entrar y cuenta lo de la nevera en limpio", async ({ page }) => {
  await page.goto("/privacidad");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Nevera:/)).toBeVisible();
  // Sin dos paréntesis seguidos (auditoría del 12/12/2026).
  await expect(page.getByText(/\) \(qué, cuántos/)).toHaveCount(0);
  await expect(page.getByText(/la cámara solo lee el código: no se guarda ninguna imagen/)).toBeVisible();
  // Dice que cualquiera puede activar el código del móvil y dónde (auditoría del 19/12/2026).
  await expect(page.getByText(/Tú también puedes proteger tu cuenta con la verificación en dos pasos/)).toBeVisible();
});

test("los textos legales se abren desde el pie y se enlazan entre sí, sin entrar", async ({ page }) => {
  // Lo pide la ley: aviso legal, privacidad y cookies a un toque desde cualquier pantalla (pendiente del 12/12/2026).
  for (const desde of ["/", "/c/demo"]) {
    await page.goto(desde);
    const enlace = page.getByRole("link", { name: "Aviso legal", exact: true }).last();
    await expect(enlace).toBeVisible();
    await enlace.click();
    await expect(page).toHaveURL(/\/aviso-legal$/);
    await expect(page.getByRole("heading", { level: 1, name: "Aviso legal" })).toBeVisible();
  }
  const textos = page.getByRole("navigation", { name: "Textos legales" });
  for (const [nombre, ruta] of [["Privacidad", "/privacidad"], ["Cookies", "/cookies"], ["Aviso legal", "/aviso-legal"]] as const) {
    await textos.getByRole("link", { name: nombre, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${ruta}$`));
    await expect(page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();
    await expect(page.getByText(/Última revisión:/)).toBeVisible();
  }
  for (const ruta of ["/aviso-legal", "/privacidad", "/cookies"]) {
    expect((await page.request.get(ruta)).status()).toBe(200);
  }
});

test("al reportar una salida se dice antes quién verá que lo mandas tú, sin mandar nada", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Salidas" })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(SALIDA) }).click();
  await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();
  // Auditoría del 17/12/2026: se avisa de que quien organiza ve quién lo manda ANTES de enviarlo, no después.
  await page.getByRole("button", { name: "Reportar esta salida" }).click();
  const hoja = page.getByRole("dialog", { name: "Reportar esta salida" });
  await expect(hoja.getByText("Quien organiza verá que lo mandas tú; la persona reportada, no.")).toBeVisible();
  await hoja.getByRole("button", { name: "Cerrar" }).click();
  await expect(hoja).toBeHidden();
  // Cerrarla no manda nada: el botón sigue ahí y no hay mensaje de enviado.
  await expect(page.getByRole("button", { name: "Reportar esta salida" })).toBeVisible();
});

test("sin sesión, las pantallas del socio mandan a entrar", async ({ page }) => {
  await page.goto("/c/demo/salidas");
  await expect(page).toHaveURL(/\/entrar\?club=demo&siguiente=/);
  // Y al entrar se vuelve a la pantalla que se había pedido, no al inicio.
  await page.getByLabel("Email").fill("socio@demo.test");
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/salidas$/);
});

test("entrar → ver salida → apuntarse", async ({ page }) => {
  await entrar(page, "socio4@demo.test");
  await expect(page.getByRole("heading", { name: "Hola, Toni" })).toBeVisible();
  // El socio sí ve las noticias internas.
  await expect(page.getByText("Cuota de 2027")).toBeVisible();

  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Salidas" })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(SALIDA) }).click();
  await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();

  // Si una pasada anterior se quedó a medias, se deja como al principio.
  const yaNoVoy = page.getByRole("button", { name: "Ya no voy" });
  const meApunto = page.getByRole("button", { name: "Me apunto" });
  await expect(yaNoVoy.or(meApunto)).toBeVisible();
  if (await yaNoVoy.isVisible()) {
    await yaNoVoy.click();
    await expect(meApunto).toBeVisible();
  }
  const quienVa = page.getByRole("list").filter({ hasText: "Martuki" });
  await expect(quienVa.getByText("Toni Herrera")).toHaveCount(0);

  await meApunto.click();
  await expect(page.getByText("Vas a esta salida")).toBeVisible();
  await expect(quienVa.getByText("Toni Herrera")).toBeVisible();

  // Y se deja como estaba, para poder repetir la prueba.
  await yaNoVoy.click();
  await expect(meApunto).toBeVisible();
  await expect(quienVa.getByText("Toni Herrera")).toHaveCount(0);
});

test("en el inicio, la próxima salida con «Me apunto» a un toque y los cuatro cuadros", async ({ page }) => {
  await entrar(page, "socio4@demo.test");
  const proxima = page.getByRole("region", { name: "Próxima salida" });
  await expect(proxima.getByRole("heading", { name: SALIDA })).toBeVisible();
  await expect(proxima).toContainText(/faltan\s\d+\sdías/);
  // Los cuadros: el ranking, el chat, el reto del mes y Mi taller (cada uno lleva a su sitio).
  const cuadros = page.getByRole("navigation", { name: "De un vistazo" });
  await expect(cuadros.getByRole("link").filter({ hasText: "Ranking" })).toHaveAttribute("href", "/c/demo/ranking");
  await expect(cuadros.getByRole("link").filter({ hasText: "Chat" })).toHaveAttribute("href", "/c/demo/chat");
  await expect(cuadros.getByRole("link").filter({ hasText: "Mi taller" })).toHaveAttribute("href", "/c/demo/taller/empezar");
  // Sin nada apuntado en Mi taller no está «Al día»: le pregunta por la ITV y lleva a las tres preguntas.
  await expect(cuadros.getByRole("link").filter({ hasText: "Mi taller" })).toContainText("¿La ITV?");
  // Con un papel subido (la póliza) ya no está vacío, aunque no haya fechas apuntadas (auditoría del 20/12/2026).
  {
    const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const usuario = (await servicio.auth.admin.listUsers({ perPage: 1000 })).data.users.find((x) => x.email === "socio4@demo.test")!.id;
    const { data: moto } = await servicio.from("motos").insert({ usuario_id: usuario, nombre: "Moto de la prueba del taller" }).select("id").single();
    try {
      const { error } = await servicio
        .from("taller_papeles")
        .insert({ usuario_id: usuario, moto_id: moto!.id, clase: "seguro", ruta: `u/${usuario}/p.prueba-${Date.now()}.pdf`, nombre_fichero: "poliza.pdf", tipo: "application/pdf", bytes: 1000 });
      expect(error).toBeNull();
      await page.reload();
      await expect(cuadros.getByRole("link").filter({ hasText: "Mi taller" })).toContainText("Al día");
      await expect(cuadros.getByRole("link").filter({ hasText: "Mi taller" })).toHaveAttribute("href", "/c/demo/taller");
    } finally {
      await servicio.from("motos").delete().eq("id", moto!.id);
    }
  }

  try {
    await proxima.getByRole("button", { name: "Me apunto" }).click();
    await expect(proxima.getByRole("link", { name: /Ya vas/ })).toBeVisible();
    // En la salida, la barra de abajo dice «Ya vas» y lleva «Cómo llegar» si hay punto en el mapa.
    await proxima.getByRole("link", { name: /Ya vas/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();
    await expect(page.getByText("Vas a esta salida")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ya vas", exact: true })).toBeVisible();
  } finally {
    // Se deja como estaba.
    await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000001");
    const yaNoVoy = page.getByRole("button", { name: "Ya no voy" });
    if (await yaNoVoy.isVisible()) {
      await yaNoVoy.click();
      await expect(page.getByRole("button", { name: "Me apunto" })).toBeVisible();
    }
  }
});

test("la junta publica una noticia y el socio raso no tiene panel", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel de la junta" })).toBeVisible();

  const titulo = `${TITULO_DE_PRUEBA} ${Date.now()}`;
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Texto").fill("Noticia escrita por la prueba automática.");
  await page.getByRole("button", { name: "Publicar noticia" }).click();
  await expect(page.getByText("Noticia publicada. Solo la ve la gente de dentro.")).toBeVisible();

  await page.getByRole("link", { name: "Inicio", exact: true }).click();
  await expect(page.getByText(titulo)).toBeVisible();

  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  await entrar(page, "socio@demo.test");
  await expect(page.getByRole("link", { name: "Junta", exact: true })).toHaveCount(0);
  await page.goto("/c/demo/junta");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
});

test("la junta invita y la persona invitada se crea la cuenta y entra en el club", async ({ page, browser }) => {
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByRole("link", { name: /^A una persona/ }).click();
  await page.getByLabel("Nombre de la persona").fill(NOMBRE_INVITADO);
  await page.getByRole("button", { name: "Crear invitación" }).click();

  // La pantalla de la invitación: enlace para pasarlo y código para enseñarlo.
  await expect(page.getByRole("heading", { level: 1, name: `Invitación para ${NOMBRE_INVITADO}` })).toBeVisible();
  await expect(page.getByRole("img", { name: "Código QR de la invitación" })).toBeVisible();
  // Sin email no se ha mandado nada por correo: no se dice.
  await expect(page.getByText("Ya le hemos mandado la invitación a su correo.", { exact: false })).toHaveCount(0);
  const enlace = (await page.getByTestId("enlace-invitacion").innerText()).trim();
  expect(enlace).toContain("/c/demo/unirse/");
  const ruta = new URL(enlace).pathname;

  // En sus invitaciones, la junta la ve «Sin abrir»; en cuanto la persona abre el enlace, «Abierta» (auditoría 15/12/2026).
  await page.goto("/c/demo/junta#invitaciones");
  const fila = page.getByRole("link", { name: new RegExp(NOMBRE_INVITADO) });
  await expect(fila).toContainText("Sin abrir");
  // Pedir la página sin abrirla en un móvil (como la vista previa de WhatsApp al mandar el enlace) no cuenta.
  expect((await page.request.get(ruta)).ok()).toBe(true);
  await page.reload();
  await expect(fila).toContainText("Sin abrir");
  const invitada = await browser.newPage();
  await invitada.goto(ruta);
  await expect(invitada.getByRole("heading", { level: 1, name: "Motoclub Viento Sur" })).toBeVisible();
  await expect.poll(async () => {
    await page.reload();
    return fila.innerText();
  }).toContain("Abierta");
  await invitada.close();

  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // La persona invitada abre el enlace, sin cuenta.
  await page.goto(ruta);
  await expect(page.getByRole("heading", { level: 1, name: "Motoclub Viento Sur" })).toBeVisible();
  await expect(page.getByLabel("Nombre y apellidos")).toHaveValue(NOMBRE_INVITADO);
  await page.getByLabel("Email").fill(`invitado-${Date.now()}${DOMINIO_INVITADO}`);
  await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
  await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();

  // Entra directamente en el club y ve lo de los socios.
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  await expect(page.getByRole("heading", { name: "Hola, Invitado" })).toBeVisible();
  // Los primeros pasos hablan sin género: no se sabe cómo quiere que le nombren.
  await expect(page.getByText("Cinco minutos y ya sales a rodar.")).toBeVisible();
  // La foto se la piden los primeros pasos: el inicio no repite la tarjeta de «Pon tu foto y la de tu moto».
  await expect(page.getByText("Pon tu foto, para que te reconozcan")).toBeVisible();
  await expect(page.getByRole("link", { name: /Pon tu foto y la de tu moto/ })).toHaveCount(0);
  await expect(page.getByText("Cuota de 2027")).toBeVisible();
  await expect(page.getByRole("link", { name: "Junta", exact: true })).toHaveCount(0);

  // El enlace era para una sola persona: ya no sirve.
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goto(ruta);
  await expect(page.getByText("Esta invitación ya no sirve")).toBeVisible();
});

test("quien dice su moto al crearse la cuenta ya tiene hecho «Apunta tu moto»", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByRole("link", { name: /^A una persona/ }).click();
  await page.getByLabel("Nombre de la persona").fill(NOMBRE_INVITADO);
  await page.getByRole("button", { name: "Crear invitación" }).click();
  const ruta = new URL((await page.getByTestId("enlace-invitacion").innerText()).trim()).pathname;
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  await page.goto(ruta);
  await page.getByLabel("Email").fill(`moto-${Date.now()}${DOMINIO_INVITADO}`);
  await page.getByLabel("Tu moto (opcional)").fill("Honda Transalp");
  await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
  await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  // Auditoría del 6/12/2026: se quedaba pendiente aunque ya la hubiera dicho.
  await expect(page.getByText("Llevas 1 de 6. ¡Vas muy bien!")).toBeVisible();
  await expect(page.getByRole("link", { name: /Pon cuándo te caduca la ITV/ })).toHaveAttribute("href", /\/taller\/empezar$/);
});

test("al crear una salida sin el punto en el mapa se avisa de que sin él no se podrá abrir", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByLabel("Nombre de la salida").fill("Salida sin punto en el mapa");
  const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera de Tabernas");
  await page.getByRole("button", { name: "Crear la salida" }).click();
  // Tras crearla, a la salida: arriba, «Prepara la salida» empieza por el punto en el mapa.
  await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
  const id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  try {
    await expect(page.getByText("Salida creada: ya se pueden apuntar.")).toBeVisible();
    const preparar = page.getByRole("region", { name: "Prepara la salida" });
    await expect(preparar.getByText(/será el sitio donde pulses «Estoy aquí»/)).toBeVisible();
    await page.goto(`/c/demo/salidas/${id}/editar`);
    // Auditoría del 6/12/2026: decía «Si quieres, marca el punto» y se dejaba para luego.
    await expect(page.getByText(/Marca el punto de encuentro en el mapa, más abajo, para que los demás sepan llegar/)).toBeVisible();
    await expect(page.getByText(/Si quieres, marca/)).toHaveCount(0);
    // Si la corrige enseguida y guarda, el aviso ya no dice «Salida creada» sino que se han guardado los cambios
    // (auditoría del 18/12/2026).
    await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera de Tabernas, la de la salida");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForURL(new RegExp(`/c/demo/salidas/${id}$`));
    await expect(page.getByText("Cambios guardados.")).toBeVisible();
    await expect(page.getByText("Salida creada: ya se pueden apuntar.")).toHaveCount(0);
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("al crear una salida, un toque en un sitio de siempre pone el nombre y el punto en el mapa", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  // El club ya ha quedado ahí otras veces (seed): sale debajo del punto de encuentro.
  const habitual = page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first();
  await expect(habitual).toBeVisible();
  await expect(page.getByTestId("estado-punto")).toContainText("Toca el mapa donde quedáis");
  await habitual.click();
  await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue(/Gasolinera de la rotonda/);
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en");
  await expect(habitual).toHaveAttribute("aria-pressed", "true");
  // Las paradas también se ponen al crearla.
  await page.getByRole("button", { name: "+ Comida" }).click();
  await expect(page.getByLabel("Dónde (opcional)")).toBeVisible();
});

test("al crear una salida, las paradas de siempre del club se ponen con un toque y las nuevas se apuntan solas", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const club = "c0000000-0000-4000-8000-000000000001";
  // El club ya ha parado en estos sitios (la lista se llena sola al guardar salidas; aquí se pone a mano).
  await servicio.from("paradas_del_club").delete().eq("club_id", club);
  const { error } = await servicio.from("paradas_del_club").insert([
    { club_id: club, tipo: "desayuno", sitio: "Bar La Parada", veces: 5 },
    { club_id: club, tipo: "desayuno", sitio: "Venta Los Arcos", veces: 2 },
    { club_id: club, tipo: "comida", sitio: "Venta El Puerto", veces: 3 },
  ]);
  expect(error).toBeNull();
  let id: string | null = null;
  try {
    await entrar(page, "ruta@demo.test");
    await page.goto("/c/demo/salidas/nueva");
    await page.getByLabel("Nombre de la salida").fill(`${TITULO_DE_PRUEBA} paradas de siempre`);
    const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.locator(`[data-dia="${dia}"]`).click();
    await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera de Tabernas");

    // Al añadir el desayuno ya va puesto el sitio más usado, y los otros se eligen con un toque.
    await page.getByRole("button", { name: "+ Desayuno" }).click();
    const sitio = page.getByLabel("Dónde (opcional)");
    await expect(sitio).toHaveValue("Bar La Parada");
    const deSiempre = page.getByRole("group", { name: "Sitios de siempre para desayuno" });
    await expect(deSiempre.getByRole("button")).toHaveCount(2);
    await deSiempre.getByRole("button", { name: "Venta Los Arcos" }).click();
    await expect(sitio).toHaveValue("Venta Los Arcos");
    await expect(deSiempre.getByRole("button", { name: "Venta Los Arcos" })).toHaveAttribute("aria-pressed", "true");
    // Un café: el club no tiene ninguno de siempre, se escribe a mano.
    await page.getByRole("button", { name: "+ Café" }).click();
    await expect(page.getByRole("group", { name: "Sitios de siempre para café" })).toHaveCount(0);
    await page.getByLabel("Dónde (opcional)").nth(1).fill("Mirador del Collado");

    await page.getByRole("button", { name: "Crear la salida" }).click();
    await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
    id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
    // Al guardarla, el desayuno suma una vez y el café nuevo entra en la lista.
    const { data } = await servicio.from("paradas_del_club").select("tipo, sitio, veces").eq("club_id", club).order("sitio");
    expect(data).toEqual(
      expect.arrayContaining([
        { tipo: "desayuno", sitio: "Venta Los Arcos", veces: 3 },
        { tipo: "cafe", sitio: "Mirador del Collado", veces: 1 },
      ]),
    );
  } finally {
    if (id) await servicio.from("salidas").delete().eq("id", id);
    await servicio.from("paradas_del_club").delete().eq("club_id", club);
  }
});

test("al crear una salida, se repite con un toque una ruta que el club ya hizo", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Una de antes" }).click();
  const antes = page.getByTestId("rutas-de-antes");
  await expect(antes.getByRole("button")).toHaveCount(3);
  await expect(antes.getByRole("button", { name: /Ruta de los pueblos blancos.*90 km/ })).toBeVisible();
  await antes.getByRole("button", { name: /Ruta de otoño por la costa/ }).click();
  await expect(page.getByTestId("estado-ruta")).toContainText("Ruta de otoño por la costa");
  await expect(antes.getByRole("button", { name: /Ruta de otoño por la costa/ })).toHaveAttribute("aria-pressed", "true");
  // Viaja con el formulario, y el punto de encuentro se propone donde empieza.
  expect(JSON.parse(await page.locator('input[name="ruta"]').inputValue()).length).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Dónde quedáis" }).click();
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en");
});

test("al crear una salida, la ruta se dibuja tocando el mapa y va por las carreteras", async ({ page }) => {
  // El servidor de rutas es de fuera: aquí contesta la prueba, con un camino que da un rodeo (no es la línea recta).
  let pedidas = 0;
  await page.route("https://routing.openstreetmap.de/**", async (ruta) => {
    pedidas++;
    const [a, b] = new URL(ruta.request().url()).pathname.split("/").pop()!.split(";").map((c) => c.split(",").map(Number));
    await ruta.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        code: "Ok",
        routes: [{ distance: 12345, geometry: { coordinates: [a, [a![0]! + 0.05, a![1]! + 0.05], b] } }],
      }),
    });
  });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first().click();
  await page.getByRole("button", { name: "Seguir con la ruta" }).click();
  // El mismo mapa de antes, no otro.
  await expect(page.getByRole("application")).toHaveCount(1);
  const dibujo = page.getByRole("application", { name: /dibujar la ruta/ });
  await expect(dibujo.locator(".leaflet-container, .leaflet-pane").first()).toBeAttached();
  await expect(page.getByTestId("estado-dibujo")).toContainText("Sale de donde quedáis");
  const tocar = async (x: number, y: number) => {
    // Al pulsar un botón la pantalla se ha podido mover: se mide el mapa cada vez.
    await dibujo.scrollIntoViewIfNeeded();
    const caja = (await dibujo.boundingBox())!;
    await page.mouse.click(caja.x + caja.width * x, caja.y + caja.height * y);
  };
  // El punto de encuentro ya es la salida: con un toque hay ruta, y se guarda sin confirmar nada.
  await tocar(0.8, 0.3);
  await expect(page.getByTestId("estado-ruta")).toContainText(/Ruta dibujada en Jauría\s*Unos [\d,]+ km/);
  await expect(page.getByTestId("estado-dibujo")).toContainText("2 pasos");
  expect(pedidas).toBeGreaterThan(0);
  const guardada = async () => JSON.parse((await page.locator('input[name="ruta"]').inputValue()) || "[]") as number[][];
  expect((await guardada()).length).toBeGreaterThan(2);
  await page.getByRole("button", { name: "Quitar el último" }).click();
  await expect(page.getByTestId("estado-dibujo")).toContainText("Ahora toca el siguiente sitio");
  expect(await guardada()).toHaveLength(0);
  await tocar(0.2, 0.7);
  // Mientras se busca el camino no se puede enviar: la salida nacería sin la ruta.
  await expect(page.getByTestId("estado-dibujo")).toContainText("Buscando el camino");
  expect(await page.locator("form:has(#salida-titulo) input").evaluateAll((v) => v.some((c) => (c as HTMLInputElement).validationMessage.includes("buscando el camino")))).toBe(true);
  await expect(page.getByTestId("estado-dibujo")).toContainText("2 pasos");
  // Se mueve dónde quedáis y la ruta va detrás.
  const antes = (await guardada())[0];
  await page.getByRole("button", { name: "Dónde quedáis" }).click();
  await page.getByRole("application").scrollIntoViewIfNeeded();
  const caja = (await page.getByRole("application").boundingBox())!;
  await page.mouse.click(caja.x + caja.width * 0.4, caja.y + caja.height * 0.25);
  await expect.poll(async () => (await guardada())[0]?.join()).not.toBe(antes!.join());
  const punto = [await page.locator('input[name="encuentro_lat"]').inputValue(), await page.locator('input[name="encuentro_lon"]').inputValue()].map(Number);
  await expect.poll(async () => (await guardada())[0]).toEqual(punto);
  // Quitar la ruta no quita dónde quedáis.
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(page.getByTestId("estado-ruta")).toHaveCount(0);
  expect(Number(await page.locator('input[name="encuentro_lat"]').inputValue())).toBe(punto[0]);
});

/** El servidor de rutas sin autovías, contestado por la prueba: une los pasos con líneas que hacen curvas. */
async function rutasDeMentira(page: Page) {
  const pedidas: number[][][] = [];
  const comprimir = (puntos: number[][]) => {
    let texto = "";
    let antes = [0, 0];
    for (const [lon, lat] of puntos) {
      const ahora = [Math.round(lat! * 1e6), Math.round(lon! * 1e6)];
      for (const eje of [0, 1]) {
        const d = ahora[eje]! - antes[eje]!;
        let v = d < 0 ? -d * 2 - 1 : d * 2;
        for (; v >= 32; v = Math.floor(v / 32)) texto += String.fromCharCode((v % 32) + 32 + 63);
        texto += String.fromCharCode(v + 63);
      }
      antes = ahora;
    }
    return texto;
  };
  await page.route("https://valhalla1.openstreetmap.de/**", async (ruta) => {
    const peticion = JSON.parse(new URL(ruta.request().url()).searchParams.get("json")!);
    expect(peticion.costing_options.motorcycle.use_highways).toBe(0);
    const pasos: number[][] = peticion.locations.map((l: { lat: number; lon: number }) => [l.lon, l.lat]);
    pedidas.push(pasos);
    // Si se le pide esquivar sitios, va por otro lado (más al sur).
    const otra = peticion.exclude_locations ? 0.08 : 0;
    // De ida y de vuelta por los mismos puntos, como el servidor de verdad: se cuenta siempre desde el mismo extremo.
    const tramo = (de: number[], hasta: number[]) => {
      const alReves = de[0]! > hasta[0]!;
      const [a, b] = alReves ? [hasta, de] : [de, hasta];
      const puntos = Array.from({ length: 201 }, (_, t) => {
        const f = t / 200;
        return [a[0]! + (b[0]! - a[0]!) * f + (t % 200 ? Math.sin(t / 2) * 0.0015 : 0), a[1]! + (b[1]! - a[1]!) * f - Math.sin(Math.PI * f) * otra];
      });
      return alReves ? puntos.reverse() : puntos;
    };
    const legs = pasos.slice(1).map((hasta, i) => ({ shape: comprimir(tramo(pasos[i]!, hasta)), summary: { length: 100 / (pasos.length - 1) } }));
    await ruta.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ trip: { status: 0, legs, summary: { length: 100, has_highway: false } } }),
    });
  });
  return pedidas;
}

test("sin saber por dónde, Jauría propone una vuelta de los km que pidas y se puede retocar o volver a la tuya", async ({ page }) => {
  const pedidas = await rutasDeMentira(page);
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first().click();
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Proponme una", exact: true }).click();
  await page.getByRole("button", { name: "Norte" }).click();
  await page.getByRole("button", { name: "Proponme una vuelta" }).click();
  await expect(page.getByTestId("vuelta-propuesta")).toContainText(/^Por .+ y .+\. Si algo no te cuadra/, { timeout: 25_000 });
  await expect(page.getByTestId("estado-dibujo")).toContainText(/[4-7] pasos · .*curvas/, { timeout: 10_000 });
  await expect(page.getByRole("checkbox", { name: "Sin autovías" })).toBeChecked();
  // Sale de donde quedan y vuelve allí, y hacia el norte.
  const ultima = pedidas[pedidas.length - 1]!;
  expect(ultima[ultima.length - 1]).toEqual(ultima[0]);
  expect(Math.max(...ultima.map((p) => p[1]!))).toBeGreaterThan(ultima[0]![1]! + 0.1);
  // Cabe a lo ancho y la ruta se queda en la salida.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByTestId("estado-ruta")).toContainText("Ruta dibujada en Jauría");
});

test("sin cuenta, desde tu pueblo sale una ruta: te la llevas en GPX, la pasas con un enlace y la pones en una salida", async ({ page }) => {
  await rutasDeMentira(page);
  await page.goto("/rutas");
  await page.getByRole("link", { name: /Te propongo una ruta/ }).click();
  await expect(page).toHaveURL(/\/rutas\/cerca-de-ti$/);
  await page.getByLabel("¿De dónde sales?").fill("Berja");
  await page.getByRole("option", { name: /^Berja · Almería/ }).click();
  await page.getByRole("button", { name: "Norte" }).click();
  await page.getByRole("button", { name: "Proponme una vuelta" }).click();
  await expect(page.getByTestId("vuelta-propuesta")).toContainText(/^Por .+ y /, { timeout: 25_000 });
  await expect(page.getByTestId("estado-dibujo")).toContainText(/pasos · unos/, { timeout: 10_000 });
  await page.getByRole("button", { name: "Usar esta ruta" }).click();
  const lista = page.getByTestId("ruta-lista");
  await expect(lista.getByRole("heading", { name: /^Ruta de \d+ km desde Berja$/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const bajada = page.waitForEvent("download");
  await lista.getByRole("button", { name: "Descargar el GPX" }).click();
  expect((await bajada).suggestedFilename()).toMatch(/^ruta-de-\d+-km-desde-berja\.gpx$/);

  // El enlace que se pasa abre la misma, ya dibujada.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await lista.getByRole("button", { name: "Copiar enlace" }).click();
  const enlace = await page.evaluate(() => navigator.clipboard.readText());
  expect(enlace).toMatch(/\/rutas\/cerca-de-ti#por=36\.\d+,-2\.\d+;.+&sin=autovias$/);
  const otra = await page.context().newPage();
  await rutasDeMentira(otra);
  await otra.goto(`/rutas/cerca-de-ti${new URL(enlace).hash}`);
  await expect(otra.getByText("Esta es la ruta.")).toBeVisible();
  await expect(otra.getByTestId("estado-dibujo")).toContainText(/pasos · unos/, { timeout: 10_000 });
  await otra.close();

  // Sin grupo aún: a crear el suyo; y la ruta le espera en este móvil al montar la salida.
  await lista.getByRole("link", { name: "Montar la salida con mi grupo" }).click();
  await expect(page).toHaveURL(/\/crear/);
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: /Poner la que te hiciste: Ruta de \d+ km desde Berja/ }).click();
  await expect(page.getByTestId("estado-ruta")).toContainText("desde Berja");
});

test("quien ya está en otro club abre una invitación, entra con su cuenta de siempre y se une", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const { data: inv } = await servicio.from("invitaciones").insert({ club_id: club!.id, nombre: "Lucas Norte", email: "socio2@norte.test" }).select("token").single();
  const { data: usuarios } = await servicio.auth.admin.listUsers({ perPage: 200 });
  const lucas = usuarios.users.find((u) => u.email === "socio2@norte.test")!;
  try {
    await page.goto(`/c/demo/unirse/${inv!.token}`);
    // Las dos puertas a la vista: primero «Ya tengo cuenta», luego crearla.
    await page.getByRole("link", { name: "Ya tengo cuenta: entrar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Entra en tu club o grupo" })).toBeVisible();
    await page.getByLabel("Email").fill("socio2@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    // Vuelve a la invitación y se une con un toque, sin crear otra cuenta.
    await expect(page).toHaveURL(/\/c\/demo\/unirse\//);
    await page.getByRole("button", { name: "Unirme a Motoclub Viento Sur" }).click();
    await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  } finally {
    await servicio.from("miembros").delete().eq("club_id", club!.id).eq("usuario_id", lucas.id);
    await servicio.from("invitaciones").delete().eq("token", inv!.token);
  }
});

test("la invitación con email llega por correo, al entrar llega la bienvenida y uno se da de baja con un toque", async ({ page }) => {
  const BUZON = "http://127.0.0.1:56324/api/v1"; // buzón de pruebas del Supabase local
  const EMAIL = `correo-${Date.now()}${DOMINIO_INVITADO}`;
  const correoCon = async (asunto: RegExp) => {
    let html = "";
    await expect(async () => {
      // (El buscador del buzón se lía con los guiones del email: se mira la lista de los últimos.)
      const lista = (await (await fetch(`${BUZON}/messages?limit=50`)).json()) as { messages: { ID: string; Subject: string; To: { Address: string }[] }[] };
      const m = lista.messages.find((x) => asunto.test(x.Subject) && x.To.some((t) => t.Address.toLowerCase() === EMAIL));
      expect(m).toBeTruthy();
      html = ((await (await fetch(`${BUZON}/message/${m!.ID}`)).json()) as { HTML: string }).HTML;
    }).toPass({ timeout: 20_000 });
    return html;
  };

  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/junta/invitar?como=persona");
  await page.getByLabel("Nombre de la persona").fill("Correo Invitado");
  await page.getByLabel("Email (opcional)").fill(EMAIL);
  await page.getByRole("button", { name: "Crear invitación" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Invitación para Correo Invitado" })).toBeVisible();
  // La pantalla dice que ya se le ha mandado por correo (para que no se la manden otra vez sin saberlo).
  await expect(page.getByText("Ya le hemos mandado la invitación a su correo.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mandárselo también desde tu correo/ })).toBeVisible();
  await page.context().clearCookies();

  // La invitación llega por correo con el botón para entrar.
  const invitacion = await correoCon(/te invita a Motoclub Viento Sur/);
  const enlace = invitacion.match(/href="([^"]*\/c\/demo\/unirse\/[^"]*)"/)![1]!.replaceAll("&amp;", "&");
  // Entero, como lo abre la gente: la firma que lleva dice que ese correo es suyo.
  await page.goto(new URL(enlace).pathname + new URL(enlace).search);
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
  await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);

  // Llega la bienvenida, con su enlace para darse de baja.
  const bienvenida = await correoCon(/Te damos la bienvenida a Motoclub Viento Sur/);
  const baja = bienvenida.match(/href="([^"]*\/correo\/baja\/[^"]*)"/)![1]!.replaceAll("&amp;", "&");
  await page.context().clearCookies();
  await page.goto(new URL(baja).pathname + new URL(baja).search);
  await page.getByRole("button", { name: "No quiero correos de tu club o grupo" }).click();
  await expect(page.getByText(/Ya no recibes correos de tu club o grupo/)).toBeVisible();
});

test("un socio cambia qué correos quiere y se guarda", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/avisos#correo");
  const recordatorios = page.getByRole("checkbox", { name: /^Recordatorios/ });
  const antes = await recordatorios.isChecked();
  await recordatorios.setChecked(!antes);
  await page.getByRole("button", { name: "Guardar avisos por correo" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: /^Recordatorios/ })).toBeChecked({ checked: !antes });
  // Se deja como estaba.
  await page.getByRole("checkbox", { name: /^Recordatorios/ }).setChecked(antes);
  await page.getByRole("button", { name: "Guardar avisos por correo" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();
});

test("un socio rellena su perfil y cada cual ve en su ficha lo que le toca", async ({ page }) => {
  await entrar(page, "socio3@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mi perfil" })).toBeVisible();
  await page.getByLabel("Tu teléfono", { exact: true }).fill("600 000 008");
  await page.getByLabel("Que lo vean también los demás socios").uncheck();
  await page.getByLabel("Persona de contacto").fill("Contacto de Nuria");
  await page.getByLabel("Su teléfono", { exact: true }).fill("600 000 018");
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // Un compañero ve la ficha, pero no el teléfono (no lo enseña) ni el contacto de emergencia.
  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await page.getByRole("link", { name: /Nuria Campos/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuria Campos" })).toBeVisible();
  await expect(page.getByText("Ducati Scrambler 800")).toBeVisible();
  await expect(page.getByText("600 000 008")).toHaveCount(0);
  await expect(page.getByText("Contacto de Nuria")).toHaveCount(0);
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // El jefe de ruta sí ve las dos cosas: las necesita si pasa algo en una salida.
  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await page.getByRole("link", { name: /Nuria Campos/ }).click();
  await expect(page.getByText("600 000 008")).toBeVisible();
  await expect(page.getByText("Contacto de Nuria")).toBeVisible();
});

test("el jefe de ruta edita una salida, la cancela y la vuelve a poner en pie", async ({ page }) => {
  const SALIDA_EDITADA = "Vuelta al cabo con paella";
  const PUNTO_ORIGINAL = "Aparcamiento del polideportivo de Berja";
  const PUNTO_NUEVO = "Puerta principal del polideportivo";
  const irAEditar = async () => {
    await page.getByRole("link", { name: "Editar o cancelar la salida" }).click();
    await page.waitForURL(/\/editar$/);
  };

  // A Elena, que va, le llega por correo cada cambio de punto y la vuelta de la salida (auditoría completa del 17/12/2026).
  const desde = Date.now() - 2000;
  const correoAElena = async (asunto: string) =>
    expect(async () => {
      const lista = (await (await fetch("http://127.0.0.1:56324/api/v1/messages?limit=50")).json()) as {
        messages: { Subject: string; Created: string; To: { Address: string }[] }[];
      };
      expect(lista.messages.some((m) => m.Subject === asunto && Date.parse(m.Created) >= desde && m.To.some((t) => t.Address === "socio@demo.test"))).toBe(true);
    }).toPass({ timeout: 20_000 });

  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(SALIDA_EDITADA) }).click();
  await expect(page.getByRole("heading", { level: 1, name: SALIDA_EDITADA })).toBeVisible();

  await irAEditar();
  await expect(page.getByLabel("Nombre de la salida")).toHaveValue(SALIDA_EDITADA);
  await expect(page.getByLabel("Día y hora")).toHaveValue("08:30"); // la hora se enseña tal como se puso
  await expect(page.locator('[data-dia][aria-pressed="true"]')).toHaveCount(1); // y el día, marcado en el calendario
  await page.getByLabel("Punto de encuentro", { exact: true }).fill(PUNTO_NUEVO);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(PUNTO_NUEVO)).toBeVisible();
  await expect(page.getByText(/· 08:30 h/).first()).toBeVisible(); // la ficha nueva: «viernes, 11 de diciembre · 08:30 h»
  await correoAElena(`Cambia: ${SALIDA_EDITADA}`);

  await irAEditar();
  await page.getByRole("button", { name: "Cancelar la salida" }).click();
  await expect(page.getByText("La salida está cancelada.")).toBeVisible();

  // Se deja como estaba, para poder repetir la prueba.
  await irAEditar();
  await page.getByRole("button", { name: "Volver a ponerla en pie" }).click();
  await expect(page.getByText("La salida está cancelada.")).toHaveCount(0);
  await correoAElena(`Vuelve: ${SALIDA_EDITADA}`);
  await irAEditar();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill(PUNTO_ORIGINAL);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(PUNTO_ORIGINAL)).toBeVisible();
});

test("el jefe de ruta pone la comida en el km 50 de la ruta y ve a qué hora llegan", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-000000000001"; // Ruta de los pueblos blancos: 90 km, sale a las 9:00
  try {
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${id}/editar`);
    const paradas = page.getByRole("group", { name: "Paradas" });
    await paradas.getByRole("button", { name: "+ Comida" }).click();
    await paradas.getByLabel("Km de comida").fill("50");
    await paradas.getByLabel("Dónde (opcional)").fill("Venta El Puerto");
    await paradas.getByRole("radio", { name: "1 h 30" }).click();
    // A 60 km/h, el km 50 queda a las 9:50.
    await expect(paradas.getByText("llegáis sobre las 09:50")).toBeVisible();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await page.waitForURL(new RegExp(`/salidas/${id}$`));

    await page.goto(`/c/demo/salidas/${id}/editar`);
    await expect(paradas.getByLabel("Km de comida")).toHaveValue("50");
    await expect(paradas.getByLabel("Dónde (opcional)")).toHaveValue("Venta El Puerto");
    await expect(paradas.getByRole("radio", { name: "1 h 30" })).toHaveAttribute("aria-checked", "true");
  } finally {
    await servicio.from("salidas").update({ paradas: [] }).eq("id", id);
  }
});

test("un enlace de Kurviger se dibuja solo: al crear con una ruta y en una salida nueva, sin volver por la misma carretera", async ({ page }) => {
  await rutasDeMentira(page);
  const esquivando: number[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("https://valhalla1.")) esquivando.push((JSON.parse(new URL(r.url()).searchParams.get("json")!).exclude_locations ?? []).length);
  });
  // El largo, al que lleva el corto (kurv.gr): así la prueba no depende de Kurviger.
  const ENLACE =
    "https://kurviger.com/es/plan?point=36.99696%2C-3.06954&point=36.93027%2C-3.34419&shaping.1=true&point=36.99696%2C-3.06954&weighting=curvaturefastest" +
    `&additional_weighting=avoid_edges&avoid_motorways=true&document_title=V%C3%A1lor%20en%20redondo${"&details=street_name".repeat(20)}`;
  // Sin cuenta no se pregunta a nadie; y de fuera de Kurviger, tampoco con ella.
  expect((await page.request.get(`/api/enlace-de-ruta?enlace=${encodeURIComponent(ENLACE)}`)).status()).toBe(401);
  await entrar(page, "ruta@demo.test");
  expect((await page.request.get(`/api/enlace-de-ruta?enlace=${encodeURIComponent("https://kurviger.com.otro.test/plan?point=1,2&point=3,4")}`)).status()).toBe(422);

  // Lo que manda Android al compartir un enlace: llega entero, aunque sea largo.
  const recibido = await page.request.post("/compartir-ruta/recibir", { multipart: { texto: `Mira mi ruta: ${ENLACE}` } });
  expect(await recibido.text()).toContain("document_title=V%C3%A1lor%20en%20redondo");

  await page.goto("/compartir-ruta");
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  const campo = page.getByLabel("Enlace a la ruta en otra app");
  await campo.fill(ENLACE);
  await expect(page.getByTestId("estado-dibujo")).toContainText("Trayendo la ruta");
  await expect(page.getByLabel("Nombre de la salida")).toHaveValue("Válor en redondo", { timeout: 15_000 });
  // Dos peticiones: la ruta entera y la vuelta, esquivando la ida.
  expect(esquivando[0]).toBe(0);
  expect(esquivando[1]).toBeGreaterThan(5);
  expect(esquivando).toHaveLength(2);
  await expect(page.getByTestId("estado-ruta")).toContainText(/Válor en redondo\s*Unos \d+/);
  await expect(page.getByTestId("estado-dibujo")).toContainText("3 pasos");
  // Se guarda recortado (caben 500 letras), y se corrige en el mismo mapa.
  expect((await campo.inputValue()).length).toBeLessThanOrEqual(500);
  await expect(page.getByRole("checkbox", { name: "Volver por otra carretera, si la hay" })).toBeChecked();
  // Al ser una vuelta, el sitio que se toca se mete por el medio: sigue acabando donde empieza. Y se deshace ese.
  const mapa = page.getByRole("application");
  await mapa.scrollIntoViewIfNeeded();
  const caja = (await mapa.boundingBox())!;
  await page.mouse.click(caja.x + caja.width * 0.4, caja.y + caja.height * 0.75);
  await expect(page.getByTestId("estado-dibujo")).toContainText("4 pasos");
  const extremos = async () => {
    const r = JSON.parse(await page.locator('input[name="ruta"]').inputValue()) as number[][];
    return [r[0], r[r.length - 1]];
  };
  const [empieza, acaba] = await extremos();
  expect(acaba).toEqual(empieza);
  await page.getByRole("button", { name: "Quitar el último" }).click();
  await expect(page.getByTestId("estado-dibujo")).toContainText("3 pasos");
  expect((await extremos())[1]).toEqual(empieza);
  await page.getByRole("button", { name: "Quitar el último" }).click();
  await expect(page.getByTestId("estado-dibujo")).toContainText("2 pasos");
  await expect(page.getByTestId("estado-ruta")).toContainText("Válor en redondo");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // En «Nueva salida»: si mientras llega se pone un GPX, manda el GPX.
  await page.route("**/api/enlace-de-ruta?**", async (ruta) => {
    await new Promise((listo) => setTimeout(listo, 1500));
    await ruta.continue().catch(() => {});
  });
  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  await campo.fill(ENLACE);
  await expect(page.getByTestId("estado-dibujo")).toContainText("Trayendo la ruta");
  await page.getByLabel("Fichero GPX de la ruta").setInputFiles({
    name: "la-del-fichero.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from('<gpx><trk><trkseg><trkpt lat="36.7" lon="-2.1"/><trkpt lat="36.8" lon="-2.0"/></trkseg></trk></gpx>'),
  });
  await expect(page.getByTestId("estado-ruta")).toContainText("la del fichero");
  await page.waitForTimeout(2500);
  await expect(page.getByTestId("estado-ruta")).toContainText("la del fichero");
  // El enlace era de la otra: no se queda. Y otro GPX se lleva el punto que propuso el primero.
  await expect(page.locator('input[name="ruta_enlace"]')).toHaveValue("");
  await expect(page.locator('input[name="encuentro_lat"]')).toHaveValue("36.7");
  await page.getByLabel("Fichero GPX de la ruta").setInputFiles({
    name: "la-buena.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from('<gpx><trk><trkseg><trkpt lat="37.2" lon="-2.1"/><trkpt lat="37.3" lon="-2.0"/></trkseg></trk></gpx>'),
  });
  await expect(page.locator('input[name="encuentro_lat"]')).toHaveValue("37.2");

  // El punto que se marca mientras llega la ruta no se pisa; y una nueva sustituye a la que había.
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  await campo.fill(ENLACE);
  await expect(page.getByTestId("estado-dibujo")).toContainText(/Trayendo|quita antes/);
  await page.getByRole("button", { name: "Dónde quedáis" }).click();
  await page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first().click();
  const marcado = await page.locator('input[name="encuentro_lat"]').inputValue();
  await expect(page.getByTestId("estado-ruta")).toContainText("Válor en redondo", { timeout: 15_000 });
  await expect(page.locator('input[name="encuentro_lat"]')).toHaveValue(marcado);
});

test("un enlace de Google Maps pone la ruta o el sitio; el de Calimoto explica cómo sacar el GPX", async ({ page }) => {
  await rutasDeMentira(page);
  // Como los que salen de «Compartir indicaciones»: la segunda parada lleva detrás una línea arrastrada.
  const RUTA =
    "https://www.google.es/maps/dir/Gasolinera+Repsol,+Av.+del+Mar,+04770+Adra,+Almer%C3%ADa/Berja,+Almer%C3%ADa/Mirador+del+Collado/@36.8,-3,11z/data=!4m24!4m23" +
    "!1m5!1m1!1s0x0:0x1!2m2!1d-3.0205!2d36.7496!1m10!1m1!1s0x0:0x2!2m2!1d-2.9499!2d36.8455!3m4!1m2!1d-2.91!2d36.87!3s0x0:0x3!1m5!1m4!1s0x0:0x4!8m2!3d36.9001!4d-2.8702?entry=ttu";
  const SITIO = "https://www.google.com/maps/place/Venta+Los+Arcos,+04760+Berja/@36.84,-2.95,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x5!8m2!3d36.8412!4d-2.9466!16s%2Fg%2F11?entry=tts";
  await entrar(page, "ruta@demo.test");
  const leer = async (enlace: string) => page.request.get(`/api/enlace-de-ruta?enlace=${encodeURIComponent(enlace)}`);
  expect(await (await leer(RUTA)).json()).toMatchObject({
    marcas: [[36.7496, -3.0205], [36.8455, -2.9499], [36.87, -2.91], [36.9001, -2.8702]],
    nombre: "Gasolinera Repsol – Mirador del Collado",
    faltan: [],
    sinPrincipio: false,
  });
  expect(await (await leer("https://www.google.com/maps/dir//36.8,-2.4/Berja/36.9,-2.5/")).json()).toMatchObject({ marcas: [[36.8, -2.4], [36.9, -2.5]], faltan: ["Berja"], sinPrincipio: true });
  expect(await (await leer("https://maps.google.com/?q=36.84,-2.46")).json()).toEqual({ sitio: [36.84, -2.46], nombre: null });
  // Como los manda un móvil: sin coordenadas, con un código que solo dice por dónde cae (aquí, el centro de Tarragona).
  const movil = await (await leer("https://maps.google.com/?q=FOTO+13,+C.+de+Canyelles,+9,+43001+Tarragona&ftid=0x12a3fcd45bdd95c5:0x9ac1bbb7a200018e&g_st=ic")).json();
  expect(movil.nombre).toBe("FOTO 13");
  expect(movil.sitio).toBeUndefined();
  expect(Math.hypot(movil.cerca[0] - 41.116, movil.cerca[1] - 1.252)).toBeLessThan(0.01);
  // Parecidos que no lo son, y uno que no dice dónde.
  for (const malo of ["https://google.com.otro.test/maps/dir/1,2/3,4", "https://www.google.com/url?q=https://otro.test", "https://maps.app.goo.gl/../x", "http://127.0.0.1/", "https://www.google.com/maps/dir/Berja/Adra"]) {
    expect((await leer(malo)).status(), malo).toBe(422);
  }

  await page.goto("/c/demo/salidas/nueva");
  await page.getByRole("button", { name: "Pegar sitio" }).click();
  await page.getByLabel("Pega las coordenadas o un enlace").fill(`Quedamos aquí: ${SITIO}`);
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en 36.8412, -2.9466");
  await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue("Venta Los Arcos");
  // Se corrige pegando otro: cambian los dos, el punto y su nombre.
  await page.getByLabel("Pega las coordenadas o un enlace").fill(SITIO.replace("Venta+Los+Arcos", "Bar+La+Parada").replace("36.8412", "36.8512"));
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en 36.8512");
  await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue("Bar La Parada");
  // Uno del móvil: no se marca nada a ojo; lleva el mapa allí y pide que se toque.
  await page.getByLabel("Pega las coordenadas o un enlace").fill("https://maps.google.com/?q=Venta+del+Movil,+Tarragona&ftid=0x12a3fcd45bdd95c5:0x9ac1bbb7a200018e");
  await expect(page.getByText("Te hemos llevado cerca", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue("Venta del Movil");
  await expect(page.locator('input[name="encuentro_lat"]')).toHaveValue("");
  // Lento, y mientras se marca otro sitio: manda el que se ha marcado.
  await page.route("**/api/enlace-de-ruta?**", async (ruta) => {
    await new Promise((listo) => setTimeout(listo, 1200));
    await ruta.continue().catch(() => {});
  });
  await page.getByLabel("Pega las coordenadas o un enlace").fill(SITIO);
  await expect(page.getByText("Mirando dónde está…")).toBeVisible();
  await page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first().click();
  await expect(page.getByText("Has marcado otro sitio mientras lo mirábamos", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue(/Gasolinera de la rotonda/);
  const marcado = await page.locator('input[name="encuentro_lat"]').inputValue();
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  const campo = page.getByLabel("Enlace a la ruta en otra app");
  await campo.fill("https://calimoto.com/es/calimotour/una-ruta-tr-AbCdEf1234");
  await expect(page.getByText("Calimoto solo deja sacar la ruta con su GPX", { exact: false })).toBeVisible();
  await expect(page.locator('input[name="ruta_enlace"]')).toHaveValue(/calimoto/);
  await campo.fill(RUTA);
  await expect(page.getByTestId("estado-ruta")).toContainText("Gasolinera Repsol – Mirador del Collado", { timeout: 15_000 });
  await expect(page.getByTestId("estado-dibujo")).toContainText("4 pasos");
  // El sitio donde se queda era de quien la crea: la ruta no lo mueve.
  await expect(page.locator('input[name="encuentro_lat"]')).toHaveValue(marcado);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // Un GPX que llega con su enlace: manda el GPX, que es la ruta exacta.
  await page.evaluate((enlace) => sessionStorage.setItem("jauria:ruta-compartida", JSON.stringify({ ruta: [[36.7, -2.1], [36.8, -2]], nombre: "La exacta", enlace })), RUTA);
  await page.goto("/compartir-ruta");
  await expect(page.getByTestId("estado-ruta")).toContainText("La exacta");
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("estado-ruta")).toContainText("La exacta");
});

test("las carreteras repetidas se ven aunque el trazado lleve un punto cada pocos metros", () => {
  // En un puerto van cada 20 m: redondeando cada trocito, sumaban cero y la vuelta se hacía por la misma.
  const ida = Array.from({ length: 1200 }, (_, i): [number, number] => [37 + i * 0.0002, -3 + Math.sin(i / 9) * 0.0003]);
  const vuelta = [...ida].reverse();
  const otra = ida.map(([lat, lon]): [number, number] => [lat, lon + 0.05]);
  const sitios = dondeRepite(vuelta, new Set(ida.map(claveDeSitio)));
  expect(sitios.length).toBeGreaterThan(3);
  expect(dondeRepite(otra, new Set(ida.map(claveDeSitio)))).toHaveLength(0);
});

test("una ruta compartida desde otra app (Kurviger) crea la salida con su trazado", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="Kurviger"><metadata><name>Exportado</name></metadata><rte><name>Curvas de los Filabres</name>
    <rtept lat="37.30" lon="-2.40"/><rtept lat="37.35" lon="-2.30"/><rtept lat="37.40" lon="-2.20"/></rte></gpx>`;

  // El móvil anuncia a Jauría en «Compartir» para ficheros GPX.
  const manifiesto = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifiesto.share_target.action).toBe("/compartir-ruta/recibir");
  expect(manifiesto.share_target.params.files[0].accept).toContain(".gpx");

  // Lo que manda Android al compartir: el GPX en un formulario. Se lee y se deja en la pestaña.
  const recibido = await page.request.post("/compartir-ruta/recibir", {
    multipart: { titulo: "Kurviger", gpx: { name: "curvas.gpx", mimeType: "application/octet-stream", buffer: Buffer.from(GPX) } },
  });
  expect(recibido.status()).toBe(200);
  const html = await recibido.text();
  expect(html).toContain("jauria:ruta-compartida");
  expect(html).toContain("Curvas de los Filabres");
  expect(html).not.toContain("<rtept");

  await entrar(page, "ruta@demo.test");
  await page.goto("/compartir-ruta");
  // Sin nada compartido, se explica y se puede elegir el GPX a mano.
  await page.getByLabel("Fichero GPX de la ruta").setInputFiles({ name: "curvas.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await expect(page.getByTestId("estado-ruta")).toContainText(/Curvas de los Filabres\s*Unos \d+/);
  await expect(page.getByLabel("Nombre de la salida")).toHaveValue("Curvas de los Filabres");
  // Con un solo club donde crear salidas no se pregunta; con varios, se elige.
  const enViento = page.getByRole("radio", { name: /Motoclub Viento Sur/ });
  if (await enViento.count()) await enViento.check();
  const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera de Tabernas");
  await page.getByRole("button", { name: "Crear la salida" }).click();
  await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
  const id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  try {
    const { data } = await servicio.from("salidas").select("titulo, ruta_nombre, encuentro_lat, encuentro_lon, ruta_km").eq("id", id).single();
    expect(data).toMatchObject({ titulo: "Curvas de los Filabres", ruta_nombre: "Curvas de los Filabres", encuentro_lat: 37.3, encuentro_lon: -2.4 });
    expect(Number(data!.ruta_km)).toBeGreaterThan(10);
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("el jefe de ruta sube la ruta en GPX y se ve en el mapa con sus enlaces", async ({ page }) => {
  const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Prueba</name><trkseg>
    <trkpt lat="36.7" lon="-2.1"><ele>10</ele></trkpt>
    <trkpt lat="36.75" lon="-2.05"></trkpt>
    <trkpt lat="36.8" lon="-2.0"></trkpt>
  </trkseg></trk></gpx>`;
  const irAEditar = async () => {
    await page.getByRole("link", { name: "Editar o cancelar la salida" }).click();
    await page.waitForURL(/\/editar$/);
  };

  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: /Vuelta al cabo con paella/ }).click();
  await expect(page.getByRole("heading", { name: "La ruta y cómo llegar" })).toHaveCount(0);

  // Importa el GPX: se lee en el propio móvil y propone quedar donde empieza la ruta.
  await irAEditar();
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByLabel("Fichero GPX de la ruta").setInputFiles({ name: "ruta-de-prueba.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await expect(page.getByTestId("estado-ruta")).toContainText("Prueba");
  await expect(page.getByTestId("estado-ruta")).toContainText("km");
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  await page.getByLabel("Enlace a la ruta en otra app").fill("https://rutas.test/vuelta-al-cabo");
  await page.getByRole("button", { name: "Dónde quedáis" }).click();
  await expect(page.getByTestId("estado-punto")).toContainText("Marcado en 36.7, -2.1");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  // En la salida: mapa, enlaces para llegar, descarga del GPX y enlace a la otra app.
  await expect(page.getByRole("heading", { name: "La ruta y cómo llegar" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Mapa de la salida" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Google Maps", exact: true })).toHaveAttribute("href", /destination=36\.7,-2\.1$/);
  // Y la ruta entera en Google Maps: al comienzo, por puntos de ella y hasta el final.
  const navegar = new URL((await page.getByTestId("navegar-ruta").getAttribute("href"))!);
  expect(navegar.searchParams.get("waypoints")!.split("|")[0]).toBe("36.70000,-2.10000");
  expect(navegar.searchParams.get("destination")).toMatch(/^36\.\d+,-?\d/);
  await expect(page.getByRole("link", { name: "Waze" })).toHaveAttribute("href", /ll=36\.7,-2\.1/);
  await expect(page.getByText(/Ruta de \d+([.,]\d)? km/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir la ruta en rutas.test" })).toBeVisible();
  const descarga = await page.request.get(`${new URL(page.url()).pathname}/ruta.gpx`);
  expect(descarga.status()).toBe(200);
  expect(await descarga.text()).toContain('<trkpt lat="36.8" lon="-2"');

  // Se deja como estaba, para poder repetir la prueba.
  await irAEditar();
  await page.getByRole("button", { name: "Quitar punto" }).click();
  await page.getByRole("button", { name: "La ruta", exact: true }).click();
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await page.getByRole("button", { name: "Pegar enlace" }).click();
  await page.getByLabel("Enlace a la ruta en otra app").fill("");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vuelta al cabo con paella" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "La ruta y cómo llegar" })).toHaveCount(0);
});

// Una imagen diminuta (1 × 1) para probar las subidas sin depender de ficheros.
const FOTO = { name: "foto-de-prueba.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") };

test("la junta publica una noticia con foto, la corrige y la borra", async ({ page }) => {
  const titulo = `${TITULO_DE_PRUEBA} con foto ${Date.now()}`;

  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Texto").fill("Primer párrafo de la noticia.\n\nMás información en https://ejemplo.test/ruta");
  await page.getByLabel("Añadir fotos").setInputFiles(FOTO);
  await expect(page.getByRole("button", { name: "Quitar foto" })).toBeVisible(); // la miniatura ya está
  await page.getByRole("radio", { name: /Pública/ }).check();
  await page.getByRole("button", { name: "Publicar noticia" }).click();
  await expect(page.getByText("Noticia publicada. Ya sale en la web pública.")).toBeVisible();

  // En la web del club sale la tarjeta con su foto, y dentro la noticia entera con el enlace que se puede tocar.
  await page.goto("/c/demo");
  await page.getByRole("link", { name: new RegExp(titulo) }).click();
  await expect(page.getByRole("heading", { level: 1, name: titulo })).toBeVisible();
  await expect(page.locator("main img").first()).toHaveAttribute("src", /\/storage\/v1\/object\/public\/club\/c0000000-0000-4000-8000-000000000001\//);
  await expect(page.getByRole("link", { name: "ejemplo.test/ruta" })).toBeVisible();

  // Se corrige…
  await page.getByRole("link", { name: "Editar o borrar la noticia" }).click();
  await page.getByLabel("Título").fill(`${titulo} (corregida)`);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${titulo} (corregida)` })).toBeVisible();

  // …y se borra, con su foto.
  await page.getByRole("link", { name: "Editar o borrar la noticia" }).click();
  await page.getByLabel("Sí, quiero borrarla para siempre").check();
  await page.getByRole("button", { name: "Borrar esta noticia" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/junta/);
  await expect(page.getByText(titulo)).toHaveCount(0);
});

test("el presidente personaliza la web del club", async ({ page }) => {
  const LEMA_ORIGINAL = "Curvas, café y buena gente";
  const lema = `Lema de prueba ${Date.now()}`;

  await entrar(page, "presidente@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByRole("link", { name: /Web del club/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Web del club" })).toBeVisible();
  await page.getByLabel("Lema").fill(lema);
  await page.getByLabel("Subir logo").setInputFiles(FOTO);
  await page.getByLabel("Instagram").fill("instagram.test/motoclubdemo");
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();

  // Se ve en la web pública, sin sesión de por medio.
  await page.goto("/c/demo");
  await expect(page.getByText(lema)).toBeVisible();
  await expect(page.getByRole("img", { name: "Logo de Motoclub Viento Sur" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Instagram" })).toHaveAttribute("href", "https://instagram.test/motoclubdemo");

  // Se deja como estaba, para poder repetir la prueba.
  await page.goto("/c/demo/junta/web");
  await page.getByLabel("Lema").fill(LEMA_ORIGINAL);
  await page.getByLabel("Instagram").fill("");
  await page.getByRole("button", { name: "Quitar foto" }).click();
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();
  await page.goto("/c/demo");
  await expect(page.getByText(LEMA_ORIGINAL)).toBeVisible();
  await expect(page.getByRole("img", { name: "Logo de Motoclub Viento Sur" })).toHaveCount(0);
});

/** Un PNG de `lado`×`lado` pintado por `pixel(x, y)` → [r, g, b], para probar con logos de verdad (no de un píxel). */
function png(lado: number, pixel: (x: number, y: number) => [number, number, number]): Buffer {
  const trozo = (tipo: string, datos: Buffer) => {
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
    const suma = Buffer.alloc(4);
    suma.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(lado, 0);
  cabecera.writeUInt32BE(lado, 4);
  cabecera.set([8, 2, 0, 0, 0], 8);
  const filas = Buffer.alloc(lado * (lado * 3 + 1));
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) filas.set(pixel(x, y), y * (lado * 3 + 1) + 1 + x * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cabecera), trozo("IDAT", deflateSync(filas)), trozo("IEND", Buffer.alloc(0))]);
}

test("al subir el logo, el color del club sale de él y se puede cambiar", async ({ page }) => {
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/junta/web");
  await expect(page.getByRole("radio", { name: "Naranja" })).toBeChecked();
  // Un escudo azul marino con letras blancas sobre fondo blanco: manda el azul (aclarado para que se lea en oscuro).
  const escudo = png(96, (x, y) => (Math.hypot(x - 48, y - 48) < 40 ? ((x + y) % 9 === 0 ? [255, 255, 255] : [12, 35, 80]) : [255, 255, 255]));
  await page.getByLabel("Subir logo").setInputFiles({ name: "escudo.png", mimeType: "image/png", buffer: escudo });
  await expect(page.getByText("Color sacado de vuestro logo. Si no os convence, tocad otro.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Otro color" })).toBeChecked();
  const azul = await page.getByLabel("Elegir otro color").inputValue();
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(azul.slice(i, i + 2), 16));
  expect(b).toBeGreaterThan(r! + 80);
  expect(b).toBeGreaterThan(g!);
  // La pantalla ya se ve de ese color antes de guardar.
  expect(await page.locator(".fondo-club").first().evaluate((e) => (e as HTMLElement).style.getPropertyValue("--primary"))).toBe(azul);
  // Se cambia como siempre, y un logo en blanco y negro no toca el color.
  await page.getByText("Rojo", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Rojo" })).toBeChecked();
  await expect(page.getByText("Color sacado de vuestro logo.", { exact: false })).toHaveCount(0);
  await page.getByLabel("Subir logo").setInputFiles({ name: "bn.png", mimeType: "image/png", buffer: png(64, (x) => (x < 32 ? [0, 0, 0] : [255, 255, 255])) });
  await expect(page.getByText(/Vuestro logo es en blanco y negro/)).toBeVisible();
  await expect(page.getByRole("radio", { name: "Rojo" })).toBeChecked();
  // Sin guardar: el club sigue naranja.
  await page.goto("/c/demo/junta/web");
  await expect(page.getByRole("radio", { name: "Naranja" })).toBeChecked();
});

test("el presidente añade un apartado a la web, esconde las noticias y sube «Quiénes somos» arriba", async ({ page }) => {
  const titulo = `Nuestra concentración ${Date.now()}`;

  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/junta/web");
  await page.getByLabel("Título del apartado").fill(titulo);
  await page.getByLabel("Texto del apartado").fill("Cada mayo, en la Alpujarra. Más en https://ejemplo.test/concentracion");
  await page.getByRole("button", { name: "Añadir el apartado" }).click();
  await expect(page.getByText("Apartado añadido. Ya sale en la web.")).toBeVisible();

  // Noticias, fuera; «Quiénes somos», arriba del todo (por defecto va cuarto: salidas, noticias, comercios, quiénes).
  await page.getByRole("switch", { name: "Enseñar «Noticias»" }).uncheck();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Subir «Quiénes somos»" }).click();
  await page.getByRole("button", { name: "Guardar el orden" }).click();
  await expect(page.getByText("Guardado. La web ya sale en este orden.")).toBeVisible();

  await page.goto("/c/demo");
  await expect(page.getByRole("heading", { level: 2, name: titulo })).toBeVisible();
  await expect(page.getByRole("link", { name: "ejemplo.test/concentracion" })).toBeVisible();
  await expect(page.locator("main h2").first()).toHaveText("Quiénes somos");
  await expect(page.getByRole("heading", { level: 2, name: "Noticias" })).toHaveCount(0);
  await expect(page.getByText("Ya hay fecha para la concentración de primavera")).toHaveCount(0);

  // Se deja como estaba: fuera el apartado y la web al orden de siempre.
  await page.goto("/c/demo/junta/web");
  await page.getByRole("link", { name: `Editar «${titulo}»` }).click();
  await page.getByLabel("Sí, quiero borrarlo para siempre").check();
  await page.getByRole("button", { name: "Borrar este apartado" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/junta\/web/);
  await expect(page.getByRole("link", { name: `Editar «${titulo}»` })).toHaveCount(0);
  await page.getByRole("button", { name: "Volver al orden de siempre" }).click();
  await expect(page.getByText("Hecho: la web vuelve al orden de siempre.")).toBeVisible();

  await page.goto("/c/demo");
  await expect(page.getByRole("heading", { level: 2, name: "Noticias" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: titulo })).toHaveCount(0);
  await expect(page.locator("main h2").first()).toHaveText("Próximas salidas abiertas");
});

test("la web del club paso a paso: una pregunta cada vez, nada se pierde al cambiar de modo y se guarda todo junto", async ({ page }) => {
  const LEMA = `Lema paso a paso ${Date.now()}`;
  await entrar(page, "presidente@demo.test");
  // Desde «Pon en marcha tu club» llega con ?modo=pasos.
  await page.goto("/c/demo/junta/web?modo=pasos");
  await expect(page.getByRole("tab", { name: "Paso a paso" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Paso 1 de 5")).toBeVisible();
  await expect(page.getByRole("heading", { name: "¿Cómo os reconocen?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar la web del club" })).toBeHidden();
  await page.getByRole("button", { name: /^Siguiente/ }).click();

  // Sin nombre no se pasa; con él, sí.
  await expect(page.getByRole("heading", { name: "¿Quiénes sois?" })).toBeVisible();
  const nombre = await page.getByLabel("Nombre", { exact: true }).inputValue();
  await page.getByLabel("Nombre", { exact: true }).fill("");
  await page.getByRole("button", { name: /^Siguiente/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Rellena «Nombre» para seguir." })).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill(nombre);
  const lemaAntes = await page.getByLabel("Lema").inputValue();
  await page.getByLabel("Lema").fill(LEMA);

  // Lo escrito sigue ahí al pasar a «Todo en una pantalla» y al volver.
  await page.getByRole("tab", { name: "Todo en una pantalla" }).click();
  await expect(page.getByRole("heading", { name: "Contacto y redes" })).toBeVisible();
  await expect(page.getByLabel("Lema")).toHaveValue(LEMA);
  await page.getByRole("tab", { name: "Paso a paso" }).click();
  await expect(page.getByLabel("Lema")).toHaveValue(LEMA);

  // Hasta el final: el sitio en el mapa, el contacto y lo demás se pueden dejar.
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /^Siguiente/ }).click();
  await expect(page.getByText("Paso 5 de 5")).toBeVisible();
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();
  await page.goto("/c/demo");
  await expect(page.getByText(LEMA)).toBeVisible();

  // Se deja como estaba (en una pantalla, como las demás pruebas).
  await page.goto("/c/demo/junta/web?modo=todo");
  await page.getByLabel("Lema").fill(lemaAntes);
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();
});

test("el socio raso no entra en la web del club ni en la edición de noticias", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/junta/web");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
});

test("un socio marca una noticia como leída y la junta ve quién la ha leído", async ({ page }) => {
  const titulo = `${TITULO_DE_PRUEBA} leída ${Date.now()}`;

  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Junta", exact: true }).click();
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Texto").fill("Aviso para comprobar el «Lo he leído».");
  await page.getByRole("button", { name: "Publicar noticia" }).click();
  await expect(page.getByText("Noticia publicada. Solo la ve la gente de dentro.")).toBeVisible();
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // El socio la ve como «Sin leer», la abre y la marca.
  await entrar(page, "socio2@demo.test");
  const tarjeta = page.getByRole("link", { name: new RegExp(titulo) });
  await expect(tarjeta).toContainText("Sin leer");
  await tarjeta.click();
  await page.getByRole("button", { name: "Lo he leído" }).click();
  await expect(page.getByText("Ya la has leído")).toBeVisible();
  // No ve quién más la ha leído: eso es cosa de la junta.
  await expect(page.getByText(/leído \d+ de \d+/i)).toHaveCount(0);
  await page.getByRole("link", { name: "Motoclub Viento Sur" }).click();
  await expect(page.getByRole("link", { name: new RegExp(titulo) })).not.toContainText("Sin leer");
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // La junta ve cuántos y quiénes.
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: new RegExp(titulo) }).click();
  await expect(page.getByRole("heading", { name: /^La ha leído 1 de \d+$/ })).toBeVisible();
  await expect(page.getByText("Javi", { exact: true })).toBeVisible(); // sale por su mote
});

test("un socio sube su foto y la de su moto, y salen en su ficha y en el directorio", async ({ page }) => {
  const SUYAS = /\/storage\/v1\/object\/public\/club\/u\/10000000-0000-4000-8000-000000000008\/.+\.webp$/;
  // Un móvil lento: preparar cada foto tarda 1,5 s. «Guardar» se pulsa antes y el envío tiene que esperar a las fotos
  // (antes salía sin ellas y sin avisar).
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window);
    window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
      await new Promise((listo) => setTimeout(listo, 1500));
      return original(...args);
    }) as typeof createImageBitmap;
  });

  await entrar(page, "socio3@demo.test");
  // Sin fotos todavía: el inicio se lo recuerda.
  await expect(page.getByRole("link", { name: /Pon tu foto y la de tu moto/ })).toBeVisible();
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await page.getByLabel("Subir mi foto").setInputFiles(FOTO);
  await page.getByLabel("Subir foto de mi moto").setInputFiles(FOTO);
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();

  // En su ficha: la moto en grande. En el directorio: su cara junto al nombre.
  await page.getByRole("link", { name: "Así me ven los demás" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuria Campos" })).toBeVisible();
  await expect(page.getByRole("img", { name: /La moto de Nuria/ })).toHaveAttribute("src", SUYAS);
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await expect(page.getByRole("link", { name: /Nuria Campos/ }).locator("img")).toHaveAttribute("src", SUYAS);
  await page.getByRole("link", { name: "Inicio", exact: true }).click();
  // Hay que esperar a que el inicio llegue de verdad: si no, la comprobación de abajo pasa sobre la pantalla anterior
  // y, con el servidor lento, el inicio termina de cargar después y se pone encima de «Perfil» (el botón «Quitar foto»
  // desaparecía y la prueba se quedaba esperándolo).
  await page.waitForURL(/\/inicio$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Hola/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Pon tu foto|Te falta tu foto|Te falta la foto/ })).toHaveCount(0);

  // Se deja como estaba, para poder repetir la prueba.
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  // La pantalla termina de llegar (y de repintar sus miniaturas) antes de tocar: si no, el botón cambia bajo el dedo.
  await page.waitForURL(/\/perfil$/);
  await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(2);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Quitar foto" }).first().click();
  await page.getByRole("button", { name: "Quitar foto" }).first().click();
  await expect(page.getByRole("button", { name: "Quitar foto" })).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado.")).toBeVisible();
  await page.getByRole("link", { name: "Así me ven los demás" }).click();
  await expect(page.getByRole("img", { name: /La moto de Nuria/ })).toHaveCount(0);
});

test("un socio con dos motos: añade otra, la hace principal y sale en su ficha", async ({ page }) => {
  await entrar(page, "socio2@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await page.getByRole("link", { name: /Mis motos/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mis motos" })).toBeVisible();
  await expect(page.getByText("Honda CBR650R")).toBeVisible();

  await page.getByLabel("Marca y modelo").fill("Vespa Primavera 125");
  await page.getByText("Scooter", { exact: true }).click();
  // La matrícula es opcional y se guarda en limpio; solo la ve su dueño (y quien organiza las salidas a las que va).
  await page.getByLabel("Matrícula (opcional)").fill("1234 bcd");
  await page.getByRole("button", { name: "Añadir a mi garaje" }).click();
  await expect(page.getByText("Moto añadida a tu garaje.")).toBeVisible();
  const vespa = page.getByRole("listitem").filter({ hasText: "Vespa Primavera 125" });
  await expect(vespa).toBeVisible();
  await expect(vespa.getByText("1234BCD")).toBeVisible();

  // La hace principal: es la que sale junto a su nombre; la otra pasa a «otras motos» de su ficha.
  await vespa.getByRole("button", { name: "Hacerla mi moto principal" }).click();
  // Exacto: sin eso encajaba con el botón «Hacerla mi moto principal» y no esperaba a que se guardara (falló el 23/12).
  await expect(vespa.getByText("Principal", { exact: true })).toBeVisible();
  await page.goto("/c/demo/socios/10000000-0000-4000-8000-000000000007");
  await expect(page.getByText("Vespa Primavera 125")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mis otras motos" })).toBeVisible();
  await expect(page.getByText("1234BCD")).toHaveCount(0);
  await expect(page.getByText("Honda CBR650R")).toBeVisible();

  // Se deja como estaba.
  await page.goto("/c/demo/perfil/motos");
  await page.getByRole("listitem").filter({ hasText: "Honda CBR650R" }).getByRole("button", { name: "Hacerla mi moto principal" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Honda CBR650R" }).getByText("Principal")).toBeVisible();
  await page.getByRole("listitem").filter({ hasText: "Vespa Primavera 125" }).getByRole("button", { name: "Quitarla" }).click();
  await expect(page.getByText("Vespa Primavera 125")).toHaveCount(0);
});

test("mi taller: un socio apunta un mantenimiento y una ITV que vence pronto, sale en su inicio y nadie más lo ve", async ({ page, browser, baseURL }) => {
  await entrar(page, "socio2@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await page.waitForURL(/\/perfil$/);
  await page.getByRole("link", { name: "Mi taller" }).first().click();
  await page.waitForURL(/\/taller$/);
  await expect(page.getByRole("heading", { level: 1, name: "Mi taller" })).toBeVisible();
  await page.getByRole("link", { name: /Honda CBR650R/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Honda CBR650R" })).toBeVisible();
  const direccion = page.url();

  // Un apunte en el cuaderno. Sin km apuntados todavía, no sale la casilla de «aunque sea menor».
  await expect(page.getByText(/La cifra está bien aunque sea menos/)).toHaveCount(0);
  await page.getByLabel("¿Qué se le hizo?").fill("Cambio de aceite y filtro");
  await page.getByText("Aceite y filtros", { exact: true }).click();
  await page.getByLabel("Kilómetros").fill("23000");
  await page.getByLabel("Costó (€)").fill("89,50");
  await page.getByRole("button", { name: "Apuntar en el cuaderno" }).click();
  await expect(page.getByText("Apuntado en el cuaderno.")).toBeVisible();
  await expect(page.getByText(/· 23\.000 km/)).toBeVisible();
  await expect(page.getByText(/89,50/).first()).toBeVisible();

  // Se corrige sin borrarlo: los kilómetros eran 23.500.
  await page.getByRole("link", { name: "Corregir", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Corregir apunte" })).toBeVisible();
  await expect(page.getByLabel("¿Qué se le hizo?")).toHaveValue("Cambio de aceite y filtro");
  await page.getByLabel("Kilómetros").fill("23500");
  await page.getByRole("button", { name: "Guardar los cambios" }).click();
  await page.waitForURL(direccion);
  await expect(page.getByText(/· 23\.500 km/)).toBeVisible();
  await expect(page.getByText("La cifra está bien aunque sea menos de 23.500 km")).toBeVisible();

  // La ITV vence dentro de 10 días: sale como «Pronto» y en el inicio.
  const en10 = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Vence el").fill(en10);
  await page.getByRole("button", { name: "Guardar la fecha" }).click();
  await expect(page.getByText("Pronto")).toBeVisible();
  // Una segunda ITV para la misma moto no: se renueva la que hay.
  await page.getByLabel("Vence el").fill(en10);
  await page.getByRole("button", { name: "Guardar la fecha" }).click();
  await expect(page.getByText(/ya tiene apuntada esa fecha/)).toBeVisible();
  await page.goto("/c/demo/inicio");
  // En su cuadro de «Mi taller», lo primero que vence y cuántos días le quedan.
  const cuadroDelTaller = page.getByRole("navigation", { name: "De un vistazo" }).getByRole("link").filter({ hasText: "Mi taller" });
  await expect(cuadroDelTaller).toContainText("ITV de Honda CBR650R");
  await expect(cuadroDelTaller).toContainText(/\d+ días/);

  // Otra persona del club, aunque sea de la junta, no entra en el taller de esa moto.
  const otra = await browser.newContext({ baseURL });
  const junta = await otra.newPage();
  await entrar(junta, "junta@demo.test");
  const respuesta = await junta.goto(direccion);
  expect(respuesta?.status()).toBe(404);
  await otra.close();

  // Pasada la ITV: «Hecha: renovar un año» la lleva al año siguiente y deja de estar «Pronto».
  await page.goto(direccion);
  await page.getByRole("button", { name: "Hecha: renovar un año" }).click();
  await expect(page.getByText(/Renovada hasta el/)).toBeVisible();
  await expect(page.getByText("Pronto")).toHaveCount(0);

  // Un seguro que ya venció: se avisa al guardarlo y sale arriba, marcado como «Vencida».
  await page.getByText("Seguro", { exact: true }).first().click();
  await page.getByLabel("Vence el").fill(new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Guardar la fecha" }).click();
  await expect(page.getByText(/Ojo: ya ha vencido/)).toBeVisible();
  await expect(page.getByText("Vencida", { exact: true })).toBeVisible();
  await expect(page.locator("li", { hasText: "Vencida" }).first()).toContainText("Seguro");
  await page.locator("li", { hasText: "Vencida" }).first().getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(page.getByText("Vencida", { exact: true })).toHaveCount(0);

  // Se deja como estaba.
  await page.getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(page.getByRole("button", { name: "Renovar un año" })).toHaveCount(0);
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await expect(page.getByText("Cambio de aceite y filtro")).toHaveCount(0);
});

test("versión al pie, novedades, firmas de noticia, mote y ranking", async ({ page }) => {
  // Al pie de la web pública: versión, entorno y enlace a las novedades.
  await page.goto("/c/demo");
  await expect(page.getByTestId("version")).toHaveText(/^v\d+\.\d+\.\d+$/);
  await expect(page.getByTestId("entorno")).toHaveText("desarrollo");
  await page.getByRole("link", { name: "Novedades" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Novedades" })).toBeVisible();
  await expect(page.getByText("La que tienes")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lo que ya trae Jauría" })).toBeVisible();

  // Un socio ve quién publicó una noticia.
  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: /Ya hay fecha para la concentración/ }).click();
  await expect(page.getByTestId("firmas")).toContainText("Publicada por Lucía Martín");
  await page.getByRole("link", { name: "Motoclub Viento Sur" }).click();

  // El mote va por delante del nombre en «quién va».
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).click();
  // Sale en «Organiza» y en «quién va»; siempre con el mote.
  await expect(page.getByRole("link", { name: /Martuki/ }).first()).toBeVisible();
  await expect(page.getByText("Marta Salinas")).toHaveCount(0);

  // Ranking: las tres salidas ya celebradas de los datos de ejemplo.
  await page.getByRole("link", { name: "Socios", exact: true }).click();
  await page.getByRole("link", { name: /liga de salidas/i }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ranking" })).toBeVisible();
  // El rango y las insignias de quien mira.
  await expect(page.getByRole("tabpanel", { name: "Tú" }).getByText(/^Nivel \d+$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Racha" })).toBeVisible();
  // La vitrina enseña los tres mejores logros (cuáles depende de la fecha: «Fiel» cuenta meses seguidos), así que
  // se mira que haya alguno y el enlace a todos.
  await expect(page.getByRole("list", { name: "Vitrina de logros" }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver todos mis logros/ })).toHaveAttribute("href", "/c/demo/logros");
  // La clasificación va en su pestaña.
  await page.getByRole("tab", { name: "Clasificación" }).click();
  await page.getByRole("tab", { name: "Desde siempre" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "El Presi" })).toContainText("3 salidas");
  await expect(page.getByRole("listitem").filter({ hasText: "(tú)" })).toContainText("puntos");
});

test("chat del club: el general para los socios y el de la junta solo para la junta", async ({ page }) => {
  const mensaje = `Mensaje de recorrido ${Date.now()}`;
  const deJunta = `Tema de junta ${Date.now()}`;

  // Un socio escribe en el chat general y no tiene canal de junta.
  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: "Chat", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Chat" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Junta" })).toHaveCount(0);
  await page.getByLabel("Escribe un mensaje").fill(mensaje);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(mensaje)).toBeVisible();
  await page.goto("/c/demo/chat?canal=junta"); // aunque lo pida por la dirección, se queda en el general
  await expect(page.getByText("Lo ven todos los socios del club.")).toBeVisible();
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // La junta lo lee (le llega con el nombre de quien escribe), escribe en su canal y modera.
  await entrar(page, "junta@demo.test");
  await page.getByRole("link", { name: "Chat", exact: true }).click();
  await expect(page.getByText(mensaje)).toBeVisible();
  await page.getByRole("tab", { name: "Junta" }).click();
  await expect(page.getByText("Solo lo ve la junta, con la presidencia.")).toBeVisible();
  await page.getByLabel("Escribe un mensaje").fill(deJunta);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(deJunta)).toBeVisible();
  await opcionDelMensaje(page.getByRole("listitem").filter({ hasText: deJunta }), "Borrar mensaje");
  await expect(page.getByText(deJunta)).toHaveCount(0);

  // Y retira el del socio, para dejarlo como estaba.
  await page.getByRole("tab", { name: "General" }).click();
  await opcionDelMensaje(page.getByRole("listitem").filter({ hasText: mensaje }), "Borrar mensaje");
  await expect(page.getByText(mensaje)).toHaveCount(0);
});

test("quien lleva la salida reparte quién abre y quién cierra", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000001");
  await page.getByRole("button", { name: /quién abre, (quién )?cierra/ }).click();
  const hoja = page.getByRole("dialog", { name: "Quién hace qué en ruta" });
  await hoja.getByLabel("Cierra (escoba)").selectOption({ label: "Nuria Campos" });
  await hoja.getByLabel("Abre la ruta").selectOption({ label: "Paco Ortega" });
  await hoja.getByRole("button", { name: "Guardar" }).click();
  await expect(hoja.getByText("Guardado: ya sale en la salida.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Nuria Campos · cierra (escoba)" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "Nuria Campos" })).toBeVisible();

  // Se deja como estaba.
  await page.getByRole("button", { name: "Cambiar quién abre, cierra…" }).click();
  await hoja.getByLabel("Cierra (escoba)").selectOption("");
  await hoja.getByLabel("Abre la ruta").selectOption("");
  await hoja.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("link", { name: "Nuria Campos · cierra (escoba)" })).toHaveCount(0);
});

test("una hoja recién cerrada se vuelve a abrir al primer toque", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000001");
  const boton = page.getByRole("button", { name: /quién abre, (quién )?cierra/ });
  const hoja = page.getByRole("dialog", { name: "Quién hace qué en ruta" });
  await boton.click();
  await expect(hoja).toBeVisible();
  // Se toca el botón en el mismo instante en que la hoja se quita, antes de que el navegador avise de que se cerró.
  await boton.evaluate((b) => {
    const d = document.querySelector("dialog[open]")!;
    new MutationObserver((_, o) => {
      if (d.hasAttribute("open")) return;
      o.disconnect();
      (b as HTMLButtonElement).click();
      document.body.dataset.tocado = "si";
    }).observe(d, { attributes: true, attributeFilter: ["open"] });
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("body[data-tocado]")).toHaveCount(1);
  await page.waitForTimeout(400);
  await expect(hoja).toBeVisible();
  // Y se sigue cerrando bien.
  await page.keyboard.press("Escape");
  await expect(hoja).toBeHidden();
});

test("la APK de Android se descarga desde «Cómo instalarla» y Android la reconoce como de Jauría", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "App para Android" }).click();
  await expect(page).toHaveURL(/\/instalar#apk$/);
  const boton = page.getByRole("link", { name: "Descargar para Android" });
  await expect(boton).toHaveAttribute("href", "/descargas/jauria.apk");
  const apk = await request.get("/descargas/jauria.apk");
  expect(apk.status()).toBe(200);
  expect((await apk.body()).subarray(0, 2).toString()).toBe("PK");
  // La huella de la firma, para que la app se abra sin barra de dirección.
  const enlaces = await (await request.get("/.well-known/assetlinks.json")).json();
  expect(enlaces[0].target.package_name).toBe("club.jauria.pruebas");
  expect(enlaces[0].target.sha256_cert_fingerprints.length).toBeGreaterThan(0);
});

test("la víspera, la salida se guarda en el móvil y sin cobertura se ve su hoja de ruta", async ({ page, context }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const SALIDA = "30000000-0000-4000-8000-0000000000ef";
  await servicio.from("salidas").delete().eq("id", SALIDA);
  await servicio.from("salidas").insert({
    id: SALIDA, club_id: CLUB, titulo: "Prueba sin cobertura (recorrido)", fecha: new Date(Date.now() + 20 * 60 * 60_000).toISOString(),
    punto_encuentro: "Gasolinera de la entrada", encuentro_lat: 36.85, encuentro_lon: -2.95, creado_por: "10000000-0000-4000-8000-000000000001",
    comida: "Migas en la venta",
    paradas: [{ tipo: "cafe", km: 10, minutos: 20, sitio: "Bar del puerto" }],
  });
  await servicio.from("asistencias").insert({ salida_id: SALIDA, usuario_id: "10000000-0000-4000-8000-000000000004", club_id: CLUB });

  try {
    await entrar(page, "ruta@demo.test");
    // En el ordenador de desarrollo el ayudante del navegador no se pone solo; en la versión publicada, sí.
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    const ficha = `/c/demo/salidas/${SALIDA}`;
    await page.goto(ficha);
    await expect(page.getByText("Guardada en este móvil para ir sin cobertura")).toBeVisible({ timeout: 20_000 });

    await context.setOffline(true);
    await page.goto(ficha);
    await expect(page.getByRole("heading", { level: 1, name: "Prueba sin cobertura (recorrido)" })).toBeVisible();
    await expect(page.getByText("Migas en la venta")).toBeVisible();
    await expect(page.getByText("Bar del puerto")).toBeVisible();
    await expect(page.getByRole("link", { name: /Quien organiza/ })).toHaveAttribute("href", /^tel:/);
    await expect(page.getByRole("link", { name: /Emergencias\s*112/ })).toHaveAttribute("href", "tel:112");

    // Cualquier otra pantalla sin red: «Sin cobertura», con la salida guardada para abrirla.
    await page.goto("/c/demo/inicio");
    await expect(page.getByText("Tus salidas guardadas en el móvil")).toBeVisible();
    await page.getByRole("link", { name: /Prueba sin cobertura \(recorrido\)/ }).click();
    await expect(page.getByText("A quién llamar")).toBeVisible();
  } finally {
    await context.setOffline(false);
    await servicio.from("salidas").delete().eq("id", SALIDA);
  }
});

test("la app de Android vieja ve «Hay una versión nueva de la app» con «Actualizar» y el navegador no", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  // La app arranca en /app con su número: aquí, uno muy viejo.
  await page.goto("/app?apk=100");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  // En el navegador normal no sale nunca.
  await expect(page.getByRole("region", { name: "Versión nueva de la app" })).toHaveCount(0);
  // Dentro de la app (a pantalla completa), sí, con «Actualizar» que abre la app para bajarla e instalarla.
  // (El navegador de las pruebas no sabe hacer de app: se le dice que va a pantalla completa.)
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q.includes("display-mode: standalone") ? ({ matches: true, media: q } as MediaQueryList) : original(q));
  });
  await page.reload();
  const aviso = page.getByRole("region", { name: "Versión nueva de la app" });
  await expect(aviso.getByText("Hay una versión nueva de la app")).toBeVisible();
  await expect(aviso.getByText("Un minuto, y no pierdes nada.")).toBeVisible();
  await expect(aviso.getByRole("link", { name: "Actualizar" })).toHaveAttribute("href", /^intent:\/\/actualizar#Intent;scheme=club\.jauria\.pruebas;package=club\.jauria\.pruebas;end$/);
  await aviso.getByRole("button", { name: "Ahora no" }).click();
  await expect(aviso).toHaveCount(0);
  // «Ahora no» dura un día: al volver a abrir la app no sale otra vez.
  await page.reload();
  await expect(page.getByRole("region", { name: "Versión nueva de la app" })).toHaveCount(0);
  // Pasado el día, vuelve.
  await page.evaluate(() => {
    const [numero] = (localStorage.getItem("jauria:actualizar-app-quitado") ?? "").split(":");
    localStorage.setItem("jauria:actualizar-app-quitado", `${numero}:${Date.now() - 25 * 3600 * 1000}`);
  });
  await page.reload();
  await expect(page.getByRole("region", { name: "Versión nueva de la app" })).toBeVisible();
  // Con la app al día, no sale.
  await page.goto("/app?apk=9999999");
  await page.reload();
  await expect(page.getByRole("region", { name: "Versión nueva de la app" })).toHaveCount(0);
});

// «La ruta de la semana» (idea de Family Bike, 15/12/2026): una ruta abierta que ya se hizo, con su forma, sin el punto
// de encuentro. Con una sola hecha, sale esa.
test("la portada enseña la ruta de la semana, con su forma y sin dónde se quedó", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000f8";
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio.from("salidas").insert({
    id,
    club_id: "c0000000-0000-4000-8000-000000000001",
    titulo: "Vuelta por la Alpujarra",
    fecha: new Date(Date.now() - 10 * 86_400_000).toISOString(),
    punto_encuentro: "Gasolinera de la prueba",
    abierta: true,
    oficial: true,
    ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3], [36.99, -2.2], [36.93, -2.1]],
    creado_por: "10000000-0000-4000-8000-000000000001",
  });
  expect(error).toBeNull();
  try {
    // Con `?q=` se monta en el momento: la de siempre está guardada y tarda hasta 5 minutos en enterarse.
    await page.goto("/?q=");
    const semana = page.getByRole("link", { name: /La ruta de la semana/ });
    await expect(semana).toContainText("Vuelta por la Alpujarra");
    await expect(semana.getByRole("img", { name: "Forma de la ruta" })).toBeVisible();
    await expect(semana).not.toContainText("Gasolinera de la prueba");
    await semana.click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salida/${id}$`));
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("la portada sale ya hecha a quien no ha entrado, y quien ha entrado va a su club", async ({ page, request }) => {
  const guardada = await request.get("/?de=instagram");
  expect(guardada.status()).toBe(200);
  // Guardada: no se monta en cada visita (si vuelve a decir «no-store», algo de la portada lee cookies).
  expect(guardada.headers()["cache-control"]).toContain("s-maxage=300");
  expect(await guardada.text()).toMatch(/<link rel="canonical" href="[^"]*:3002\/?"/);
  // Con su propia dirección no se enseña: lleva a la raíz.
  const directa = await request.get("/portada", { maxRedirects: 0 });
  expect(directa.status()).toBe(308);
  // El buscador de clubes sigue funcionando.
  await page.goto("/?q=viento");
  await expect(page.getByRole("link", { name: /Motoclub Viento Sur/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Moto Club Cabo Mayor/ })).toHaveCount(0);
  await entrar(page, "socio@demo.test");
  await page.goto("/");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
});

test("la app se abre en el último club que se miró, y lo olvida al salir o si ya no es suyo", async ({ page, context }) => {
  const apuntado = async () => (await context.cookies()).find((c) => c.name === "jauria_club")?.value ?? null;
  await entrar(page, "socio@demo.test");
  await expect.poll(apuntado).toBe("demo");
  // Derecho, sin pasar por la raíz.
  const salto = await page.request.get("/", { maxRedirects: 0 });
  expect(salto.status()).toBe(307);
  expect(salto.headers()["location"]).toMatch(/\/c\/demo\/inicio$/);
  // Un club en el que no está: se le explica y no se queda abriéndose ahí.
  await page.goto("/c/ejemplo-norte/inicio");
  await expect(page).toHaveURL(/\/c\/ejemplo-norte\?fuera=1$/);
  await expect.poll(apuntado).toBeNull();
  await page.goto("/");
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  await expect.poll(apuntado).toBe("demo");
  // Uno que ya no existe.
  await context.addCookies([{ name: "jauria_club", value: "no-existe-ya", url: new URL("/", page.url()).href }]);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Por aquí no hay carretera" })).toBeVisible();
  await expect.poll(apuntado).toBeNull();
  await page.getByRole("link", { name: "Volver al principio" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  await expect.poll(apuntado).toBe("demo");
  // Con la sesión caducada, a entrar; y quien entra va a un club suyo aunque el apuntado fuera otro.
  await context.clearCookies({ name: /^sb-/ });
  await context.addCookies([{ name: "jauria_club", value: "ejemplo-norte", url: new URL("/", page.url()).href }]);
  await page.goto("/c/ejemplo-norte/inicio");
  await expect(page).toHaveURL(/\/entrar\?club=ejemplo-norte/);
  await page.getByLabel("Email").fill("socio@demo.test");
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  // Al salir, la portada.
  await page.goto("/c/demo/perfil");
  await page.locator("form[data-salir]").last().getByRole("button").click();
  await expect(page).toHaveURL(/\/$/);
  expect(await apuntado()).toBeNull();
});

test("la portada cuenta cómo cuida al grupo en la carretera", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 2, name: "Que nadie se quede atrás" })).toBeVisible();
  await expect(page.getByText("Así lo ve quien lleva la salida, en plena ruta")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Quién abre, quién cierra y quién falta en ruta" })).toBeVisible();
});

test("la tabla de la portada enseña en el móvil lo que más se nota y, con un toque, la tabla entera", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const tabla = page.getByRole("table");
  await expect(tabla.getByRole("cell", { name: "Salidas con «me apunto», plazas y quién va" })).toBeVisible();
  await expect(tabla.getByRole("cell", { name: "Encuestas", exact: true })).toBeHidden();
  const boton = page.getByRole("button", { name: /Ver la tabla entera/ });
  await boton.click();
  await expect(tabla.getByRole("cell", { name: "Encuestas", exact: true })).toBeVisible();
  await expect(tabla.getByRole("columnheader", { name: "En el club" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver solo lo que más se nota" })).toHaveAttribute("aria-expanded", "true");
  // En el ordenador va entera desde el principio y sin el botón.
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.reload();
  await expect(tabla.getByRole("cell", { name: "Encuestas", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Ver la tabla entera/ })).toBeHidden();
});

test("quien cierra ve en el directo que alguien se ha quedado atrás, y los demás no", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const SALIDA = "30000000-0000-4000-8000-0000000000ee";
  const u = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
  await servicio.from("salidas").delete().eq("id", SALIDA);
  await servicio.from("salidas").insert({
    id: SALIDA, club_id: CLUB, titulo: "Prueba de rezagados (recorrido)", fecha: new Date(Date.now() + 60 * 60_000).toISOString(),
    punto_encuentro: "Local del club", encuentro_lat: 36.85, encuentro_lon: -2.95, creado_por: u(4),
  });
  await servicio.from("asistencias").insert([4, 6, 7].map((n) => ({ salida_id: SALIDA, usuario_id: u(n), club_id: CLUB })));
  await servicio.from("salida_papeles").insert([
    { salida_id: SALIDA, papel: "guia", usuario_id: u(4), club_id: CLUB },
    { salida_id: SALIDA, papel: "escoba", usuario_id: u(6), club_id: CLUB },
  ]);
  // Marta abre y Elena cierra cerca; Javi, a unos 15 km.
  await servicio.from("ubicaciones").insert([
    { salida_id: SALIDA, usuario_id: u(4), club_id: CLUB, lat: 36.9, lon: -2.8 },
    { salida_id: SALIDA, usuario_id: u(6), club_id: CLUB, lat: 36.895, lon: -2.82 },
    { salida_id: SALIDA, usuario_id: u(7), club_id: CLUB, lat: 36.85, lon: -2.95 },
  ]);
  await servicio.from("salidas").update({ fecha: new Date(Date.now() - 30 * 60_000).toISOString() }).eq("id", SALIDA);

  try {
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA}`);
    const aviso = page.getByRole("region", { name: "Se ha quedado atrás" });
    await expect(aviso).toContainText("Alguien se ha quedado atrás");
    await expect(aviso).toContainText(/Javi\s*a 1\d(,\d)? km de quien abre/);
    // Quien cierra no lleva la salida: no tiene la pantalla del grupo entero.
    await expect(aviso.getByRole("link", { name: "Ver el grupo entero y llamar" })).toHaveCount(0);

    // Javi, que solo va, no ve avisos de nadie.
    await page.context().clearCookies();
    await entrar(page, "socio2@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA}`);
    await expect(page.getByRole("button", { name: /Compartir mi ubicación|Dejar de compartir/ })).toBeVisible();
    await expect(page.getByRole("region", { name: "Se ha quedado atrás" })).toHaveCount(0);
  } finally {
    await servicio.from("salidas").delete().eq("id", SALIDA);
  }
});

test("quien lleva una salida empezada ve en una pantalla a quién tiene que mirar del grupo", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const SALIDA = "30000000-0000-4000-8000-0000000000ed";
  const u = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
  await servicio.from("salidas").delete().eq("id", SALIDA);
  // Se crea para dentro de una hora (para poder apuntar gente y compartir posición) y luego se pasa a hace 40 minutos.
  await servicio.from("salidas").insert({
    id: SALIDA, club_id: CLUB, titulo: "Prueba del grupo (recorrido)", fecha: new Date(Date.now() + 60 * 60_000).toISOString(),
    punto_encuentro: "Local del club", encuentro_lat: 36.85, encuentro_lon: -2.95, creado_por: u(4),
  });
  await servicio.from("asistencias").insert([4, 6, 7, 1].map((n) => ({ salida_id: SALIDA, usuario_id: u(n), club_id: CLUB })));
  await servicio.from("salida_papeles").insert({ salida_id: SALIDA, papel: "guia", usuario_id: u(4), club_id: CLUB });
  await servicio.from("llegadas").insert([4, 6, 7].map((n) => ({ salida_id: SALIDA, usuario_id: u(n), club_id: CLUB, donde: "encuentro" })));
  // Marta abre; Javi va a unos 15 km.
  await servicio.from("ubicaciones").insert([
    { salida_id: SALIDA, usuario_id: u(4), club_id: CLUB, lat: 36.9, lon: -2.8 },
    { salida_id: SALIDA, usuario_id: u(7), club_id: CLUB, lat: 36.85, lon: -2.95 },
  ]);
  await servicio.from("vueltas").insert({ salida_id: SALIDA, usuario_id: u(6), club_id: CLUB });
  await servicio.from("salidas").update({ fecha: new Date(Date.now() - 40 * 60_000).toISOString() }).eq("id", SALIDA);

  try {
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA}`);
    await page.getByRole("link", { name: "El grupo en ruta: quién falta" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "El grupo en ruta" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("2 personas necesitan que las mires");
    const fila = (nombre: string) => page.locator("main ul.canto > li").filter({ hasText: nombre });
    await expect(fila("El Presi")).toContainText("No ha llegado al punto de encuentro ni comparte el directo");
    await expect(fila("Javi")).toContainText(/A 1\d(,\d)? km de quien abre/);
    await expect(fila("Elena Vargas")).toContainText("En casa desde las");
    await expect(page.locator("main ul.canto > li").last()).toContainText("Elena Vargas");

    // Quien solo va a la salida no la ve: vuelve a la ficha.
    await page.context().clearCookies();
    await entrar(page, "socio2@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA}/grupo`);
    await expect(page).toHaveURL(new RegExp(`/salidas/${SALIDA}$`));
    await expect(page.getByRole("link", { name: "El grupo en ruta: quién falta" })).toHaveCount(0);
  } finally {
    await servicio.from("salidas").delete().eq("id", SALIDA);
  }
});

test("sin nadie que abra, el aviso de rezagado se mide desde quien lleva la salida", async ({ page }) => {
  // El aviso no intenta vibrar antes de que se toque la pantalla (el navegador lo apunta como error en la consola).
  const vibraciones: string[] = [];
  page.on("console", (m) => {
    if (/vibrate/i.test(m.text())) vibraciones.push(m.text());
  });
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const SALIDA = "30000000-0000-4000-8000-0000000000ec";
  const u = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
  await servicio.from("salidas").delete().eq("id", SALIDA);
  // Una salida pequeña de Marta, sin papeles repartidos: solo ella y Javi comparten (antes no saltaba nada).
  await servicio.from("salidas").insert({
    id: SALIDA, club_id: CLUB, titulo: "Prueba sin quien abra (recorrido)", fecha: new Date(Date.now() + 60 * 60_000).toISOString(),
    punto_encuentro: "Local del club", encuentro_lat: 36.85, encuentro_lon: -2.95, creado_por: u(4),
  });
  await servicio.from("asistencias").insert([4, 7].map((n) => ({ salida_id: SALIDA, usuario_id: u(n), club_id: CLUB })));
  await servicio.from("llegadas").insert([4, 7].map((n) => ({ salida_id: SALIDA, usuario_id: u(n), club_id: CLUB, donde: "encuentro" })));
  await servicio.from("ubicaciones").insert([
    { salida_id: SALIDA, usuario_id: u(4), club_id: CLUB, lat: 36.9, lon: -2.8 },
    { salida_id: SALIDA, usuario_id: u(7), club_id: CLUB, lat: 36.85, lon: -2.95 },
  ]);
  await servicio.from("salidas").update({ fecha: new Date(Date.now() - 30 * 60_000).toISOString() }).eq("id", SALIDA);

  try {
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA}/grupo`);
    await expect(page.getByRole("heading", { level: 1, name: "El grupo en ruta" })).toBeVisible();
    const fila = page.locator("main ul.canto > li").filter({ hasText: "Javi" });
    await expect(fila).toContainText(/A 1\d(,\d)? km de quien lleva la salida/);
    expect(vibraciones).toEqual([]);
  } finally {
    await servicio.from("salidas").delete().eq("id", SALIDA);
  }
});

test("el jefe de ruta sube el cartel de una salida y sale en la salida", async ({ page, browser, baseURL }) => {
  const irAEditar = async () => {
    await page.getByRole("link", { name: "Editar o cancelar la salida" }).click();
    await page.waitForURL(/\/editar$/);
  };

  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: /Vuelta al cabo con paella/ }).click();
  await irAEditar();
  await page.getByLabel("Subir cartel").setInputFiles(FOTO);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("img", { name: "Cartel de Vuelta al cabo con paella" })).toHaveAttribute("src", /\/storage\/v1\/object\/public\/club\/c0000000-0000-4000-8000-000000000001\/.+\.webp$/);

  // En la página pública de la salida (la que se comparte), el cartel sale entero y grande, no solo de fondo.
  const salidaId = page.url().match(/\/salidas\/([0-9a-f-]{36})/)![1];
  const fuera = await browser.newContext({ baseURL });
  const publica = await fuera.newPage();
  await publica.goto(`/c/demo/salida/${salidaId}`);
  const cartelPublico = publica.getByRole("img", { name: "Cartel de Vuelta al cabo con paella" });
  await expect(cartelPublico).toBeVisible();
  expect((await cartelPublico.boundingBox())!.width).toBeGreaterThan(250);
  await fuera.close();

  // Se deja como estaba, para poder repetir la prueba.
  await irAEditar();
  await page.getByRole("button", { name: "Quitar foto" }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Vuelta al cabo con paella" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Cartel de Vuelta al cabo con paella" })).toHaveCount(0);
});

test("el calendario del club enseña el mes y deja pasar a otro", async ({ page }) => {
  await entrar(page, "socio2@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  // Esperar a la pantalla de salidas antes de seguir: si no, el inicio puede llegar tarde y ponerse encima.
  await page.waitForURL(/\/c\/demo\/salidas$/);
  await page.getByRole("link", { name: "Calendario" }).click();
  await page.waitForURL(/\/calendario/);
  await expect(page.getByRole("heading", { level: 1, name: "Calendario" })).toBeVisible();
  await page.getByRole("button", { name: "Mes siguiente" }).click();
  await expect(page.getByRole("button", { name: "Volver al mes de hoy" })).toBeVisible();
  await expect(page).toHaveURL(/\/calendario\?mes=\d{4}-\d{2}$/); // la dirección lo recuerda, sin recargar
});

test("un socio sube una foto a la galería de una salida celebrada y vota la moto del día", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000021");
  await expect(page.getByRole("heading", { level: 1, name: "Desayuno motero en la sierra" })).toBeVisible();

  await page.getByLabel("Añadir fotos").setInputFiles(FOTO);
  await page.getByRole("button", { name: "Subir fotos" }).click();
  await expect(page.getByRole("img", { name: "Foto de la salida" })).toHaveCount(1);
  // Al tocarla se abre a pantalla completa, y se cierra con su botón.
  await page.getByRole("img", { name: "Foto de la salida" }).click();
  await expect(page.getByRole("dialog", { name: "Fotos" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Fotos" }).getByText("1 / 1")).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("dialog", { name: "Fotos" })).toHaveCount(0);
  await page.getByRole("button", { name: "Borrar foto" }).click();
  await expect(page.getByRole("img", { name: "Foto de la salida" })).toHaveCount(0);

  await page.getByRole("button", { name: /^Votar la moto de / }).first().click();
  await expect(page.getByText("Tu voto")).toBeVisible();
});

test("el jefe de ruta pone dónde se come y sale en la salida", async ({ page }) => {
  // Se empieza sin comida ni paradas, para poder repetir la prueba (las paradas tienen tope).
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await servicio.from("salidas").update({ comida: null, paradas: [] }).eq("titulo", "Vuelta al cabo con paella");
  await entrar(page, "ruta@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: /Vuelta al cabo con paella/ }).click();
  await page.getByRole("link", { name: "Editar o cancelar la salida" }).click();
  // Dónde se come va como parada «Comida» (8/12/2026): con su sitio sale en «Dónde se come» de la salida.
  await page.getByRole("button", { name: "+ Comida" }).click();
  await page.getByLabel("Dónde (opcional)").last().fill("Chiringuito La Isleta, a las 14:30");
  await page.getByText("Media", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(/Chiringuito La Isleta, a las 14:30 \(km \d+\)/)).toBeVisible();
  await expect(page.getByText("Dificultad")).toBeVisible();
});
test("con el reloj del móvil adelantado y sin cobertura, la ubicación sale y «Tengo un problema» no se pierde", async ({ page, context }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000d7";
  const elena = "10000000-0000-4000-8000-000000000006";
  await servicio.from("salidas").delete().eq("id", id);
  await servicio.from("salidas").insert({
    id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba del reloj", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club",
  });
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: elena });
  try {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 36.84, longitude: -2.46, accuracy: 3000 });
    await entrar(page, "socio@demo.test");
    // El móvil va 10 minutos adelantado.
    await page.addInitScript(() => {
      const deVerdad = Date.now.bind(Date);
      Date.now = () => deVerdad() + 10 * 60_000;
    });
    await page.goto(`/c/demo/salidas/${id}`);
    await page.getByRole("button", { name: "Compartir mi ubicación" }).click();
    await expect(page.getByRole("list", { name: "Quién comparte su ubicación" }).getByText("ahora mismo")).toBeVisible();

    await page.getByRole("button", { name: "Tengo un problema en ruta" }).click();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Pinchazo" }).click();
    await expect(page.getByText(/No se ha podido enviar/).first()).toBeVisible();
    await expect(page.getByText("36.84000, -2.46000 (± 3 km)")).toBeVisible();
    // Sin cobertura, lo escrito queda en el botón de WhatsApp.
    const whatsapp = page.getByRole("link", { name: /WhatsApp/ }).first();
    expect(decodeURIComponent((await whatsapp.getAttribute("href"))!)).toMatch(/pinchazo\. Estoy más o menos aquí \(± 3 km\)/);
  } finally {
    await context.setOffline(false);
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("una salida que viene con gente apuntada no se borra sin cancelarla antes", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000d8";
  await servicio.from("salidas").delete().eq("id", id);
  await servicio.from("salidas").insert({
    id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba de borrar", fecha: new Date(Date.now() + 5 * 86_400_000).toISOString(), punto_encuentro: "Local del club",
  });
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: "10000000-0000-4000-8000-000000000006" });
  try {
    await entrar(page, "presidente@demo.test");
    await page.goto(`/c/demo/salidas/${id}/editar`);
    await page.locator('input[name="seguro"]').last().check();
    await page.getByRole("button", { name: "Borrar la salida" }).click();
    await expect(page.getByText(/Hay gente apuntada: cancélala primero/)).toBeVisible();
    expect((await servicio.from("salidas").select("id").eq("id", id)).data).toHaveLength(1);
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("quien va a una salida comparte su ubicación y sale en la lista", async ({ page, context, browser, baseURL }) => {
  // Una salida que empieza dentro de una hora, con Elena apuntada. Solo se puede montar con la clave de servicio local.
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000e2";
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba en directo", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club" });
  expect(error).toBeNull();
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: "10000000-0000-4000-8000-000000000006" });

  try {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 36.84, longitude: -2.46 });
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${id}`);
    await expect(page.getByText("Solo la ven quienes van a esta salida y quien la organiza", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: "Compartir mi ubicación" }).click();
    await expect(page.getByText("ahora mismo")).toBeVisible();
    // Quien organiza la ve en la lista y, cuando ella para, lo lee sin alarma: no es que se haya perdido (foro, 10/12).
    const otro = await browser.newContext({ baseURL });
    const presi = await otro.newPage();
    await entrar(presi, "presidente@demo.test");
    await presi.goto(`/c/demo/salidas/${id}`);
    const lista = presi.getByRole("list", { name: "Quién comparte su ubicación" });
    await expect(lista.getByText("Elena")).toBeVisible();
    await page.getByRole("button", { name: "Dejar de compartir mi ubicación" }).click();
    await expect(page.getByText("Nadie está compartiendo su ubicación ahora mismo.")).toBeVisible();
    await expect(presi.getByRole("list", { name: "Han dejado de compartir" }).getByText(/Elena .*ha dejado de compartir \(ahora mismo\)/)).toBeVisible({ timeout: 20_000 });
    await expect(presi.getByText(/quedado atrás/)).toHaveCount(0);
    await otro.close();
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("un socio cambia su contraseña desde el perfil y la vuelve a dejar como estaba", async ({ page }) => {
  const OTRA = "Otra-clave-2026";
  await entrar(page, "socio3@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await page.getByRole("link", { name: /Tu cuenta/ }).click();
  for (const [actual, nueva] of [[CONTRASENA, OTRA], [OTRA, CONTRASENA]] as const) {
    await page.getByLabel("Contraseña actual").fill(actual);
    await page.getByLabel("Contraseña nueva").fill(nueva);
    await page.getByLabel("Repítela").fill(nueva);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("Contraseña cambiada.")).toBeVisible();
    await page.reload();
  }
});

test("la administración cambia su contraseña y no pierde el segundo paso", async ({ page }) => {
  const OTRA = "Otra-clave-de-gestion-2026"; // Sin «admin» dentro: la contraseña no puede llevar el email (revisión del 21/12).
  await entrarComoAdmin(page);
  await page.goto("/c/demo/perfil/cuenta");
  for (const [actual, nueva] of [[CONTRASENA, OTRA], [OTRA, CONTRASENA]] as const) {
    await page.getByLabel("Contraseña actual").fill(actual);
    await page.getByLabel("Contraseña nueva").fill(nueva);
    await page.getByLabel("Repítela").fill(nueva);
    await page.getByRole("button", { name: "Cambiar contraseña" }).click();
    await expect(page.getByText("Contraseña cambiada.")).toBeVisible();
    await page.reload();
  }
  // Sigue con el código del móvil hecho: entra en la administración sin que se lo vuelva a pedir.
  await page.goto("/admin");
  await expect(page.getByRole("link", { name: "Nuevo club" })).toBeVisible();
  await expect(page.getByLabel("Código de 6 cifras")).toHaveCount(0);
});

test("la junta crea una encuesta con más opciones, le añade otra después y la borra", async ({ page }) => {
  const pregunta = `¿Dónde paramos a comer? ${Date.now()}`;
  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/encuestas");
  await page.getByLabel("Pregunta").fill(pregunta);
  await page.getByLabel("Opción 1", { exact: true }).fill("Venta El Pilar");
  await page.getByLabel("Opción 2", { exact: true }).fill("Asador");
  await page.getByRole("button", { name: "Añadir otra opción" }).click();
  await page.getByLabel("Opción 3", { exact: true }).fill("Bocadillo");
  await page.getByRole("button", { name: "Publicar la encuesta" }).click();
  await expect(page.getByText("Encuesta publicada.")).toBeVisible();

  const tarjeta = page.getByRole("article").filter({ hasText: pregunta });
  // Quien la lleva ve el recuento aunque no haya votado, y debajo puede votar.
  await expect(tarjeta.getByRole("list", { name: "Resultados" }).getByText("Bocadillo")).toBeVisible();
  await expect(tarjeta.locator("label").filter({ hasText: "Bocadillo" })).toBeVisible();
  await tarjeta.getByText("Añadir una opción").click();
  await tarjeta.getByLabel("Opción nueva").fill("Gasolinera");
  await tarjeta.getByRole("button", { name: "Añadir la opción" }).click();
  await expect(tarjeta.getByRole("list", { name: "Resultados" }).getByText("Gasolinera")).toBeVisible();

  // Se deja como estaba.
  await tarjeta.getByRole("button", { name: "Borrarla" }).click();
  await expect(page.getByText(pregunta)).toHaveCount(0);
});

test("la administración crea un club, le saca la invitación de presidente y lo borra", async ({ page }) => {
  const direccion = "club-recorrido";
  await entrarComoAdmin(page);
  await expect(page.getByRole("heading", { level: 1, name: "Administración" })).toBeVisible();

  await page.getByRole("link", { name: "Nuevo club" }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Club de Recorrido");
  await page.getByLabel("Dirección").fill(direccion);
  await page.getByLabel("Nombre de quien lo lleva").fill("Presi de Recorrido");
  await page.getByRole("button", { name: "Crear y sacar su invitación" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Club de Recorrido" })).toBeVisible();
  await expect(page.getByTestId("enlace-invitacion")).toContainText(`/c/${direccion}/unirse/`);

  await page.getByLabel(`Para confirmar, escribe su dirección: ${direccion}`).fill(direccion);
  await page.getByRole("button", { name: "Borrar el club para siempre" }).click();
  await expect(page.getByText("Club borrado, con todo lo suyo.")).toBeVisible();
});

test("el taller de la administración: resumen, una mesa por agente con su tarea y parte por días", async ({ page }) => {
  test.setTimeout(90_000);
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: antes } = await servicio.from("taller_agentes").select("estado, ahora").eq("id", "dia").single();
  await servicio.from("taller_agentes").update({ estado: "trabajando", ahora: "Probando el taller nuevo" }).eq("id", "dia");
  await servicio.from("taller_registro").insert({ agente: "dia", texto: `${TITULO_DE_PRUEBA} parte del taller`, resultado: "bien" });
  try {
    await entrarComoAdmin(page);
    await page.goto("/admin/taller");
    await expect(page.getByRole("heading", { level: 1, name: "El taller" })).toBeVisible();
    // Resumen de arriba, la mesa de quien trabaja con su tarea, cuándo entra quien descansa y el parte de hoy.
    await expect(page.getByText(/trabajando:.*Toñi/)).toBeVisible();
    await expect(page.locator("#mesa-dia")).toContainText("Trabajando");
    await expect(page.locator("#mesa-dia")).toContainText("Probando el taller nuevo");
    await expect(page.locator("#mesa-nocturno")).toContainText("Entra ");
    await expect(page.getByRole("heading", { level: 3, name: "Hoy" })).toBeVisible();
    await expect(page.locator("li", { hasText: `${TITULO_DE_PRUEBA} parte del taller` })).toContainText("bien");
  } finally {
    await servicio.from("taller_agentes").update({ estado: antes?.estado ?? "durmiendo", ahora: antes?.ahora ?? null }).eq("id", "dia");
    await servicio.from("taller_registro").delete().like("texto", `${TITULO_DE_PRUEBA} %`);
  }
});

test("un socio avisa de un problema y no ve la administración", async ({ page }) => {
  await entrar(page, "socio3@demo.test");
  await page.getByRole("link", { name: "Perfil", exact: true }).click();
  await expect(page.getByRole("link", { name: "Administración de Jauría" })).toHaveCount(0);
  await page.getByRole("link", { name: "Avisar de un problema o pedir ayuda" }).click();
  await page.getByLabel("¿Qué pasa?").fill(`${TITULO_DE_PRUEBA} aviso`);
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await expect(page.getByText("Aviso enviado.")).toBeVisible();

  const respuesta = await page.goto("/admin");
  expect(respuesta?.status()).toBe(404);
});

test("la salida dice quién la organiza y tiene su chat de dudas", async ({ page }) => {
  await entrar(page, "socio4@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await page.getByRole("link", { name: new RegExp(SALIDA) }).click();
  await expect(page.getByText("Organiza", { exact: true })).toBeVisible();
  await page.getByLabel("Escribe tu duda").fill(`${TITULO_DE_PRUEBA} duda`);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(`${TITULO_DE_PRUEBA} duda`)).toBeVisible();
  await page.getByRole("button", { name: "Más opciones del mensaje" }).last().click();
  await page.getByRole("button", { name: "Borrar mensaje" }).click();
  await expect(page.getByText(`${TITULO_DE_PRUEBA} duda`)).toHaveCount(0);
});

test("quien olvidó la contraseña pide el correo, abre el enlace y pone una nueva", async ({ page }) => {
  const EMAIL = "socio2@demo.test";
  const BUZON = "http://127.0.0.1:56324/api/v1"; // buzón de pruebas del Supabase local
  const antes = Date.now();

  // Antes de pedirla se equivoca cinco veces: la cuenta queda frenada.
  await page.goto("/entrar");
  for (let i = 0; i < 5; i++) {
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Contraseña").fill(`no-es-esta-${i}`);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByText(/Email o contraseña incorrectos|Demasiados intentos/)).toBeVisible();
  }
  // «¿Se te ha olvidado?» está justo debajo del aviso de contraseña incorrecta, no arriba del todo.
  const aviso = await page.getByText(/Email o contraseña incorrectos|Demasiados intentos/).boundingBox();
  const olvido = await page.getByRole("link", { name: "¿Se te ha olvidado la contraseña?" }).boundingBox();
  expect(olvido!.y).toBeGreaterThan(aviso!.y);
  expect(olvido!.y - (aviso!.y + aviso!.height)).toBeLessThan(200);
  await page.getByRole("link", { name: "¿Se te ha olvidado la contraseña?" }).click();
  // El email que acaba de escribir ya está puesto: no hay que repetirlo.
  await expect(page.getByLabel("Tu email")).toHaveValue(EMAIL);
  await page.getByRole("button", { name: "Mandarme el enlace" }).click();
  await expect(page.getByText(/te acabamos de mandar un correo/)).toBeVisible();

  // El correo llega al buzón de pruebas: se saca de él el enlace.
  let enlace = "";
  await expect(async () => {
    const lista = (await (await fetch(`${BUZON}/search?query=${encodeURIComponent(`to:${EMAIL}`)}`)).json()) as { messages: { ID: string; Created: string }[] };
    const nuevo = lista.messages.find((m) => Date.parse(m.Created) >= antes - 5_000);
    expect(nuevo).toBeTruthy();
    const correo = (await (await fetch(`${BUZON}/message/${nuevo!.ID}`)).json()) as { HTML: string; Subject: string };
    expect(correo.Subject).toBe("Pon una contraseña nueva en Jauría");
    enlace = correo.HTML.match(/href="([^"]*\/auth\/confirmar[^"]*)"/)![1]!.replaceAll("&amp;", "&");
  }).toPass({ timeout: 20_000 });

  // El antivirus del correo lo abre antes que ella, dos veces: abrirlo no lo gasta, solo el botón.
  for (let i = 0; i < 2; i++) expect((await fetch(enlace)).status).toBe(200);
  await page.goto(enlace);
  await page.getByRole("button", { name: "Poner contraseña nueva" }).click();
  await expect(page.getByLabel("Contraseña nueva")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Pon tu contraseña nueva" })).toBeVisible();
  await expect(page.getByText(/Para no tener que recordarla/)).toBeVisible();
  await page.getByLabel("Contraseña nueva").fill("Recuperada-2026");
  await page.getByLabel("Repítela").fill("Recuperada-2026");
  await page.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);

  // Con la contraseña nueva vuelve a entrar sin esperar: los fallos de antes ya no le frenan.
  await salirDeLaCuenta(page);
  await page.goto("/entrar");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Contraseña").fill("Recuperada-2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);

  // Se deja como estaba, para poder repetir la prueba.
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await servicio.auth.admin.listUsers({ perPage: 200 });
  const usuario = data.users.find((u) => u.email === EMAIL)!;
  await servicio.auth.admin.updateUserById(usuario.id, { password: CONTRASENA });
});

test("la administración entra en un club que no es el suyo y puede editar sus salidas", async ({ page }) => {
  await entrarComoAdmin(page);
  await page.getByRole("link", { name: /Moto Club Cabo Mayor/ }).click();
  await page.getByRole("button", { name: "Entrar a arreglarlo todo" }).click();
  await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
  await expect(page.getByText("Administración de Jauría").first()).toBeVisible();
  await page.getByRole("link", { name: "Salidas", exact: true }).click();
  await expect(page).toHaveURL(/\/c\/ejemplo-norte\/salidas$/);
  // La primera salida de la lista (no el botón «Proponer una salida»).
  await page.locator("main a[href*='/salidas/']:not([href$='/nueva'])").first().click();
  await expect(page.getByRole("link", { name: "Editar o cancelar la salida" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Me apunto" })).toHaveCount(0);
});

test("la administración ve como es los clubes donde es miembro y entra a arreglarlos desde su panel", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await servicio.auth.admin.listUsers({ perPage: 200 });
  const admin = data.users.find((u) => u.email === "admin@jauria.test")!;
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  // Primero entra (con un club, al entrar iría a él y no a la administración) y luego se le hace socio.
  await entrarComoAdmin(page);
  await servicio.from("miembros").upsert({ club_id: club!.id, usuario_id: admin.id, rol: "socio", activo: true });
  try {
    await page.goto("/c/demo/inicio");
    await expect(page.getByRole("banner").getByText("Administración de Jauría")).toHaveCount(0);
    await expect(page.getByRole("region", { name: /Pon en marcha/ })).toHaveCount(0);
    await page.goto(`/admin/clubes/${club!.id}`);
    await page.getByRole("button", { name: "Entrar a arreglarlo todo" }).click();
    await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
    await expect(page.getByText("Administración de Jauría").first()).toBeVisible();
    await page.getByRole("button", { name: "Verlo como soy" }).click();
    await expect(page.getByRole("button", { name: "Verlo como soy" })).toHaveCount(0);
    await expect(page.getByRole("banner").getByText("Administración de Jauría")).toHaveCount(0);
  } finally {
    await servicio.from("miembros").delete().eq("club_id", club!.id).eq("usuario_id", admin.id);
  }
});

test("la administración ajusta los puntos de un socio con motivo, él lo ve en el ranking y se deshace", async ({ page, browser, baseURL }) => {
  const MOTIVO = "Fue a la ruta y el móvil no marcó (recorrido)";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await servicio.from("puntos_extra").delete().eq("motivo", MOTIVO);

  await entrarComoAdmin(page);
  await page.goto("/admin/usuarios?q=socio3%40demo.test");
  await page.getByLabel("Puntos en Motoclub Viento Sur").fill("+40");
  await page.getByLabel("Motivo del ajuste en Motoclub Viento Sur").fill(MOTIVO);
  await page.getByRole("button", { name: "Ajustar puntos" }).first().click();
  await expect(page.getByText(`+40 puntos, con el motivo «${MOTIVO}».`)).toBeVisible();

  // Nuria lo ve en su historial del ranking.
  const suya = await browser.newContext({ baseURL });
  const nuria = await suya.newPage();
  await entrar(nuria, "socio3@demo.test");
  await nuria.goto("/c/demo/ranking");
  await expect(nuria.getByText(MOTIVO)).toBeVisible();
  // Y en su historial entero, con el resumen por tipo.
  await nuria.getByRole("link", { name: "Ver todo tu historial de puntos" }).click();
  await expect(nuria.getByRole("heading", { level: 1, name: "Tu historial de puntos" })).toBeVisible();
  await expect(nuria.getByText(MOTIVO)).toBeVisible();
  await expect(nuria.getByText("Ajustes +40")).toBeVisible();
  // Cada reto cumplido dice de qué mes es («Reto de noviembre: …»), no «Reto cumplido» con una fecha que confunde.
  await expect(nuria.getByText("Reto cumplido:")).toHaveCount(0);
  for (const linea of await nuria.locator("li", { hasText: /^[+-]?\d+\s*Reto de / }).all()) {
    await expect(linea).toContainText(/Reto de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre):/);
  }
  await suya.close();

  // La administración ve también su historial.
  await page.reload();
  await page.getByRole("button", { name: "Ver su historial de puntos" }).first().click();
  await expect(page.getByRole("dialog").getByText("Ajustes +40")).toBeVisible();
  await page.keyboard.press("Escape");

  // La administración lo deshace.
  await page.locator("li", { hasText: MOTIVO }).getByRole("button", { name: "Deshacer" }).click();
  // Al deshacerlo, la línea desaparece (y con ella su botón).
  await expect(page.getByText(MOTIVO)).toHaveCount(0);
  const { count } = await servicio.from("puntos_extra").select("id", { count: "exact", head: true }).eq("motivo", MOTIVO);
  expect(count).toBe(0);
});

test("quien llega de Facebook ve la salida abierta, puede compartirla y pedir ir", async ({ page }) => {
  await page.goto("/c/demo");
  await page.getByRole("link", { name: new RegExp(SALIDA) }).first().click();
  await expect(page).toHaveURL(/\/c\/demo\/salida\//);
  await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();
  await expect(page.getByRole("link", { name: "Facebook" })).toHaveAttribute("href", /facebook\.com\/sharer\/sharer\.php\?u=.*%2Fc%2Fdemo%2Fsalida%2F/);
  // La vista previa que sale en Facebook es una imagen de verdad. Se lee como la lee Facebook: de la página que manda el
  // servidor (en el navegador, al pasar de una página a otra, la etiqueta de la anterior puede quedarse un rato).
  const html = await (await page.request.get(page.url())).text();
  const imagen = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
  expect(imagen).toContain("/opengraph-image");
  expect((await page.request.get(imagen!)).headers()["content-type"]).toContain("image/png");
  // Y se la puede llevar a su calendario sin cuenta.
  const ics = await page.request.get((await page.getByRole("link", { name: "Añadir a mi calendario" }).getAttribute("href"))!);
  expect(await ics.text()).toContain(`SUMMARY:${SALIDA}`);

  await page.getByRole("link", { name: "Quiero ir" }).click();
  await expect(page.getByLabel(/Algo que quieras contarnos/)).toHaveValue(new RegExp(`Me gustaría ir a la salida «${SALIDA}»`));
});

test("quien ya está en otro club va a una salida abierta con «Voy», sin pedir entrar", async ({ page, browser }) => {
  const SALIDA_ID = "30000000-0000-4000-8000-000000000001";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const deCasa = await browser.newContext();
  try {
    await entrarEnNorte(page, "socio@norte.test");
    await page.goto(`/c/demo/salida/${SALIDA_ID}`);
    const cuantos = async () => Number(/^(\d+) apuntado/.exec((await page.getByText(/^\d+ apuntados?/).first().textContent()) ?? "")?.[1]);
    const antes = await cuantos();
    await expect(page.getByRole("link", { name: "Quiero ir" })).toHaveCount(0);
    await page.getByRole("button", { name: "Voy", exact: true }).click();
    await expect(page.getByText(/te tiene en su lista/)).toBeVisible();
    expect(await cuantos()).toBe(antes + 1);
    // En su app, para verla y borrarse.
    await page.goto("/c/ejemplo-norte/salidas");
    await page.getByRole("link", { name: /Vas a una salida de otros/ }).click();
    await expect(page.getByRole("heading", { name: SALIDA })).toBeVisible();
    // Quien la organiza ve quién viene y de dónde.
    const casa = await deCasa.newPage();
    await entrar(casa, "presidente@demo.test");
    await casa.goto(`/c/demo/salidas/${SALIDA_ID}`);
    await expect(casa.getByText(/Iván Cobo \(Moto Club Cabo Mayor\)/)).toBeVisible();
    await page.goto(`/c/demo/salida/${SALIDA_ID}`);
    await page.getByRole("button", { name: "Ya no voy" }).click();
    await expect(page.getByRole("button", { name: "Voy", exact: true })).toBeVisible();
    expect(await cuantos()).toBe(antes);
  } finally {
    await deCasa.close();
    await servicio.from("inscripciones").delete().eq("salida_id", SALIDA_ID).eq("usuario_id", "10000000-0000-4000-8000-000000000022");
  }
});

test("la página pública de una salida dice para qué motos es", async ({ page }) => {
  const SALIDA_ID = "30000000-0000-4000-8000-000000000001";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    // Sin tipos marcados, vale cualquier moto y no se dice nada.
    await page.goto(`/c/demo/salida/${SALIDA_ID}`);
    await expect(page.getByRole("heading", { level: 1, name: SALIDA })).toBeVisible();
    await expect(page.getByText(/^Solo (Trail|Naked)/)).toHaveCount(0);
    await servicio.from("salidas").update({ tipos_moto: ["trail", "naked"] }).eq("id", SALIDA_ID);
    await page.goto(`/c/demo/salida/${SALIDA_ID}`);
    await expect(page.getByText("Solo Trail y Naked")).toBeVisible();
  } finally {
    await servicio.from("salidas").update({ tipos_moto: [] }).eq("id", SALIDA_ID);
  }
});

test("en una salida solo para ciertas motos, el tipo de la tuya se dice sin salir de ella", async ({ page }) => {
  // Antes se mandaba a «Mis motos», donde lo primero es «Añadir otra moto», y había quien la repetía (auditoría del
  // 17/12/2026).
  const SALIDA_ID = "30000000-0000-4000-8000-000000000001";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ELENA = "10000000-0000-4000-8000-000000000006"; // socio@demo.test, con una Yamaha MT-07 naked
  try {
    await servicio.from("motos").update({ tipo: null }).eq("usuario_id", ELENA);
    await servicio.from("salidas").update({ tipos_moto: ["trail"] }).eq("id", SALIDA_ID);
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA_ID}`);
    await expect(page.getByText("Esta salida es solo para motos Trail.")).toBeVisible();
    await expect(page.getByText("¿De qué tipo es tu Yamaha MT-07?")).toBeVisible();
    await page.getByText("Trail", { exact: true }).click();
    await page.getByRole("button", { name: "Guardar el tipo" }).click();
    // Ya vale: el aviso se va y se puede ir, sin haber salido de la salida ni tener otra moto.
    await expect(page.getByText("Esta salida es solo para motos Trail.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Me apunto" })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/salidas/${SALIDA_ID}$`));
    const { count } = await servicio.from("motos").select("id", { count: "exact", head: true }).eq("usuario_id", ELENA);
    expect(count).toBe(1);
  } finally {
    await servicio.from("salidas").update({ tipos_moto: [] }).eq("id", SALIDA_ID);
    await servicio.from("motos").update({ tipo: "naked" }).eq("usuario_id", ELENA);
  }
});

test("el socio se lleva a su calendario una salida de dentro, con sus avisos", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000001");
  const ics = await (await page.request.get((await page.getByRole("link", { name: "Añadir a mi calendario" }).getAttribute("href"))!)).text();
  expect(ics).toContain(`SUMMARY:${SALIDA} · Motoclub Viento Sur`);
  expect(ics).toContain("TRIGGER:-P1D");
});

test("la jefa de ruta abre la inscripción, alguien de fuera se inscribe y la junta marca el pago", async ({ page, browser, baseURL }) => {
  const SALIDA_ID = "30000000-0000-4000-8000-000000000003";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${SALIDA_ID}/editar`);
    await page.getByLabel("Esta salida lleva inscripción").check();
    await page.getByLabel("Precio por persona (€)").fill("25");
    await page.getByLabel("Cómo se paga").fill("Bizum al 600 000 000 con tu nombre");
    await page.getByLabel("Pedir talla de camiseta").check();
    await page.getByRole("button", { name: "Guardar la inscripción" }).click();
    await expect(page.getByText("Inscripción guardada")).toBeVisible();

    // Alguien de fuera, sin cuenta, desde la página pública de la salida.
    const fuera = await (await browser.newContext({ baseURL })).newPage();
    await fuera.goto(`/c/demo/salida/${SALIDA_ID}`);
    await expect(fuera.getByText("Bizum al 600 000 000 con tu nombre")).toBeVisible();
    await fuera.getByLabel("Nombre y apellidos").fill("Rafa de Recorrido");
    await fuera.getByLabel("Teléfono").fill("611 222 333");
    await fuera.getByText("XL", { exact: true }).click();
    await fuera.getByRole("button", { name: "Inscribirme" }).click();
    await expect(fuera.getByText("¡Inscripción hecha!")).toBeVisible();
    await fuera.context().close();

    // La organización lo ve, con su camiseta, y marca el pago.
    await page.goto(`/c/demo/salidas/${SALIDA_ID}`);
    // Con inscripción solo hay una forma de ir: inscribirse.
    await expect(page.getByRole("button", { name: "Me apunto" })).toHaveCount(0);
    await page.getByRole("link", { name: "Ver los inscritos, pagos y camisetas" }).click();
    await expect(page.getByText("Rafa de Recorrido")).toBeVisible();
    await expect(page.getByText("XL: 1")).toBeVisible();
    const marcar = page.getByRole("button", { name: "Marcar pagada" });
    expect(await marcar.locator("span").evaluate((s) => s.scrollWidth <= s.clientWidth + 1 && s.scrollHeight <= s.clientHeight + 1)).toBe(true);
    await marcar.click();
    await expect(page.getByRole("button", { name: "✓ Pagada" })).toBeVisible();
    // Quitar un pago se pregunta antes (auditoría del 23/12/2026).
    const pregunta = page.waitForEvent("dialog", { timeout: 5_000 });
    await page.getByRole("button", { name: "✓ Pagada" }).click();
    expect((await pregunta).message()).toContain("¿Quitar el pago de Rafa de Recorrido?");
    await page.getByRole("button", { name: "Marcar pagada" }).click();
    await expect(page.getByRole("button", { name: "✓ Pagada" })).toBeVisible();
    const excel = await page.request.get(`/c/demo/junta/exportar?que=inscritos&salida=${SALIDA_ID}`);
    expect(await excel.text()).toContain("Rafa de Recorrido");
    await expect(page.getByRole("heading", { level: 1, name: "Inscritos" })).toBeVisible();
  } finally {
    await servicio.from("inscripciones").delete().eq("salida_id", SALIDA_ID);
    await servicio.from("salidas").update({ inscripcion: false, inscripcion_precio: null, inscripcion_pago: null, inscripcion_talla: false }).eq("id", SALIDA_ID);
  }
});

test("la junta añade un comercio amigo, sale en la web del club, y hay documentos y resumen del año", async ({ page }) => {
  const COMERCIO = "Taller Recorrido";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    await entrar(page, "junta@demo.test");
    await page.goto("/c/demo/comercios");
    await page.getByLabel("Nombre", { exact: true }).fill(COMERCIO);
    await page.getByLabel("Descuento para socios").fill("10 % en mano de obra");
    await page.getByRole("button", { name: "Añadir el comercio" }).click();
    await expect(page.getByText("Comercio añadido")).toBeVisible();
    await expect(page.getByText("10 % en mano de obra")).toBeVisible();

    await page.goto("/c/demo");
    await expect(page.getByRole("heading", { name: "Descuentos" })).toBeVisible();
    await expect(page.getByText(COMERCIO)).toBeVisible();

    // Excel de socios para la junta.
    const socios = await page.request.get("/c/demo/junta/exportar?que=socios");
    expect(socios.headers()["content-type"]).toContain("text/csv");
    expect(await socios.text()).toContain("Lucía Martín");

    // Documentos: la junta sube un PDF, se abre desde la app y lo quita.
    await page.goto("/c/demo/documentos");
    await page.getByLabel("Fichero", { exact: true }).setInputFiles({ name: "estatutos.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 %recorrido") });
    await page.getByLabel(/Título/).fill("Estatutos de recorrido");
    // Por el nombre del fichero ya sale marcado «Estatutos» (y no pisa lo que se elija a mano).
    await expect(page.getByRole("radio", { name: "Estatutos" })).toBeChecked();
    await expect(page.getByText("Por el nombre parece «Estatutos»")).toBeVisible();
    await page.getByLabel("Fichero", { exact: true }).setInputFiles({ name: "Poliza seguro 2027.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 %recorrido") });
    await expect(page.getByRole("radio", { name: "Seguro" })).toBeChecked();
    await page.getByRole("radio", { name: "Actas" }).check();
    await page.getByLabel("Fichero", { exact: true }).setInputFiles({ name: "estatutos.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 %recorrido") });
    await expect(page.getByRole("radio", { name: "Actas" })).toBeChecked();
    await page.getByText("Estatutos", { exact: true }).click();
    await page.getByRole("button", { name: "Subir el documento" }).click();
    await expect(page.getByText("Documento subido.")).toBeVisible();
    const enlace = page.getByRole("link", { name: /Estatutos de recorrido/ });
    const pdf = await page.request.get((await enlace.getAttribute("href"))!);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect(await pdf.text()).toContain("%recorrido");
    const fila = page.locator("li", { has: enlace });
    await fila.getByLabel("Sí, quitarlo").check();
    await fila.getByRole("button", { name: "Quitar" }).click();
    await expect(page.getByRole("link", { name: /Estatutos de recorrido/ })).toHaveCount(0);

    await page.goto("/c/demo/resumen");
    await expect(page.getByRole("heading", { level: 1, name: /El año \d{4}/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Imprimir o guardar en PDF" })).toBeVisible();
    // El año en una imagen, sin nombres; sin entrar no la da, y de un año sin salidas no hay.
    // El de la última salida ya hecha de los datos de ejemplo (hace 9 días): a primeros de enero es el año pasado.
    const anio = new Date(Date.now() - 9 * 86_400_000).getFullYear();
    await page.goto(`/c/demo/resumen/${anio}`);
    await expect(page.getByRole("region", { name: "Compartir como imagen" })).toContainText(`Compartid vuestro ${anio}`);
    const imagen = await page.request.get(`/c/demo/tarjeta-del-anio/${anio}`);
    expect(imagen.headers()["content-type"]).toBe("image/png");
    expect((await imagen.body()).length).toBeGreaterThan(20_000);
    expect((await page.request.get("/c/demo/tarjeta-del-anio/2021")).status()).toBe(404);
    const fuera = await playwrightRequest.newContext({ baseURL: new URL(page.url()).origin });
    expect((await fuera.get(`/c/demo/tarjeta-del-anio/${anio}`)).status()).toBe(404);
    await fuera.dispose();
  } finally {
    await servicio.from("comercios").delete().eq("nombre", COMERCIO);
    await servicio.from("documentos").delete().eq("titulo", "Estatutos de recorrido");
  }
});

// La última: mientras dura, el resto de la app está cerrada.
test.describe("modo parada", () => {
  // Red de seguridad: pase lo que pase (también si se acaba el tiempo), la app no se queda parada para las pruebas
  // que vienen detrás.
  test.afterEach(async () => {
    const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await servicio.from("estado_sitio").update({ mantenimiento: false }).eq("id", true);
  });

test("la administración para la app, un socio lo ve y luego se vuelve a abrir", async ({ page, browser, baseURL }) => {
  // El servidor tarda hasta 15 s en enterarse al encender y otros tantos al apagar.
  test.setTimeout(120_000);
  await entrarComoAdmin(page);
  // El modo actualización se abre desde su botón en la portada (una hoja con el mensaje y los minutos).
  await page.getByRole("button", { name: "Parar la app un rato" }).click();
  await page.getByLabel("Mensaje (opcional)").fill("Prueba de recorrido: volvemos enseguida.");
  await page.getByRole("button", { name: "Encender el modo actualización" }).click();
  // Encendido, la portada lo dice arriba y en grande, con el botón para apagarlo.
  await expect(page.getByRole("heading", { name: "La app está parada" })).toBeVisible();

  const otro = await browser.newContext({ baseURL });
  const socio = await otro.newPage();
  try {
    // El servidor lo mira cada 15 segundos como mucho.
    await expect(async () => {
      await socio.goto("/c/demo");
      await expect(socio.getByRole("heading", { level: 1, name: /Al\s*ralentí/i })).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(socio.getByText("Prueba de recorrido: volvemos enseguida.")).toBeVisible();
  } finally {
    await page.getByRole("button", { name: "Apagar: abrir la app a todos" }).click();
    await expect(page.getByRole("button", { name: "Parar la app un rato" })).toBeVisible();
  }
  await expect(async () => {
    await socio.goto("/c/demo");
    await expect(socio.getByRole("heading", { level: 1, name: /Al\s*ralentí/i })).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await otro.close();
});
});

test("el laboratorio crea un usuario de prueba solo con moto, le da puntos y entra como él", async ({ page }) => {
  // Nombre distinto cada vez, para poder repetir la prueba sin borrar la base de datos.
  const n = String(Date.now() % 100000);
  await entrarComoAdmin(page);
  await page.goto("/admin/laboratorio");
  await page.getByLabel("Nombre (vacío = al azar)").fill(`Probador Recorrido ${n}`);
  await page.getByLabel("Mote (vacío = al azar o ninguno)").fill(`Probeta ${n}`);
  await page.getByRole("radio", { name: "Motoclub Viento Sur" }).first().check();
  await page.getByRole("radio", { name: "Solo la moto" }).check();
  await page.getByLabel("Puntos del ranking para empezar").fill("2000");
  await page.getByRole("button", { name: "Crear usuario de prueba" }).click();
  await expect(page.getByText(/Creado: probador\.recorrido\./)).toBeVisible({ timeout: 20_000 });

  await page.reload();
  const ficha = page.locator("li").filter({ hasText: `Probeta ${n} (Probador Recorrido ${n})` });
  await expect(ficha.getByText("sin foto · con foto de moto", { exact: false })).toBeVisible();
  await expect(ficha.getByText("+2000 puntos puestos a mano")).toBeVisible();

  await ficha.getByRole("button", { name: `Entrar como Probeta ${n}` }).click();
  await expect(page.getByText(`🧪 Usuario de prueba: Probeta ${n}`)).toBeVisible({ timeout: 20_000 });
  await page.goto("/c/demo/ranking");
  await expect(page.getByText("Puntos de partida").first()).toBeVisible();
});

test("un mensaje borrado desaparece también en la pantalla de quien tiene el chat abierto", async ({ page, browser }) => {
  const mensaje = `Me he equivocado de chat ${Date.now()}`;
  // Otra persona tiene el chat abierto en su móvil.
  const otro = await browser.newContext({ viewport: { width: 412, height: 915 }, baseURL: test.info().project.use.baseURL });
  const suPagina = await otro.newPage();
  await entrar(suPagina, "junta@demo.test");
  await suPagina.goto("/c/demo/chat");

  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/chat");
  await page.getByLabel("Escribe un mensaje").fill(mensaje);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(suPagina.getByText(mensaje)).toBeVisible({ timeout: 15_000 });

  // Quien lo escribió lo borra: en la pantalla abierta del otro se va solo, sin recargar.
  await opcionDelMensaje(page.getByRole("listitem").filter({ hasText: mensaje }), "Borrar mensaje");
  await expect(page.getByText(mensaje)).toHaveCount(0);
  await expect(suPagina.getByText(mensaje)).toHaveCount(0, { timeout: 15_000 });
  await otro.close();
});

test("con la entrada abierta, quien abre el enlace se crea la cuenta y entra; al cerrarla, el enlace deja de servir", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/junta/entrada");
  // Si una pasada anterior la dejó abierta, se cierra primero.
  const cerrar = page.getByRole("button", { name: "Cerrar la entrada" });
  if (await cerrar.isVisible()) {
    await cerrar.click();
    await expect(page.getByRole("button", { name: "Abrir la entrada con un enlace" })).toBeVisible();
  }
  // La primera vez, sin haberlo sacado nunca, no se habla de puertas cerradas.
  const sacar = page.getByRole("button", { name: "Sacar el enlace" });
  if (await sacar.isVisible()) await expect(page.getByText(/Cerrada|quien quiera/)).toHaveCount(0);
  await sacar.or(page.getByRole("button", { name: "Abrir la entrada con un enlace" })).click();
  const enlace = (await page.getByTestId("enlace-entrada").innerText()).trim();
  expect(enlace).toMatch(/\/c\/demo\/entra\/[0-9a-f]{64}$/);
  const ruta = new URL(enlace).pathname;
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // Alguien nuevo abre el enlace, se crea la cuenta y entra como aspirante (es un club).
  await page.goto(ruta);
  await expect(page.getByRole("heading", { level: 1, name: "Motoclub Viento Sur" })).toBeVisible();
  await expect(page.getByText("Aspirante")).toBeVisible();
  // Antes de pedirle nada, qué es Jauría y qué hay dentro; entrar con la de siempre, en una línea; y la moto no se pide.
  const espera = page.getByRole("region", { name: "Qué te espera dentro" });
  await expect(espera).toContainText("Jauría es la app con la que el club organiza sus salidas en moto");
  await expect(espera).toContainText(/Ya son \d+ dentro/);
  await expect(espera).toContainText("Próxima salida");
  await expect(page.getByRole("link", { name: "Ya tengo cuenta: entrar" })).toBeVisible();
  await expect(page.getByLabel(/Tu moto/)).toHaveCount(0);
  const correoNuevo = `enlace-${Date.now()}${DOMINIO_INVITADO}`;
  await page.getByLabel("Nombre y apellidos").fill("Entrada por Enlace");
  await page.getByLabel("Email").fill(correoNuevo);
  await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
  await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);

  // Por el enlace abierto el correo no está comprobado: Perfil lo dice y llega «Confirma tu correo»; al confirmarlo, se va el aviso.
  await page.goto("/c/demo/perfil");
  await expect(page.getByRole("heading", { name: "Confirma tu correo" })).toBeVisible();
  const BUZON = "http://127.0.0.1:56324/api/v1";
  let enlaceDeConfirmar = "";
  await expect(async () => {
    const lista = (await (await fetch(`${BUZON}/messages?limit=50`)).json()) as { messages: { ID: string; Subject: string; To: { Address: string }[] }[] };
    const m = lista.messages.find((x) => /Confirma tu correo/.test(x.Subject) && x.To.some((t) => t.Address.toLowerCase() === correoNuevo));
    expect(m).toBeTruthy();
    const html = ((await (await fetch(`${BUZON}/message/${m!.ID}`)).json()) as { HTML: string }).HTML;
    enlaceDeConfirmar = html.match(/href="([^"]*\/correo\/confirmar\/[0-9a-f]{48})"/)![1]!;
  }).toPass({ timeout: 20_000 });
  await page.goto(new URL(enlaceDeConfirmar).pathname);
  await page.getByRole("button", { name: "Confirmar mi correo" }).click();
  await expect(page.getByText(/Tu correo está confirmado/)).toBeVisible();
  await page.goto("/c/demo/perfil");
  await expect(page.getByRole("heading", { name: "Confirma tu correo" })).toHaveCount(0);
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);

  // La junta cierra la entrada: el enlace ya no sirve.
  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/junta/entrada");
  await page.getByRole("button", { name: "Cerrar la entrada" }).click();
  await expect(page.getByRole("button", { name: "Abrir la entrada con un enlace" })).toBeVisible();
  await salirDeLaCuenta(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goto(ruta);
  await expect(page.getByText("Este enlace ya no sirve")).toBeVisible();
});

test("«Mete a tu gente» deja el mensaje del grupo escrito, con la próxima salida, y dice qué hacer después", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  await servicio.from("enlaces_entrada").delete().eq("club_id", club!.id);
  try {
    await entrar(page, "junta@demo.test");
    await page.goto("/c/demo/junta/invitar");
    await expect(page.getByRole("heading", { level: 1, name: "¿A quién quieres meter?" })).toBeVisible();
    await page.getByRole("link", { name: /^A todo el grupo de WhatsApp/ }).click();
    // Hasta que no lo pide, no hay ningún enlace que meta gente.
    await expect(page.getByTestId("enlace-entrada")).toHaveCount(0);
    await page.getByRole("button", { name: "Preparar el mensaje" }).click();
    const mensaje = page.getByLabel("El mensaje");
    await expect(mensaje).toHaveValue(/La próxima: .+ a las \d+:\d\d, en /);
    await expect(mensaje).toHaveValue(/Motoclub Viento Sur/);
    const enlace = (await page.getByTestId("enlace-entrada").innerText()).trim();
    expect(enlace).toMatch(/\/c\/demo\/entra\/[0-9a-f]{64}\?salida=[0-9a-f-]{36}$/);
    // Lo retocado es lo que se manda, con su enlace detrás.
    await mensaje.fill("Gente, a partir de hoy por aquí:");
    await expect(page.getByRole("link", { name: "Enviar por WhatsApp" })).toHaveAttribute("href", `https://wa.me/?text=${encodeURIComponent(`Gente, a partir de hoy por aquí:\n${enlace}`)}`);
    await expect(page.getByRole("heading", { name: "Cuando lo hayas mandado" })).toHaveCount(0);
    await page.getByRole("button", { name: "Copiar" }).click();
    await expect(page.getByRole("heading", { name: "Cuando lo hayas mandado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Gente, a partir de hoy por aquí:\n${enlace}`);

    // Atrás vuelve a la pregunta, y el código para quien está delante ya sale sin más pasos.
    await page.goBack();
    await page.getByRole("link", { name: /^A quien tengo delante/ }).click();
    await expect(page.getByRole("img", { name: "Código QR del enlace de entrada" })).toBeVisible();

    // Si el club la cierra, se dice antes de volver a abrirla.
    await servicio.from("enlaces_entrada").update({ activo: false }).eq("club_id", club!.id);
    await page.goto("/c/demo/junta/invitar?como=grupo");
    await expect(page.getByText(/la entrada del club está cerrada/)).toBeVisible();
    await expect(page.getByTestId("enlace-entrada")).toHaveCount(0);

    // Un socio raso no llega aquí.
    await page.context().clearCookies();
    await entrar(page, "socio@demo.test");
    await page.goto("/c/demo/junta/invitar?como=delante");
    await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
  } finally {
    await servicio.from("enlaces_entrada").delete().eq("club_id", club!.id);
  }
});

test("«Mete a tu gente» en un grupo de amigos: sin aspirantes ni simpatizantes, y con el enlace caducado lo dicen igual el panel y la pantalla", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id, tipo").eq("slug", "ejemplo-norte").single();
  await servicio.from("enlaces_entrada").delete().eq("club_id", club!.id);
  await servicio.from("clubes").update({ tipo: "grupo" }).eq("id", club!.id);
  try {
    await sinTutorial(page);
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("presidente@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);

    await page.goto("/c/ejemplo-norte/junta/invitar?como=persona");
    await expect(page.getByRole("radio")).toHaveCount(3);
    await expect(page.getByRole("radio", { name: /Miembro/ })).toBeChecked();
    await expect(page.locator("main")).not.toContainText(/aspirante|simpatizante|socio|\bclub\b/i);

    await page.goto("/c/ejemplo-norte/junta/invitar?como=grupo");
    await page.getByRole("button", { name: "Preparar el mensaje" }).click();
    await expect(page.getByLabel("El mensaje")).toHaveValue(/ya estás en /);
    await expect(page.locator("main")).not.toContainText(/aspirante/i);

    // Pasados los 90 días, ni el panel ni esta pantalla lo dan por abierto.
    await servicio.from("enlaces_entrada").update({ cambiado_en: new Date(Date.now() - 91 * 86_400_000).toISOString() }).eq("club_id", club!.id);
    await page.goto("/c/ejemplo-norte/junta");
    await expect(page.getByRole("link", { name: /^A todo el grupo de WhatsApp/ })).toBeVisible();
    await expect(page.getByText("Entrada abierta con enlace")).toHaveCount(0);
    await page.goto("/c/ejemplo-norte/junta/invitar?como=grupo");
    await expect(page.getByText(/El enlace que teníais ha caducado/)).toBeVisible();
    await page.getByRole("button", { name: "Volver a abrirla" }).click();
    await expect(page.getByTestId("enlace-entrada")).toBeVisible();
  } finally {
    await servicio.from("enlaces_entrada").delete().eq("club_id", club!.id);
    await servicio.from("clubes").update({ tipo: club!.tipo as string }).eq("id", club!.id);
  }
});

test("la administración se entera de que un club no tiene a nadie al mando y llega a mandarle otra invitación", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const nombre = `Sin Mando ${Date.now()}`;
  const { data: club } = await servicio.from("clubes").insert({ slug: `sin-mando-${Date.now()}`, nombre }).select("id").single();
  try {
    await entrarComoAdmin(page);
    const aviso = page.getByRole("link", { name: new RegExp(`${nombre} no tiene a nadie al mando`) });
    await expect(aviso).toContainText("Ni presidente ni invitación");
    await aviso.click();
    await page.getByRole("button", { name: "Crear invitación de presidente" }).click();
    await expect(page.getByText(/Invitaciones de presidente sin usar|Invitación de presidente/).first()).toBeVisible();
    // Con una invitación que vale, deja de avisar.
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Lo que pide tu atención" })).toBeVisible();
    await expect(aviso).toHaveCount(0);
  } finally {
    await servicio.from("clubes").delete().eq("id", club!.id);
  }
});

test.describe("radio de la ruta", () => {
  // Permiso de micrófono dado (el micrófono de mentira, que pita, está en playwright.config.ts): se graba sin nadie delante.
  test.use({ permissions: ["microphone"] });

  test("durante la salida, quien va mantiene pulsado para hablar y su mensaje de voz sale en la radio", async ({ page }) => {
    const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // Una salida que empieza en media hora (ya se puede hablar: desde 2 h antes) con Elena apuntada.
    const { data: salida } = await servicio
      .from("salidas")
      .insert({ club_id: "c0000000-0000-4000-8000-000000000001", titulo: `${TITULO_DE_PRUEBA} radio`, fecha: new Date(Date.now() + 30 * 60_000).toISOString(), punto_encuentro: "Gasolinera" })
      .select("id")
      .single();
    expect(salida).toBeTruthy();
    await servicio.from("asistencias").insert({ club_id: "c0000000-0000-4000-8000-000000000001", salida_id: salida!.id, usuario_id: "10000000-0000-4000-8000-000000000006" });
    try {
      await entrar(page, "socio@demo.test");
      await page.goto(`/c/demo/salidas/${salida!.id}`);
      await expect(page.getByRole("heading", { name: "Hablar en ruta" })).toBeVisible();
      await page.getByRole("button", { name: /Escuchar los mensajes/ }).click();
      await expect(page.getByRole("button", { name: /Escuchando/ })).toBeVisible();

      const hablar = page.getByRole("button", { name: "Mantén pulsado para hablar" });
      await hablar.hover();
      await page.mouse.down();
      await expect(page.getByRole("button", { name: /Grabando/ })).toBeVisible();
      await page.waitForTimeout(1500);
      await page.mouse.up();
      await expect(page.getByRole("list", { name: "Últimos mensajes de voz" }).getByText("Tú")).toBeVisible();
    } finally {
      await servicio.from("salidas").delete().eq("id", salida!.id);
    }
  });
});

test("la junta pone la llamada de WhatsApp del club y en la salida sale el botón para entrar", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ENLACE = "https://call.whatsapp.com/voice/PruebaDeJauria123";
  const { data: salida } = await servicio
    .from("salidas")
    .insert({ club_id: "c0000000-0000-4000-8000-000000000001", titulo: `${TITULO_DE_PRUEBA} llamada`, fecha: new Date(Date.now() + 30 * 60_000).toISOString(), punto_encuentro: "Gasolinera" })
    .select("id")
    .single();
  await servicio.from("asistencias").insert({ club_id: "c0000000-0000-4000-8000-000000000001", salida_id: salida!.id, usuario_id: "10000000-0000-4000-8000-000000000006" });
  try {
    await entrar(page, "junta@demo.test");
    await page.goto("/c/demo/junta");
    await expect(page.locator(`a[href="/c/demo/junta/radio"]`)).toBeVisible();
    await page.goto("/c/demo/junta/radio");
    await page.getByLabel("Enlace de la llamada").fill("https://ejemplo.com/no-vale");
    await page.getByRole("button", { name: "Guardar el enlace" }).click();
    await expect(page.getByText(/no es de una llamada de WhatsApp/)).toBeVisible();
    await page.getByLabel("Enlace de la llamada").fill(ENLACE);
    await page.getByRole("button", { name: "Guardar el enlace" }).click();
    await expect(page.getByText(/Guardado: en cada salida/)).toBeVisible();
    await page.context().clearCookies();

    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${salida!.id}`);
    await expect(page.getByRole("link", { name: "Entrar en la llamada del club" })).toHaveAttribute("href", ENLACE);
    await page.context().clearCookies();

    // Con BT Talk: sin enlace, se guarda el nombre del grupo y en la salida sale con él.
    await entrar(page, "junta@demo.test");
    await page.goto("/c/demo/junta/radio");
    await expect(page.getByText("Tenéis puesto: WhatsApp")).toBeVisible();
    await page.getByRole("tab", { name: "Con BT Talk" }).click();
    await page.getByLabel("Nombre del grupo en BT Talk").fill("Viento Sur en ruta");
    await page.getByLabel("Cómo entrar (opcional)").fill("Pide a Lucía que te añada");
    await page.getByRole("button", { name: "Guardar BT Talk" }).click();
    await expect(page.getByText(/Guardado: en cada salida saldrá el botón para abrir BT Talk/)).toBeVisible();
    await page.context().clearCookies();

    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${salida!.id}`);
    await expect(page.getByText("Viento Sur en ruta")).toBeVisible();
    await expect(page.getByText("Pide a Lucía que te añada")).toBeVisible();
    await expect(page.getByRole("link", { name: "Entrar en la llamada del club" })).toHaveCount(0);
    // «Ya tengo BT Talk» desde la salida; la junta lo ve en «Hablar en ruta».
    await page.getByRole("button", { name: "Ya tengo BT Talk" }).click();
    await expect(page.getByText(/✓ Tienes BT Talk/)).toBeVisible();
    await page.context().clearCookies();
    await entrar(page, "junta@demo.test");
    await page.goto("/c/demo/junta/radio");
    await expect(page.locator("#bttalk").getByText("Elena Vargas")).toBeVisible();
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
    await servicio.from("radio_del_club").delete().eq("club_id", "c0000000-0000-4000-8000-000000000001");
    await servicio.from("perfiles_reservados").update({ bttalk: false }).eq("usuario_id", "10000000-0000-4000-8000-000000000006");
  }
});

test("en un grupo de amigos no salen cuotas, documentos ni comercios, y se habla de miembros", async ({ page }) => {
  // El segundo club de ejemplo pasa a ser un grupo mientras dura la prueba (con la clave de servicio local).
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await servicio.from("clubes").update({ tipo: "grupo" }).eq("slug", "ejemplo-norte");
  try {
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("socio@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    await expect(page.getByRole("link", { name: "Descuentos" })).toHaveCount(0);

    await page.goto("/c/ejemplo-norte/perfil");
    await expect(page.getByRole("heading", { level: 1, name: "Mi perfil" })).toBeVisible();
    await expect(page.getByText("Mis cuotas")).toHaveCount(0);
    await expect(page.getByText("Documentos del club")).toHaveCount(0);
    await expect(page.getByText("Descuentos")).toHaveCount(0);
    await expect(page.getByText("Que lo vean también los demás miembros")).toBeVisible();
    // Cómo quieres que te nombremos: sin ejemplos de club («socia»).
    await expect(page.getByText("Femenino", { exact: true })).toBeVisible();
    await expect(page.getByText("«socia»")).toHaveCount(0);

    // Ni el logro de organizar se llama como un cargo (auditoría del 17/12/2026).
    await page.goto("/c/ejemplo-norte/logros");
    await expect(page.locator('[data-logro="jefe-de-ruta"]')).toContainText("Abre camino");

    // La ayuda tampoco habla de socias ni presidentas.
    await page.goto("/c/ejemplo-norte/ayuda");
    await page.getByRole("heading", { name: "Tu perfil, tu moto y tu cuenta" }).click();
    await expect(page.getByText("¿Puedo salir en femenino?")).toBeVisible();
    await expect(page.getByText(/«Socia» o «Presidenta»/)).toHaveCount(0);
    // Ni la pregunta de la Liga se queda en «entre 10 en un grupo y entre 5 en un grupo».
    await expect(page.getByText(/entre 10 personas en los clubes y entre 5 en los grupos/).first()).toBeAttached();
    await expect(page.getByText(/en un grupo y entre 5 en un grupo/)).toHaveCount(0);
    // Ni preguntas de cosas de club (sede, nevera, normas, buzón, simpatizantes), y sus temas hablan de grupo
    // (auditoría del 10/12/2026: salían «El club, la junta y otros clubes» y un montón en «Otras preguntas»).
    await expect(page.getByText("¿Cómo sé si la sede está abierta? ¿Cómo la abro?")).toHaveCount(0);
    await expect(page.getByText(/^Era simpatizante/)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "El grupo y otros clubes" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "El club, la junta y otros clubes" })).toHaveCount(0);
    const temaPerfil = page.locator("details", { has: page.getByRole("heading", { name: "Tu perfil, tu moto y tu cuenta" }) });
    await expect(temaPerfil.getByText("¿Puedo salir en femenino?")).toBeVisible();
    // Y sin «otro grupo o grupo» al decir «club o grupo» con palabras de grupo.
    await expect(page.getByText(/grupo o grupo/)).toHaveCount(0);
    await expect(page.getByText("Me invitan a otro grupo o club y ya tengo cuenta, ¿me hago otra?")).toBeVisible();

    // La clasificación de toda Jauría habla de su grupo, no de su club.
    await page.goto("/c/ejemplo-norte/logros");
    await page.getByRole("tab", { name: "En Jauría" }).click();
    await expect(page.getByText(/y tu grupo( \(si es privado|, salvo que sea privado)/)).toBeVisible();
    await expect(page.getByText(/y tu club( \(si es privado|, salvo que sea privado|\.)/)).toHaveCount(0);

    // Las pantallas de club, a mano, llevan al inicio.
    for (const ruta of ["cuotas", "documentos", "comercios", "sede", "nevera", "normas", "buzon"]) {
      await page.goto(`/c/ejemplo-norte/${ruta}`);
      await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    }

    await page.goto("/c/ejemplo-norte/socios");
    await expect(page.getByRole("heading", { level: 1, name: "Miembros" })).toBeVisible();
    // Llevarse sus datos no habla de cuotas en un grupo (auditoría del 17/12/2026).
    await page.goto("/c/ejemplo-norte/perfil/cuenta");
    await expect(page.getByText(/tus motos, tus mensajes, en hojas/)).toBeVisible();
    await expect(page.getByText(/tus cuotas/)).toHaveCount(0);

    // Quien lo lleva ve «Plan del grupo» aunque sean pocos: desde mayo la web y el directo van con plan.
    await salirDeLaCuenta(page);
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("presidente@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    await page.goto("/c/ejemplo-norte/junta");
    // «Lo que usa el club» es todo de clubes: en un grupo no sale (antes llevaba a una pantalla vacía).
    await expect(page.getByRole("link", { name: /Lo que usa/ })).toHaveCount(0);
    await page.getByRole("link", { name: /Plan del grupo/ }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/junta\/plan$/);
    await page.goto("/c/ejemplo-norte/junta/funciones");
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/junta$/);
  } finally {
    await servicio.from("clubes").update({ tipo: "club" }).eq("slug", "ejemplo-norte");
  }
});

test("las métricas de uso apuntan las pantallas que abre un socio", async ({ page }) => {
  test.setTimeout(60_000);
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const elena = "10000000-0000-4000-8000-000000000006";
  const desde = new Date().toISOString();
  // En el ordenador de desarrollo no se mide salvo que se pida.
  await page.addInitScript(() => window.localStorage.setItem("jauria:medir-en-local", "1"));

  await entrar(page, "socio@demo.test");
  await page.getByRole("link", { name: "Salidas", exact: true }).first().click();
  await expect(page).toHaveURL(/\/c\/demo\/salidas$/);
  // Un error de la app se apunta; el que mete el propio navegador del móvil (`__firefox__`) o el «Script error.» a secas no.
  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent("error", { message: "ReferenceError: Can't find variable: __firefox__" }));
    window.dispatchEvent(new ErrorEvent("error", { message: "Script error." }));
    // Un `redirect()` de una acción del servidor llamada desde un componente llega como promesa sin recoger: no es un fallo.
    window.dispatchEvent(new PromiseRejectionEvent("unhandledrejection", { promise: Promise.resolve(), reason: new Error("NEXT_REDIRECT") }));
    window.dispatchEvent(new ErrorEvent("error", { message: "Error de prueba del recorrido" }));
  });
  await page.waitForTimeout(12_000);

  await expect
    .poll(
      async () => {
        const { data } = await servicio.from("metricas").select("nombre, club_id").eq("usuario_id", elena).eq("tipo", "vista").gte("creado_en", desde);
        return (data ?? []).map((m) => m.nombre);
      },
      { timeout: 15_000 },
    )
    .toEqual(expect.arrayContaining(["/c/:club/inicio", "/c/:club/salidas"]));
  const { data: errores } = await servicio.from("metricas").select("detalle").eq("usuario_id", elena).eq("tipo", "error").gte("creado_en", desde);
  const textos = (errores ?? []).map((m) => String(m.detalle));
  expect(textos.some((t) => t.includes("Error de prueba del recorrido"))).toBe(true);
  expect(textos.some((t) => t.includes("__firefox__"))).toBe(false);
  expect(textos.some((t) => /^Script error/.test(t))).toBe(false);
  expect(textos.some((t) => t.includes("NEXT_REDIRECT"))).toBe(false);

  await servicio.from("metricas").delete().eq("usuario_id", elena).gte("creado_en", desde);
});

test("en el chat, tocar la cara de quien escribe lleva a su ficha", async ({ page }) => {
  const mensaje = `¿Quién se viene el domingo? ${Date.now()}`;
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/chat");
  await page.getByLabel("Escribe un mensaje").fill(mensaje);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText(mensaje)).toBeVisible();
  await salirDeLaCuenta(page);
  // Que la sesión se haya cerrado antes de volver a entrar (si no, «Entrar» la ve abierta y manda al inicio).
  await expect(page).toHaveURL(/\/$/);

  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/chat");
  const suMensaje = page.getByRole("listitem").filter({ hasText: mensaje });
  await suMensaje.getByRole("link", { name: /^Ver la ficha de / }).click();
  await expect(page).toHaveURL(/\/c\/demo\/socios\/10000000-0000-4000-8000-000000000006$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Se deja como estaba.
  await page.goto("/c/demo/chat");
  await opcionDelMensaje(page.getByRole("listitem").filter({ hasText: mensaje }), "Borrar mensaje");
  await expect(page.getByText(mensaje)).toHaveCount(0);
});

test("quien administra el club ve los pasos para ponerlo en marcha y el socio raso no", async ({ page }) => {
  await entrar(page, "presidente@demo.test");
  const pasos = page.getByRole("region", { name: "Pon en marcha tu club" });
  await expect(pasos).toBeVisible();
  // Viento Sur ya tiene socios, salidas y noticias: esos pasos salen hechos.
  await expect(pasos.getByRole("link", { name: /Crea la primera salida \(hecho\)/ })).toBeVisible();
  await expect(pasos.getByRole("link", { name: /Mete a tu gente \(hecho\)/ })).toBeVisible();
  await pasos.getByRole("link", { name: /Prepara cómo hablar en ruta/ }).click();
  await expect(page).toHaveURL(/\/c\/demo\/junta\/radio$/);
  await page.context().clearCookies();

  await entrar(page, "socio@demo.test");
  await expect(page.getByRole("region", { name: "Pon en marcha tu club" })).toHaveCount(0);
});

test("la administración ve todos los diseños de correo y se manda uno de prueba", async ({ page }) => {
  await entrarComoAdmin(page);
  await page.goto("/admin/correos");
  await expect(page.getByRole("heading", { level: 1, name: "Correos" })).toBeVisible();
  await expect(page.locator("iframe[title^='Correo: ']")).toHaveCount(29);
  // La de quien ya está dentro y pide ser socio dice qué hacer, no «invítale» (v0.89.23).
  await expect(page.frameLocator("iframe[title='Correo: Quiere dar el paso']").getByText(/cámbiale el rol en su ficha/)).toBeVisible();
  // Sin saber si es él o ella, los correos de una salida no dicen «apuntado» (auditoría del 11/12/2026).
  await expect(page.frameLocator("iframe[title='Correo: Recordatorio del día antes']").getByText(/Te escribimos porque vas a esta salida/)).toBeVisible();
  await expect(page.frameLocator("iframe[title='Correo: Salida cancelada']").getByText(/Te escribimos porque ibas a ir a esta salida/)).toBeVisible();
  const bienvenida = page.getByRole("article", { name: "Bienvenida" });
  await bienvenida.getByRole("button", { name: "Mandármelo de prueba" }).click();
  await expect(bienvenida.getByText(/Mandado a admin@jauria\.test/)).toBeVisible();
  // Todos de golpe a un email.
  await page.getByLabel("A este email").fill("galeria@recorrido.test");
  await page.getByRole("button", { name: "Mandar los 29 correos" }).click();
  await expect(page.getByText(/Mandados los 29 a galeria@recorrido\.test/)).toBeVisible({ timeout: 30_000 });
});

test("la racha de quien acaba de llegar no le cuenta como fallos los meses de antes de entrar", async ({ page }) => {
  // aspirante2@demo.test entró hace un mes (datos de ejemplo): los meses de antes salen vacíos, «aún no estabas».
  await entrar(page, "aspirante2@demo.test");
  await page.goto("/c/demo/ranking");
  const racha = page.getByRole("list", { name: "Tus últimos 8 meses" });
  await expect(racha.getByRole("listitem").first()).toContainText("aún no estabas");
  await expect(racha.getByRole("listitem").nth(5)).toContainText("aún no estabas");
  await expect(racha.getByRole("listitem").last()).toContainText("aún no");
  // Quien lleva años en el club no ve ninguno.
  await salirDeLaCuenta(page);
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/ranking");
  await expect(page.getByRole("list", { name: "Tus últimos 8 meses" })).not.toContainText("aún no estabas");
});

test("la administración ve la salud de los clubes", async ({ page }) => {
  await entrarComoAdmin(page);
  await page.goto("/admin/salud");
  await expect(page.getByRole("heading", { level: 1, name: "Salud de los clubes" })).toBeVisible();
  await expect(page.getByText("Camino a mayo de 2027")).toBeVisible();
  await expect(page.getByRole("link", { name: /Motoclub Viento Sur/ })).toBeVisible();
});

test("la administración ve todos los clubes en una tabla, los busca y los filtra sin recargar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await entrarComoAdmin(page);
  await page.goto("/admin/clubes");
  await expect(page.getByRole("heading", { level: 1, name: "Todos los clubes" })).toBeVisible();
  const tabla = page.getByRole("table");
  await expect(tabla.getByRole("link", { name: /Motoclub Viento Sur/ })).toBeVisible();
  await expect(tabla.getByRole("link", { name: /Moto Club Cabo Mayor/ })).toBeVisible();
  await page.getByPlaceholder(/Buscar por nombre/).fill("cabo");
  await expect(tabla.getByRole("link", { name: /Motoclub Viento Sur/ })).toHaveCount(0);
  await expect(tabla.getByRole("link", { name: /Moto Club Cabo Mayor/ })).toBeVisible();
  await page.getByPlaceholder(/Buscar por nombre/).fill("");
  await page.getByRole("button", { name: "Solo grupos" }).click();
  await expect(tabla.getByRole("link", { name: /Motoclub Viento Sur/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Clubes y grupos" }).click();
  await tabla.getByRole("link", { name: /Motoclub Viento Sur/ }).click();
  await expect(page).toHaveURL(/\/admin\/clubes\/[0-9a-f-]{36}$/);
});

test("el simpatizante pide ser socio con un toque y la junta lo ve con su ficha", async ({ page, browser, baseURL }) => {
  await entrar(page, "simpatizante@demo.test");
  // En Perfil, su papel se lee entero (antes salía «Simpatizant», cortado a pelo). Desde la nueva cara (5/12/2026) la
  // cabecera ya no lo lleva: solo el escudo, el nombre del club y la campana.
  await page.goto("/c/demo/perfil");
  const papel = page.locator('main [data-slot="badge"]').first();
  await expect(papel).toHaveText("Simpatizante");
  expect(await papel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  // Donde choca con «solo para los socios» (el chat, por ejemplo), se le dice cómo pedirlo y le lleva allí.
  await page.goto("/c/demo/chat");
  await expect(page.getByText("El chat del club es solo para los socios.")).toBeVisible();
  await page.getByRole("link", { name: "Quiero ser socio" }).click();
  await page.waitForURL(/\/c\/demo\/inicio#ser-socio$/);
  await expect(page.getByRole("heading", { name: "¿Quieres ser socio?" })).toBeVisible();
  await page.getByRole("button", { name: "Quiero ser socio" }).click();
  // La pantalla cambia sola: ya no sale el botón, sino que está pedido (y sigue así al volver).
  await expect(page.getByText("Ya se lo has pedido a la junta")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ya se lo has pedido a la junta")).toBeVisible();

  const contexto = await browser.newContext({ baseURL });
  const junta = await contexto.newPage();
  junta.on("dialog", (d) => void d.accept().catch(() => {}));
  await entrar(junta, "presidente@demo.test");
  await junta.goto("/c/demo/junta#solicitudes");
  // No viene «de la web»: el apartado se llama «Quieren entrar» y la frase sale una sola vez (no también en el mensaje).
  await expect(junta.getByRole("heading", { name: "Quieren entrar" })).toBeVisible();
  const tarjeta = junta.locator("li", { hasText: "Ya es simpatizante y quiere ser socio" });
  await expect(tarjeta.getByText("Ya es simpatizante y quiere ser socio")).toHaveCount(1);
  await expect(tarjeta.getByRole("link", { name: "Ver su ficha" })).toBeVisible();
  // La deja como estaba (descartada) para no tocar el resto de pruebas.
  await tarjeta.getByRole("button", { name: "Descartar" }).click();
  await expect(junta.getByText("Ya es simpatizante y quiere ser socio")).toHaveCount(0);
  await contexto.close();
});

test("la ayuda sale por temas plegados, y «Volver» lleva a la pantalla de la que se viene", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/ayuda");
  const pregunta = page.getByText("¿Cómo me apunto a una salida?", { exact: true });
  await expect(pregunta).toBeHidden();
  await page.getByRole("heading", { name: "Antes de salir" }).click();
  await expect(pregunta).toBeVisible();
  // De Perfil a Descuentos y vuelta; abierta de primeras, al inicio.
  await page.goto("/c/demo/perfil");
  await page.getByRole("link", { name: "Descuentos" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Descuentos" })).toBeVisible();
  await page.getByRole("link", { name: "Volver", exact: true }).click();
  await expect(page).toHaveURL(/\/perfil$/);
  // Con una pantalla de dentro por medio, tampoco da vueltas entre las dos.
  await page.locator('main a[href$="/taller"]').first().click();
  await page.locator('main a[href*="/taller/"]').first().click();
  await expect(page).toHaveURL(/\/taller\/.+/);
  await page.getByRole("link", { name: "Mi taller", exact: true }).click();
  await expect(page).toHaveURL(/\/taller$/);
  await page.getByRole("link", { name: "Volver", exact: true }).click();
  await expect(page).toHaveURL(/\/perfil$/);
  await page.goto("/c/demo/peligros");
  await page.getByRole("link", { name: "Volver", exact: true }).click();
  await expect(page).toHaveURL(/\/inicio$/);
});

test("si la página llega cortada por la cobertura, se vuelve a pedir sola; y si sigue mal, no se queda en bucle", async ({ browser }) => {
  for (const cortadas of [1, 2]) {
    // Sin el «service worker»: respondería él a la segunda y se saltaría el corte.
    const movil = await browser.newContext({ serviceWorkers: "block" });
    const page = await movil.newPage();
    let veces = 0;
    await page.route("**/rutas", async (ruta) => {
      veces++;
      const respuesta = await ruta.fetch();
      const texto = await respuesta.text();
      await ruta.fulfill({ response: respuesta, body: veces <= cortadas ? texto.slice(0, Math.floor(texto.length * 0.7)) : texto });
    });
    // Con antena pero sin datos: no se recarga hasta que se llega a Jauría de verdad.
    let conDatos = false;
    await page.route("**/icono.svg", (ruta) => (conDatos ? ruta.continue() : ruta.abort()));
    await page.goto("/rutas");
    await expect(page.getByText(/La vuelvo a pedir en cuanto haya cobertura/)).toBeVisible();
    await page.waitForTimeout(1000);
    expect(veces).toBe(1);
    conDatos = true;
    await expect.poll(() => veces).toBe(2);
    if (cortadas === 2) {
      // Cortada otra vez: se dice y se espera a que lo pida la persona.
      await expect(page.getByRole("heading", { name: "Se ha cortado la conexión" })).toBeVisible();
      await page.waitForTimeout(1500);
      expect(veces).toBe(2);
      await page.getByRole("button", { name: "Reintentar" }).click();
    }
    await expect(page.getByRole("heading", { level: 1, name: "Rutas abiertas" })).toBeVisible();
    await expect(page.getByText("Se ha cortado la conexión")).toHaveCount(0);
    await movil.close();
  }
});

test("sin rutas abiertas por venir, se dice y se da por dónde seguir, sin filtros ni mapa vacíos", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await servicio.from("salidas").select("id").eq("abierta", true).gt("fecha", new Date().toISOString());
  const ids = data!.map((s) => s.id as string);
  expect(ids.length).toBeGreaterThan(0);
  try {
    await servicio.from("salidas").update({ abierta: false }).in("id", ids);
    await page.goto("/rutas");
    await expect(page.getByRole("heading", { name: "Ahora mismo no hay ninguna abierta" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Cuándo" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ver clubes y grupos" })).toHaveAttribute("href", "/clubes");
  } finally {
    await servicio.from("salidas").update({ abierta: true }).in("id", ids);
  }
});

test("la ayuda encuentra respuestas aunque se escriba con faltas", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/ayuda");
  await page.getByPlaceholder(/Busca:/).fill("contrasea olvidada");
  await expect(page.getByText("He olvidado mi contraseña")).toBeVisible();
});

test("la administración atiende los reportes de todos los clubes sin entrar en cada uno", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const NORTE = "c0000000-0000-4000-8000-000000000002";
  const TEXTO = "Mensaje reportado en Cabo Mayor (recorrido)";
  await servicio.from("chat_mensajes").delete().eq("texto", TEXTO);
  const { data: m } = await servicio
    .from("chat_mensajes")
    .insert({ club_id: NORTE, canal: "general", autor_id: "10000000-0000-4000-8000-000000000022", texto: TEXTO })
    .select("id")
    .single();
  await servicio.from("denuncias").insert({
    club_id: NORTE,
    tipo: "mensaje",
    ref: m!.id,
    denunciado: "10000000-0000-4000-8000-000000000022",
    denunciante: "10000000-0000-4000-8000-000000000021",
    motivo: "Falta al respeto",
  });

  await entrarComoAdmin(page);
  await page.goto("/admin/avisos");
  const reporte = page.locator("li", { hasText: TEXTO });
  await expect(reporte.getByText("En Moto Club Cabo Mayor")).toBeVisible();
  await expect(reporte.getByRole("link", { name: "Su ficha" })).toBeVisible();
  await reporte.getByRole("button", { name: "Borrar el mensaje" }).click();
  await expect(page.getByText(TEXTO)).toHaveCount(0);
  const { count } = await servicio.from("chat_mensajes").select("id", { count: "exact", head: true }).eq("texto", TEXTO);
  expect(count).toBe(0);
});

test("la administración ve los últimos usuarios sin tener que buscar", async ({ page }) => {
  await entrarComoAdmin(page);
  await page.goto("/admin/usuarios");
  await expect(page.getByRole("heading", { name: "Los últimos que han entrado" })).toBeVisible();
  await page.locator("section", { has: page.getByRole("heading", { name: "Los últimos que han entrado" }) }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/admin\/usuarios\/[0-9a-f-]{36}$/);
});

test("la administración arregla a alguien desde su ficha: datos, salida y lo que escribió", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const PEPE = "10000000-0000-4000-8000-000000000012";
  const TEXTO = "Mensaje que la administración borra (recorrido)";
  await servicio.from("chat_mensajes").delete().eq("texto", TEXTO);
  // Pepe no va a ninguna salida en el seed: si una vuelta anterior se quedó a medias, se deja como estaba.
  await servicio.from("asistencias").delete().eq("usuario_id", PEPE);
  await servicio.from("chat_mensajes").insert({ club_id: "c0000000-0000-4000-8000-000000000001", canal: "general", autor_id: PEPE, texto: TEXTO });

  await entrarComoAdmin(page);
  // Buscando su email se va directo a su ficha.
  await page.goto("/admin/usuarios?q=simpatizante%40demo.test");
  await expect(page).toHaveURL(new RegExp(`/admin/usuarios/${PEPE}$`));

  await page.getByLabel("Localidad").fill("Adra (recorrido)");
  await page.getByRole("button", { name: "Guardar sus datos" }).click();
  await expect(page.getByText("Guardado.")).toBeVisible();

  // La apunta a una salida y la quita (las preguntas de «¿seguro?» se aceptan solas en estas pruebas).
  const elegir = page.getByLabel("Salida a la que apuntarla");
  const opcion = elegir.locator("option:not([disabled])").first();
  const titulo = ((await opcion.textContent()) ?? "").split(" · ")[1]!.replace(/ \(.*$/, "");
  await elegir.selectOption({ index: 1 });
  await page.getByRole("button", { name: "Apuntar" }).click();
  const fila = page.locator("li", { has: page.getByText(titulo, { exact: true }) });
  await expect(fila.getByRole("button", { name: "Quitarla" })).toBeVisible();
  await fila.getByRole("button", { name: "Quitarla" }).click();
  // La fila se va con su botón: ya no está apuntada.
  await expect(page.getByRole("button", { name: "Quitarla" })).toHaveCount(0);

  // Borra lo que escribió.
  await page.locator("li", { hasText: TEXTO }).getByRole("button", { name: "Borrar" }).click();
  await expect(page.getByText(TEXTO)).toHaveCount(0);

  await servicio.from("perfiles").update({ localidad: null }).eq("id", PEPE);
});

test("Mi taller empieza con tres preguntas: se llega desde el inicio y desde la moto, se salta lo que no se sabe y no se repite lo apuntado", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const usuario = (await servicio.auth.admin.listUsers({ perPage: 1000 })).data.users.find((x) => x.email === "socio4@demo.test")!.id;
  await servicio.from("taller_fechas").delete().eq("usuario_id", usuario);
  const { data: moto } = await servicio.from("motos").insert({ usuario_id: usuario, nombre: "Moto de las tres preguntas" }).select("id").single();
  const dia = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString().slice(0, 10);
  try {
    await entrar(page, "socio4@demo.test");
    const cuadro = page.getByRole("navigation", { name: "De un vistazo" }).getByRole("link").filter({ hasText: "Mi taller" });
    await expect(cuadro).toContainText("¿La ITV?");
    await expect(cuadro).toHaveAttribute("href", "/c/demo/taller/empezar");

    await page.goto("/c/demo/perfil/motos");
    await page.getByRole("listitem").filter({ hasText: "Moto de las tres preguntas" }).getByRole("link", { name: "Pon la ITV y te avisamos" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "¿Hasta cuándo vale la ITV de tu Moto de las tres preguntas?" })).toBeVisible();
    await page.getByRole("link", { name: "Ahora no lo sé" }).click();

    // Con solo una fecha ya vencida, el resumen no promete avisos.
    const vencida = await servicio.from("taller_fechas").insert({ usuario_id: usuario, moto_id: moto!.id, tipo: "itv", vence: dia(-40) }).select("id").single();
    await page.goto(`/c/demo/taller/empezar?moto=${moto!.id}&paso=listo`);
    await expect(page.getByRole("heading", { level: 1, name: "Ojo: ya ha vencido" })).toBeVisible();
    await expect(page.getByText(/Te lo recordamos/)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Cambiar: ITV" })).toHaveAttribute("href", `/c/demo/taller/${moto!.id}`);
    await servicio.from("taller_fechas").delete().eq("id", vencida.data!.id);
    await page.goto(`/c/demo/taller/empezar?moto=${moto!.id}&paso=seguro`);

    // El seguro: una fecha imposible no pasa de pregunta y lo dice.
    await expect(page.getByRole("heading", { level: 1, name: /¿Cuándo vence el seguro/ })).toBeVisible();
    await page.getByLabel("Vence el").fill("1990-01-01");
    await page.getByRole("button", { name: "Guardar y seguir" }).click();
    await expect(page.getByText("Esa fecha no puede ser: revisa el año.")).toBeVisible();
    await page.getByLabel("Vence el").fill(dia(200));
    await page.getByLabel("Teléfono de la grúa (opcional)").fill("900 555 010");
    await page.getByRole("button", { name: "Guardar y seguir" }).click();

    // El carné, con su campo vacío (no arrastra la fecha del seguro), y ya caducado: el resumen lo dice.
    await expect(page.getByRole("heading", { level: 1, name: "¿Cuándo caduca tu carné?" })).toBeVisible();
    await expect(page.getByLabel("Caduca el")).toHaveValue("");
    await page.getByLabel("Caduca el").fill(dia(-5));
    await page.getByRole("button", { name: "Guardar y seguir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ya no se te pasa" })).toBeVisible();
    await expect(page.getByText(/^Venció el /)).toHaveCount(1);
    const { data: seguro } = await servicio.from("taller_fechas").select("vence, telefono").eq("moto_id", moto!.id).eq("tipo", "seguro").single();
    expect(seguro).toEqual({ vence: dia(200), telefono: "900 555 010" });

    // Lo saltado se pone desde el resumen, y lo ya apuntado no se vuelve a preguntar: de la ITV, al resumen.
    await page.getByRole("link", { name: "Poner: ITV" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /ITV de tu Moto de las tres preguntas/ })).toBeVisible();
    await page.getByLabel("Vence el").fill(dia(90));
    await page.getByRole("button", { name: "Guardar y seguir" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ya no se te pasa" })).toBeVisible();
    await expect(page.getByText("Sin apuntar")).toHaveCount(0);
  } finally {
    await servicio.from("taller_fechas").delete().eq("usuario_id", usuario);
    await servicio.from("motos").delete().eq("id", moto!.id);
  }

  // Sin moto no pregunta nada: el inicio y Mi taller dicen que lo primero es apuntarla.
  await salirDeLaCuenta(page);
  await entrar(page, "simpatizante@demo.test");
  await expect(page.getByRole("navigation", { name: "De un vistazo" }).getByRole("link").filter({ hasText: "Mi taller" })).toContainText("Apunta tu moto");
  await page.goto("/c/demo/taller/empezar");
  await expect(page).toHaveURL(/\/taller$/);
  await expect(page.getByRole("link", { name: "Añadir mi moto" })).toBeVisible();
});

test("mi taller por kilómetros: apunta los km, una revisión a los km avisa y el cuaderno se imprime", async ({ page }) => {
  await entrar(page, "socio3@demo.test");
  await page.goto("/c/demo/taller");
  // En un club, dice que no lo ve ni la junta (en un grupo, «quien lo lleva»).
  await expect(page.getByText("Solo lo ves tú. Nadie más: ni tus compañeros ni la junta.")).toBeVisible();
  await page.getByRole("link", { name: /Ducati Scrambler 800/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ducati Scrambler 800" })).toBeVisible();

  // Sin km apuntados no hay «menor» que confirmar.
  await expect(page.getByText(/es correcta aunque sea menos/)).toHaveCount(0);
  await page.getByLabel("Los km que marca hoy").fill("31.200");
  await page.getByRole("button", { name: "Apuntar los km de hoy" }).click();
  await expect(page.getByText("Lleva 31.200 km")).toBeVisible();
  await expect(page.getByText("Sí, es correcta aunque sea menos de 31.200 km")).toBeVisible();

  // La revisión vence dentro de un año… o a los 31.800 km: por km ya está cerca.
  await page.getByText("Revisión", { exact: true }).first().click();
  await page.getByLabel("Vence el").fill(new Date(Date.now() + 300 * 86400000).toISOString().slice(0, 10));
  await page.getByLabel("O a los km (si quieres)").fill("31800");
  await page.getByLabel("Se repite cada (km)").fill("6000");
  await page.getByRole("button", { name: "Guardar la fecha" }).click();
  await expect(page.getByText(/a los 31\.800 km \(faltan 600\)/)).toBeVisible();
  await expect(page.getByText("Pronto")).toBeVisible();

  // Hecha: la próxima, 6.000 km más allá de los que lleva.
  await page.getByRole("button", { name: "Hecha: renovar un año" }).click();
  await expect(page.getByText(/los 37\.200 km/).first()).toBeVisible();

  await page.getByRole("link", { name: /El cuaderno para imprimir/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cuaderno de mantenimiento" })).toBeVisible();
  await expect(page.getByText("31.200 km apuntados")).toBeVisible();
  await expect(page.getByRole("button", { name: "Imprimir o guardar en PDF" })).toBeVisible();
});

test("prepara la salida paso a paso: el punto, la ruta desde un GPX, saltar lo que no hace falta, abrirla y «Ahora no»", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Curvas de prepararla</name><trkseg>
    <trkpt lat="36.7" lon="-2.1"></trkpt>
    <trkpt lat="36.75" lon="-2.05"></trkpt>
    <trkpt lat="36.8" lon="-2.0"></trkpt>
  </trkseg></trk></gpx>`;
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByLabel("Nombre de la salida").fill("Salida para prepararla");
  await expect(page.getByRole("button", { name: "Mi posición" })).toBeVisible();
  const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera de prepararla");
  await page.getByRole("button", { name: "Crear la salida" }).click();
  await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
  const id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  const preparar = page.getByRole("region", { name: "Prepara la salida" });
  try {
    // 1. El punto, abierto el primero.
    await expect(preparar.getByText("0 de 6 hechos", { exact: false })).toBeVisible();
    // Poner el punto con la posición no se llama «Estoy aquí»: ese es el botón de llegar, y el día de la salida
    // salen los dos en la misma pantalla (auditoría del 13/12/2026: Paco pulsó el del mapa creyendo que llegaba).
    await expect(preparar.getByRole("button", { name: "Mi posición" })).toBeVisible();
    await expect(preparar.getByRole("button", { name: /Estoy aquí/ })).toHaveCount(0);
    await preparar.getByLabel("O pega las coordenadas o un enlace").fill("36.8381, -2.4597");
    await expect(page.getByTestId("punto-preparar")).toContainText("Marcado");
    await preparar.getByRole("button", { name: "Guardar el punto" }).click();
    await expect(preparar.getByText("1 de 6 hechos", { exact: false })).toBeVisible();

    // 2. La ruta, en su mapa: sin ponerla no se guarda.
    await preparar.getByRole("button", { name: "Guardar la ruta" }).click();
    await expect(preparar.getByText("Pon la ruta en el mapa, o pega su enlace.")).toBeVisible();
    await preparar.getByLabel("Fichero GPX de la ruta").setInputFiles({ name: "prepararla.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
    await expect(page.getByTestId("estado-ruta")).toContainText("Curvas de prepararla");
    await preparar.getByRole("button", { name: "Guardar la ruta" }).click();
    await expect(preparar.getByText("2 de 6 hechos", { exact: false })).toBeVisible();
    const { data } = await servicio.from("salidas").select("encuentro_lat, encuentro_lon, ruta_nombre, titulo").eq("id", id).single();
    expect(data).toMatchObject({ encuentro_lat: 36.8381, encuentro_lon: -2.4597, ruta_nombre: "Curvas de prepararla", titulo: "Salida para prepararla" });

    // 3. Lo demás se salta, y la lista se va; también se puede esconder con «Ahora no».
    await expect(preparar.getByRole("link", { name: "Poner las paradas" })).toBeVisible();
    await preparar.getByRole("button", { name: "Me lo salto" }).click();
    await expect(preparar.getByRole("link", { name: "Subir el cartel" })).toBeVisible();
    await preparar.getByRole("button", { name: "Me lo salto" }).click();
    // Abrirla a todo el mundo, ahí mismo (v0.89.39): sale en «Rutas abiertas» y el paso queda hecho.
    await preparar.getByRole("button", { name: "Abrirla a todo el mundo" }).click();
    await expect(page.getByText("Abierta", { exact: true }).first()).toBeVisible();
    await expect(preparar.getByText("3 de 6 hechos", { exact: false })).toBeVisible();
    expect((await servicio.from("salidas").select("abierta").eq("id", id).single()).data!.abierta).toBe(true);
    await preparar.getByRole("button", { name: "Ahora no" }).click();
    await expect(preparar).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Salida para prepararla" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Prepara la salida" })).toHaveCount(0);
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("en «Prepara la salida», la ruta también se puede dibujar en el mapa", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // El servidor de rutas es de fuera: contesta la prueba.
  await page.route("https://routing.openstreetmap.de/**", async (ruta) => {
    const [a, b] = new URL(ruta.request().url()).pathname.split("/").pop()!.split(";").map((c) => c.split(",").map(Number));
    await ruta.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ code: "Ok", routes: [{ distance: 9000, geometry: { coordinates: [a, [a![0]! - 0.03, a![1]! + 0.04], b] } }] }),
    });
  });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByLabel("Nombre de la salida").fill("Salida para dibujarla");
  const dia = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByRole("button", { name: /Gasolinera de la rotonda/ }).first().click();
  await page.getByRole("button", { name: "Crear la salida" }).click();
  await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
  const id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  const preparar = page.getByRole("region", { name: "Prepara la salida" });
  try {
    const dibujo = page.getByRole("application", { name: /dibujar la ruta/ });
    await expect(page.getByTestId("estado-dibujo")).toContainText("Sale de donde quedáis");
    await dibujo.scrollIntoViewIfNeeded();
    const caja = (await dibujo.boundingBox())!;
    await page.mouse.click(caja.x + caja.width * 0.3, caja.y + caja.height * 0.75);
    await expect(page.getByTestId("estado-dibujo")).toContainText(/2 pasos/);
    await preparar.getByRole("button", { name: "Guardar la ruta" }).click();
    await expect(preparar.getByText("2 de 6 hechos", { exact: false })).toBeVisible();
    const { data } = await servicio.from("salidas").select("ruta_nombre, ruta").eq("id", id).single();
    expect(data?.ruta_nombre).toBe("Ruta dibujada en Jauría");
    expect(JSON.stringify(data?.ruta).length).toBeGreaterThan(20);
    // Y si se quita ahí mismo, se quita de verdad.
    await preparar.getByRole("button", { name: /ruta/i }).first().click();
    await preparar.getByRole("button", { name: "Quitar", exact: true }).click();
    await preparar.getByRole("button", { name: "Guardar la ruta" }).click();
    await expect.poll(async () => (await servicio.from("salidas").select("ruta").eq("id", id).single()).data?.ruta).toBeNull();
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("en «Prepara la salida», la inscripción de un evento se abre paso a paso", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await page.getByLabel("Nombre de la salida").fill("Comida con inscripción paso a paso");
  const dia = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("Venta de la inscripción");
  await page.getByRole("button", { name: "Crear la salida" }).click();
  await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
  const id = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
  const preparar = page.getByRole("region", { name: "Prepara la salida" });
  try {
    // Se abre su fila y se va pregunta a pregunta; el botón de abrirla solo sale al final.
    await preparar.getByRole("button", { name: /Inscripción/ }).click();
    await expect(preparar.getByRole("heading", { name: "¿Para qué es la inscripción?" })).toBeVisible();
    await expect(preparar.getByRole("button", { name: "Abrir la inscripción" })).toBeHidden();
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    await preparar.getByLabel("Precio por persona (€)").fill("25");
    await preparar.getByLabel("Plazas").fill("40");
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    // Con precio hay que decir cómo se paga.
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    await expect(preparar.getByRole("alert").filter({ hasText: "di cómo se paga" })).toBeVisible();
    await preparar.getByLabel("Cómo se paga", { exact: true }).fill("Bizum con tu nombre");
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    await preparar.getByText("La talla de camiseta").click();
    await preparar.getByRole("button", { name: /^Siguiente/ }).click();
    await expect(preparar.getByRole("heading", { name: "Repásala y ábrela" })).toBeVisible();
    await expect(preparar.getByText("25 € por persona")).toBeVisible();
    await expect(preparar.locator("dd").filter({ hasText: /^Talla de camiseta$/ })).toBeVisible();
    await preparar.getByRole("button", { name: "Abrir la inscripción" }).click();
    await expect(page.getByText("Inscripción guardada. Ya se pueden inscribir.")).toBeVisible();
    const { data } = await servicio
      .from("salidas")
      .select("inscripcion, inscripcion_precio, inscripcion_plazas, inscripcion_pago, inscripcion_talla, inscripcion_comida")
      .eq("id", id)
      .single();
    expect(data).toMatchObject({ inscripcion: true, inscripcion_precio: 25, inscripcion_plazas: 40, inscripcion_pago: "Bizum con tu nombre", inscripcion_talla: true, inscripcion_comida: false });
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("quien crea una salida queda apuntado y ve que tiene que abrirla en el punto de encuentro", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  await expect(page.getByText(/Tú abres la ruta/)).toBeVisible();
  await page.getByLabel("Nombre de la salida").fill("Ruta para abrir");
  // El día se elige en el calendario; la hora, con sus botones.
  const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
  await page.locator(`[data-dia="${dia}"]`).click();
  await page.getByRole("button", { name: "9:30", exact: true }).click();
  await expect(page.getByText(/a las 9:30/)).toBeVisible();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("La gasolinera");
  await page.getByRole("button", { name: /Crear la salida|Proponer/ }).click();
  await page.waitForURL(/\/salidas\/[0-9a-f-]{36}$/);
  const salida = page.url();
  await expect(page.getByText("Tienes que abrir la ruta")).toBeVisible();
  await expect(page.getByText(/Falta el punto de encuentro en el mapa/)).toBeVisible();
  // El aviso lleva a «Prepara la salida», abierta en el punto, aunque se hubiera escondido con «Ahora no».
  await page.getByRole("region", { name: "Prepara la salida" }).getByRole("button", { name: "Ahora no" }).click();
  await expect(page.getByRole("region", { name: "Prepara la salida" })).toHaveCount(0);
  await page.getByRole("link", { name: "Prepara la salida" }).click();
  await expect(page.getByRole("region", { name: "Prepara la salida" }).getByRole("button", { name: "Guardar el punto" })).toBeVisible();
  await expect(page.getByText("Vas a esta salida")).toBeVisible();
  // Se deja como estaba.
  await page.goto(salida + "/editar");
  await page.getByLabel("Sí, quiero borrarla para siempre").check();
  await page.getByRole("button", { name: "Borrar la salida" }).click();
  await page.waitForURL(/\/salidas$/);
});

// 25/12/2026: a quien se le olvida abrirla, la salida se le cancela sola aunque se hiciera.
test("una salida que se canceló sola se guarda con «Sí que la hicimos», sin puntos", async ({ page, browser, baseURL }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000e1";
  const [ruta, elena] = ["10000000-0000-4000-8000-000000000004", "10000000-0000-4000-8000-000000000006"];
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio.from("salidas").insert({
    id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba sin abrir", fecha: new Date(Date.now() + 1_800_000).toISOString(),
    punto_encuentro: "Gasolinera de la rotonda", creado_por: ruta, abrir_obligatorio: true,
  });
  expect(error).toBeNull();
  const van = await servicio.from("asistencias").upsert([{ salida_id: id, usuario_id: ruta }, { salida_id: id, usuario_id: elena }], { onConflict: "salida_id,usuario_id", ignoreDuplicates: true });
  expect(van.error).toBeNull();
  // Pasa la hora y se cancela después de apuntarse: en una pasada o cancelada ya no se apunta nadie.
  const cancelada = await servicio.from("salidas").update({ estado: "cancelada", fecha: new Date(Date.now() - 5 * 3_600_000).toISOString() }).eq("id", id);
  expect(cancelada.error).toBeNull();
  const otro = await browser.newContext({ baseURL });
  try {
    // Quien solo iba ve que se canceló, sin botón.
    const suya = await otro.newPage();
    await entrar(suya, "socio@demo.test");
    await suya.goto(`/c/demo/salidas/${id}`);
    await expect(suya.getByText("Se canceló sola.")).toBeVisible();
    await expect(suya.getByRole("button", { name: "Sí que la hicimos" })).toHaveCount(0);

    await entrar(page, "ruta@demo.test");
    await page.goto("/c/demo/avisos");
    await page.getByRole("link", { name: /Prueba sin abrir.*¿La hicisteis\?/ }).click();
    await page.getByRole("button", { name: "Sí que la hicimos" }).click();
    await expect(page.getByText("Guardada. Ahora marca quién fue y sube las fotos.")).toBeVisible();
    await expect(page.getByText("Se canceló sola.")).toHaveCount(0);
    await expect(page.getByText("Guardada después.")).toBeVisible();
    // Está hecha: ni directo ni «Estoy aquí», y la lista y las fotos a mano.
    await expect(page.getByRole("button", { name: "Compartir mi ubicación" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Guardar la lista" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Hacer oficial/ })).toHaveCount(0);
  } finally {
    await otro.close();
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("sin el punto en el mapa, lo pone quien creó la salida al pulsar «Estoy aquí», y luego llegan los demás", async ({ page, context, browser, baseURL }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000f7";
  const [ruta, elena] = ["10000000-0000-4000-8000-000000000004", "10000000-0000-4000-8000-000000000006"];
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio.from("salidas").insert({
    id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba sin punto", fecha: new Date(Date.now() + 1_800_000).toISOString(),
    punto_encuentro: "Gasolinera de la rotonda", creado_por: ruta,
  });
  expect(error).toBeNull();
  await servicio.from("asistencias").upsert([{ salida_id: id, usuario_id: ruta }, { salida_id: id, usuario_id: elena }], { onConflict: "salida_id,usuario_id", ignoreDuplicates: true });
  const otro = await browser.newContext({ baseURL, geolocation: { latitude: 36.84, longitude: -2.46 }, permissions: ["geolocation"] });
  try {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 36.84, longitude: -2.46 });
    const suya = await otro.newPage();
    await entrar(suya, "socio@demo.test");
    await suya.goto(`/c/demo/salidas/${id}`);
    const llegada = suya.getByRole("region", { name: "Llegada al punto de encuentro" });
    await expect(llegada.getByText(/Primero lo pulsa quien organiza/)).toBeVisible();
    await llegada.getByRole("button", { name: "Estoy aquí" }).click();
    await expect(llegada.getByRole("alert")).toHaveText(/Quien organiza todavía no ha marcado que está allí/);

    // Quien la creó: se le pregunta, y si dice que no, no se guarda nada.
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${id}`);
    const boton = page.getByRole("region", { name: "Llegada al punto de encuentro" }).getByRole("button", { name: /Estoy aquí/ });
    // En el móvil, el nombre y el botón se ven sin bajar, antes que el mapa (estaba tres pantallas más abajo).
    await expect(page.getByRole("heading", { name: "Prueba sin punto", level: 1 })).toBeInViewport();
    await expect(boton).toBeInViewport({ ratio: 1 });
    // `entrar` contesta que sí a todo: aquí manda la prueba.
    page.removeAllListeners("dialog");
    let digo = false;
    const preguntas: string[] = [];
    page.on("dialog", (d) => {
      preguntas.push(d.message());
      void (digo ? d.accept() : d.dismiss());
    });
    await boton.click();
    expect(preguntas).toEqual(["¿Ya estás en «Gasolinera de la rotonda»? El sitio donde estás ahora quedará como punto de encuentro en el mapa."]);
    expect((await servicio.from("salidas").select("encuentro_lat").eq("id", id).single()).data).toEqual({ encuentro_lat: null });
    // Con el móvil perdido (3 km de error), tampoco.
    await context.setGeolocation({ latitude: 36.84, longitude: -2.46, accuracy: 3000 });
    digo = true;
    await boton.click();
    await expect(page.getByText(/todavía no sabe bien dónde estás/)).toBeVisible();
    await context.setGeolocation({ latitude: 36.84, longitude: -2.46, accuracy: 10 });
    await boton.click();
    await expect(page.getByText(/Has llegado/)).toBeVisible();
    expect((await servicio.from("salidas").select("encuentro_lat, encuentro_lon, cambiada_en").eq("id", id).single()).data).toEqual({ encuentro_lat: 36.84, encuentro_lon: -2.46, cambiada_en: null });

    // Y ella, sin recargar, ya puede.
    await llegada.getByRole("button", { name: "Estoy aquí" }).click();
    await expect(suya.getByText(/Has llegado/)).toBeVisible();
  } finally {
    await otro.close();
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("una salida terminada enseña su resumen: quién fue y los puntos de cada uno", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000021");
  await expect(page.getByRole("heading", { name: "Resumen de la ruta" })).toBeVisible();
  await expect(page.getByText(/^Fueron \d+/)).toBeVisible();
  await expect(page.getByText(/^\+\d+/).first()).toBeVisible();
});

test("la primera vez sale la guía de bienvenida, se pasa paso a paso y se puede repasar", async ({ page }) => {
  // Esta prueba sí quiere el tutorial (las demás lo apagan).
  await page.addInitScript(() => localStorage.removeItem("jauria:sin-tutorial"));
  await page.goto("/entrar?club=demo");
  await page.getByLabel("Email").fill("socio4@demo.test");
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Entrar" }).click();
  const guia = page.getByRole("dialog", { name: "Jauría en un minuto" });
  await expect(guia).toBeVisible();
  await expect(guia.getByRole("heading", { name: "¡Te damos la bienvenida a Jauría!" })).toBeVisible();
  await guia.getByRole("button", { name: "Siguiente" }).click();
  await expect(guia.getByRole("heading", { name: "El inicio" })).toBeVisible();
  for (let i = 0; i < 7; i++) await guia.getByRole("button", { name: "Siguiente" }).click();
  // «Ya vista» se guarda justo después de cerrar: se espera a que llegue antes de recargar (si no, a veces
  // la recarga ganaba la carrera y la guía volvía a salir).
  const guardada = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/c/demo/"));
  await guia.getByRole("button", { name: "¡Entendido!" }).click();
  await expect(guia).toHaveCount(0);
  await guardada;
  // Ya vista: al volver a entrar no sale, ni la de las novedades.
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Se repasa desde «Guías paso a paso».
  await page.goto("/c/demo/guias");
  await page.getByRole("button", { name: "Ver la guía" }).first().click();
  await expect(page.getByRole("dialog", { name: "Jauría en un minuto" })).toBeVisible();
  await page.getByRole("button", { name: /Saltar/ }).click();
  // Y la guía completa es pública.
  await page.goto("/guia");
  await expect(page.getByRole("heading", { level: 1, name: "Guía de Jauría" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cómo crear una ruta" })).toBeVisible();
});

test("en el chat se responde a un mensaje y la respuesta lo cita", async ({ page }) => {
  await entrar(page, "socio2@demo.test");
  await page.goto("/c/demo/chat");
  const caja = page.getByRole("textbox", { name: "Escribe un mensaje" });
  await caja.fill("¿Quién se viene el domingo?");
  await page.getByRole("button", { name: "Enviar" }).click();
  // El original es el que tiene la pregunta y no «Yo sí» (la respuesta también la lleva, porque la cita).
  const original = page.getByRole("listitem").filter({ hasText: "¿Quién se viene el domingo?" }).filter({ hasNotText: "Yo sí" }).last();
  await expect(original).toBeVisible();
  // Mantener pulsado (o el botón pequeño): reaccionar y responder.
  await opcionDelMensaje(original, "Reaccionar con 🔥");
  await expect(original.getByRole("button", { name: "🔥 1. Quitar tu reacción" })).toBeVisible();
  await original.getByRole("button", { name: "🔥 1. Quitar tu reacción" }).click();
  await expect(original.getByRole("button", { name: /^🔥 1/ })).toHaveCount(0);
  await opcionDelMensaje(original, "Responder");
  await expect(page.getByText("Respondiendo a ti")).toBeVisible();
  await caja.fill("Yo sí");
  await page.getByRole("button", { name: "Enviar" }).click();
  const respuesta = page.getByRole("listitem").filter({ hasText: "Yo sí" }).last();
  await expect(respuesta.getByRole("button", { name: /Tú ¿Quién se viene el domingo\?/ })).toBeVisible();
  await expect(respuesta).not.toContainText("Enviando…", { timeout: 10_000 });
  // Se deja como estaba.
  await opcionDelMensaje(respuesta, "Borrar mensaje");
  await expect(page.getByText("Yo sí", { exact: true })).toHaveCount(0);
  await opcionDelMensaje(original, "Borrar mensaje");
  await expect(page.getByText("¿Quién se viene el domingo?")).toHaveCount(0);
});

test("el ranking dice cómo ganar puntos ahora y la ayuda está siempre a un toque", async ({ page }) => {
  await entrar(page, "presidente@demo.test");
  // En el móvil, la ayuda está en Perfil (nueva cara, 5/12/2026): Perfil está siempre en el menú de abajo.
  await page.getByRole("navigation", { name: "Menú del club" }).getByRole("link", { name: "Perfil" }).click();
  await page.waitForURL(/\/c\/demo\/perfil$/);
  await page.getByRole("link", { name: /^Ayuda/ }).first().click();
  await page.waitForURL(/\/c\/demo\/ayuda$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ayuda" })).toBeVisible();
  await page.goto("/c/demo/ranking");
  await expect(page.getByRole("heading", { name: "Gana puntos ahora" })).toBeVisible();
  await expect(page.getByRole("link", { name: /\+\d+/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver todos mis logros \(\d+ de \d+\)/ })).toBeVisible();
});

test("los textos de la salida: «1 apuntado», sin plazas libres si ya pasó y «quien la propone» en un grupo", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Una salida ya celebrada con plazas: no dice cuántas quedan.
  const pasada = "30000000-0000-4000-8000-000000000021";
  await servicio.from("salidas").update({ plazas: 20 }).eq("id", pasada);
  await servicio.from("clubes").update({ tipo: "grupo" }).eq("slug", "ejemplo-norte");
  try {
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${pasada}`);
    await expect(page.getByText("20 plazas")).toBeVisible();
    await expect(page.getByText(/quedan? \d+ plazas?|· completa/)).toHaveCount(0);
    await salirDeLaCuenta(page);

    // En un grupo, lo que propone un miembro lo abre quien lo propone; y quien la crea es «1 apuntado».
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("socio@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    await page.goto("/c/ejemplo-norte/salidas/nueva");
    await page.getByLabel("Nombre de la salida").fill("Ruta que propone un miembro");
    const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.locator(`[data-dia="${dia}"]`).click();
    await page.getByRole("button", { name: "9:30", exact: true }).click();
    await page.getByLabel("Punto de encuentro", { exact: true }).fill("La plaza");
    // En un grupo, quien no organiza «propone» (el botón no dice «Crear»).
    await expect(page.getByRole("button", { name: "Proponer la salida" })).toBeVisible();
    await page.getByRole("button", { name: "Proponer la salida" }).click();
    await page.waitForURL(/\/salidas\/[0-9a-f-]{36}$/);
    const salida = new URL(page.url()).pathname;
    await page.goto(`${salida}/editar`);
    await expect(page.getByText("Ya hay 1 apuntado: no puede quedar por debajo.")).toBeVisible();
    // Lo ve otro miembro del grupo (a quien la propone le sale «Tienes que abrir la ruta»).
    await salirDeLaCuenta(page);
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("socio2@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    await page.goto(salida);
    await expect(page.getByText(/cuando quien la propone la abre/)).toBeVisible();
  } finally {
    await servicio.from("salidas").delete().eq("titulo", "Ruta que propone un miembro");
    await servicio.from("salidas").update({ plazas: null }).eq("id", pasada);
    await servicio.from("clubes").update({ tipo: "club" }).eq("slug", "ejemplo-norte");
  }
});

test("la ficha dice el rango y cuántas veces habéis rodado juntos, y el ranking va por pestañas", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  // La ficha de otro socio: su rango y lo rodado juntos (o que todavía no).
  await page.goto("/c/demo/socios");
  await page.getByRole("link", { name: /El Presi/ }).first().click();
  await page.waitForURL(/\/c\/demo\/socios\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: /Rango: / })).toBeVisible();
  await expect(page.getByText(/Habéis rodado juntos|Todavía no habéis rodado juntos/)).toBeVisible();
  // el ranking: tres pestañas; las reglas no se ven hasta tocar la suya.
  await page.goto("/c/demo/ranking");
  await expect(page.getByRole("heading", { name: "Gana puntos ahora" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cómo se ganan puntos" })).toBeHidden();
  await page.getByRole("tab", { name: "Reglas" }).click();
  await expect(page.getByRole("heading", { name: "Cómo se ganan puntos" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gana puntos ahora" })).toBeHidden();
});

test("al simpatizante, el enlace de una salida solo para socios le explica por qué no la ve", async ({ page }) => {
  await entrar(page, "simpatizante@demo.test");
  await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000002");
  await expect(page.getByRole("heading", { name: "Solo para los socios" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver las salidas abiertas" })).toBeVisible();
  // Y los logros le dicen de quién son, en vez de mandarle al inicio sin más (auditoría del 17/12/2026).
  await page.goto("/c/demo/logros");
  await expect(page.getByText("Los logros y el ranking son de los socios.")).toBeVisible();
});

test("logros: la colección, los secretos, la vitrina y verlos en la ficha de otro", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/logros");
  await expect(page.getByRole("heading", { level: 1, name: "Mis logros" })).toBeVisible();
  // Elena fue a salidas: tiene «Primera ruta». Los secretos salen como «Logro secreto» con su pista.
  const primera = page.locator('[data-logro="primera-ruta"]');
  await expect(primera).toContainText("Primera ruta");
  await expect(page.getByText("Logro secreto").first()).toBeVisible();
  // La pone en su vitrina (si una pasada anterior ya la dejó puesta, primero la quita).
  const quitar = primera.getByRole("button", { name: "Quitar de mi vitrina" });
  if (await quitar.isVisible()) {
    await quitar.click();
    await expect(primera.getByRole("button", { name: "Poner en mi vitrina" })).toBeVisible();
  }
  await primera.getByRole("button", { name: "Poner en mi vitrina" }).click();
  await expect(primera.getByRole("button", { name: "Quitar de mi vitrina" })).toBeVisible();
  // Elegir uno no vacía la vitrina: los huecos que quedan se llenan con los que tiene (hasta 3).
  const tiene = await page.getByRole("button", { name: /(Poner en|Quitar de) mi vitrina/ }).count();
  await expect(page.getByRole("list", { name: "Vitrina de logros" }).getByRole("listitem")).toHaveCount(Math.min(3, tiene));
  // …y la ve otro socio en su ficha.
  await salirDeLaCuenta(page);
  await entrar(page, "socio2@demo.test");
  await page.goto("/c/demo/socios");
  await page.getByRole("link", { name: /Elena Vargas/ }).first().click();
  await page.waitForURL(/\/c\/demo\/socios\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("list", { name: "Vitrina de logros" })).toContainText("Primera ruta");
  await page.getByRole("link", { name: /Ver sus logros/ }).click();
  await page.waitForURL(/\/c\/demo\/logros\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: /Logros de/ })).toBeVisible();
});

test("logros en toda Jauría: la rareza de todos los clubes, la clasificación de España y salir en ella", async ({ page }) => {
  await entrar(page, "socio3@demo.test");
  // La primera visita guarda las cifras del club; en la siguiente, cada logro dice qué parte de toda Jauría lo tiene.
  await page.goto("/c/demo/logros");
  await expect(page.getByRole("heading", { level: 1, name: "Mis logros" })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/En Jauría: (la tiene|nadie)/).first()).toBeVisible();
  await page.getByRole("tab", { name: "En Jauría" }).click();
  await expect(page.getByRole("heading", { name: /Toda Jauría/ })).toBeVisible();
  // Sale y deja de salir (si una pasada anterior lo dejó activado, primero lo quita).
  const dejar = page.getByRole("button", { name: "Dejar de salir" });
  if (await dejar.isVisible()) {
    await dejar.click();
    await expect(page.getByText("Ya no sales en la clasificación de Jauría.")).toBeVisible();
  }
  await page.getByRole("button", { name: "Quiero salir en la clasificación" }).click();
  await expect(page.getByText("Ya sales en la clasificación de Jauría.")).toBeVisible();
  await page.getByRole("button", { name: "Dejar de salir" }).click();
  await expect(page.getByText("Ya no sales en la clasificación de Jauría.")).toBeVisible();
  // En el ranking, la liga es la de su tipo: un club compite en la Liga de Clubes.
  await page.goto("/c/demo/ranking#clasificacion");
  await expect(page.getByRole("heading", { name: /Liga de Clubes de/ })).toBeVisible();
});

test("un club sin cuotas: quien lo administra las quita y dejan de salir", async ({ page }) => {
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/junta/web");
  const casilla = page.getByRole("checkbox", { name: /El club lleva cuotas/ });
  await expect(casilla).toBeChecked();
  await casilla.uncheck();
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();
  // Ya no salen en Perfil y la pantalla de cuotas manda al inicio.
  await page.goto("/c/demo/perfil");
  await expect(page.getByRole("link", { name: "Mis cuotas" })).toHaveCount(0);
  await page.goto("/c/demo/cuotas");
  await page.waitForURL(/\/c\/demo\/inicio$/);
  // Se deja como estaba.
  await page.goto("/c/demo/junta/web");
  await page.getByRole("checkbox", { name: /El club lleva cuotas/ }).check();
  await page.getByRole("button", { name: "Guardar la web del club" }).click();
  await expect(page.getByText("Guardado. Ya se ve en la web pública.")).toBeVisible();
});

test("«Hasta pronto» solo ofrece ir a tus otros clubes si te queda alguno", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/hasta-pronto?club=ejemplo-norte");
  await expect(page.getByRole("link", { name: "Ir a mis otros clubes o grupos" })).toBeVisible();
  await salirDeLaCuenta(page);
  // La cuenta de la administración, solo con la contraseña, no es de ningún club. (Sin el código activado: con él, la
  // contraseña sola lleva a pedirlo.)
  await quitarCodigoAlAdmin();
  await page.goto("/entrar");
  await page.getByLabel("Email").fill("admin@jauria.test");
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  await page.goto("/hasta-pronto?club=demo");
  await expect(page.getByRole("heading", { name: "Hasta pronto" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ir a mis otros clubes o grupos" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ver clubes y grupos de Jauría" })).toBeVisible();
  // Sin club, «Tu cuenta» del club no se abre: lleva a la de fuera, con «Descargar mis datos» y «Borrar mi cuenta».
  await page.getByRole("link", { name: "Llevarme mis datos o borrar mi cuenta" }).click();
  await page.waitForURL(/\/mi-cuenta$/);
  await expect(page.getByText("Tu cuenta no está ahora en ningún club ni grupo.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar mis datos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Borrar mi cuenta para siempre" })).toBeVisible();
});

test("una cuota con fecha de vencimiento la enseña con el año", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Auditoría del 17/12/2026: «Antes del 31 mar» no dice de qué año; una cuota puede vencer el año que viene.
  const { error } = await servicio.from("cuotas").insert({ club_id: "c0000000-0000-4000-8000-000000000001", nombre: `${TITULO_DE_PRUEBA} con año`, importe: 10, vence: "2099-03-31" });
  expect(error).toBeNull();
  try {
    await entrar(page, "socio@demo.test");
    await page.goto("/c/demo/cuotas");
    await expect(page.getByText(/Antes del 31 mar\.? 2099/)).toBeVisible();
  } finally {
    await servicio.from("cuotas").delete().eq("nombre", `${TITULO_DE_PRUEBA} con año`);
  }
});

test("las cuotas entienden «1.200» y «40,50 €» como se escriben en España", async ({ page }) => {
  await entrar(page, "tesorero@demo.test");
  await page.goto("/c/demo/cuotas");
  for (const [importe, sale] of [["1.200", "1200,00"], ["40,50 €", "40,50"]] as const) {
    await page.getByLabel("Nombre").fill(`${TITULO_DE_PRUEBA} ${importe}`);
    await page.getByLabel("Importe (€)").fill(importe);
    await page.getByRole("button", { name: "Crear la cuota" }).click();
    await expect(page.getByText(new RegExp(`${sale}\\s?€`)).first()).toBeVisible();
  }
});

test("en las cuotas, el botón de quien no ha pagado dice «Marcar pagada» y pasa a «✓ Pagada»", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const nombre = `${TITULO_DE_PRUEBA} marcar`;
  try {
    await entrar(page, "tesorero@demo.test");
    await page.goto("/c/demo/cuotas");
    await page.getByLabel("Nombre").fill(nombre);
    await page.getByLabel("Importe (€)").fill("5,50");
    await page.getByRole("button", { name: "Crear la cuota" }).click();
    // Auditoría del 17/12/2026: el botón decía «Pendiente» y al tocarlo marcaba pagada.
    await expect(page.getByRole("button", { name: "Pendiente", exact: true })).toHaveCount(0);
    // Solo la cuota de esta prueba: la de ejemplo ya tiene pagos.
    const seccion = page.locator("section", { has: page.getByRole("heading", { name: new RegExp(nombre) }) });
    const marcar = seccion.getByRole("button", { name: "Marcar pagada" }).first();
    await expect(marcar).toBeVisible();
    // Se lee entero (salía «Marcar pag…» en el móvil).
    expect(await marcar.locator("span").evaluate((s) => s.scrollWidth <= s.clientWidth + 1 && s.scrollHeight <= s.clientHeight + 1)).toBe(true);
    await marcar.click();
    await expect(seccion.getByRole("button", { name: "✓ Pagada" })).toBeVisible();

    // Auditoría del 23/12/2026: tocar «✓ Pagada» quitaba el pago sin preguntar. Ahora pregunta y, si se dice que no, sigue.
    const pagos = async () => {
      const { data } = await servicio.from("cuotas").select("id, cuota_pagos(usuario_id)").eq("nombre", nombre).single();
      return (data!.cuota_pagos as unknown[]).length;
    };
    expect(await pagos()).toBe(1);
    page.removeAllListeners("dialog");
    let pregunta = "";
    page.once("dialog", (d) => {
      pregunta = d.message();
      void d.dismiss();
    });
    await seccion.getByRole("button", { name: "✓ Pagada" }).click();
    await expect.poll(() => pregunta, { timeout: 5_000 }).toMatch(/¿Quitar el pago de .+\? Pagó el /);
    expect(await pagos()).toBe(1);
    page.on("dialog", (d) => void d.accept().catch(() => {}));
    await seccion.getByRole("button", { name: "✓ Pagada" }).click();
    await expect.poll(pagos).toBe(0);

    // En el Excel, el importe como se escribe aquí: «5,50 €» y no «5.5 €».
    const excel = await page.request.get("/c/demo/junta/exportar?que=cuotas");
    expect(await excel.text()).toContain(`${nombre} (5,50 €)`);
  } finally {
    // Un pago marcado apunta un ingreso en las cuentas: se borra la cuota ya, para no dejarlo a las pruebas de después.
    await servicio.from("cuotas").delete().eq("nombre", nombre);
  }
});

// Auditoría del 17/12/2026: en una ruta libre que hay que abrir, la primera hora después de salir decía «Pasa lista
// primero (arriba)» sin nada arriba (esas listas las pasa sola la base de datos a la hora).
test("en una ruta libre que hay que abrir, antes de que se pase la lista sola no manda a pasar lista", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: CLUB,
    titulo: `${TITULO_DE_PRUEBA} libre que se abre`,
    fecha: new Date(Date.now() + 86_400_000).toISOString(),
    punto_encuentro: "Venta de la prueba",
    oficial: false,
    abrir_obligatorio: true,
    creado_por: "10000000-0000-4000-8000-000000000004",
  }).select("id").single();
  expect(error, error?.message).toBeNull();
  try {
    const { error: e2 } = await servicio.from("asistencias").insert({ salida_id: salida!.id, usuario_id: "10000000-0000-4000-8000-000000000004", club_id: CLUB });
    expect(e2, e2?.message).toBeNull();
    // Apuntada mañana y luego echada atrás a hace 20 minutos: a una salida pasada no se apunta nadie.
    const { error: e3 } = await servicio.from("salidas").update({ fecha: new Date(Date.now() - 20 * 60_000).toISOString() }).eq("id", salida!.id);
    expect(e3, e3?.message).toBeNull();
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${salida!.id}`);
    await expect(page.getByRole("heading", { name: "Hacerla oficial" })).toBeVisible();
    await expect(page.getByText(/La lista se pasa sola una hora después de la salida/)).toBeVisible();
    await expect(page.getByText(/Pasa lista primero/)).toHaveCount(0);
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

// Auditoría del 17/12/2026: el día de la salida, «Prepara la salida» empujaba «Estoy aquí» hacia abajo.
test("el día de la salida, quien la lleva ve «Estoy aquí» antes que «Prepara la salida»", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const RUTA = "10000000-0000-4000-8000-000000000004";
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: CLUB,
    titulo: `${TITULO_DE_PRUEBA} llegar primero`,
    fecha: new Date(Date.now() + 60 * 60_000).toISOString(),
    punto_encuentro: "Venta de la prueba",
    encuentro_lat: 36.8381,
    encuentro_lon: -2.4597,
    creado_por: RUTA,
  }).select("id").single();
  expect(error, error?.message).toBeNull();
  try {
    const { error: e2 } = await servicio.from("asistencias").upsert({ salida_id: salida!.id, usuario_id: RUTA, club_id: CLUB });
    expect(e2, e2?.message).toBeNull();
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${salida!.id}`);
    const llegar = page.getByRole("region", { name: "Llegada al punto de encuentro" });
    const preparar = page.getByRole("region", { name: "Prepara la salida" });
    await expect(llegar).toBeVisible();
    await expect(preparar).toBeVisible();
    expect((await llegar.boundingBox())!.y).toBeLessThan((await preparar.boundingBox())!.y);
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

// Auditoría del 17/12/2026: un cargo o un nombre larguísimo sin espacios ensanchaba la junta, la lista y la ficha (y
// los botones «Dar de baja a …» y «Bloquear a …»). Se deja como estaba al final.
test("un cargo o un nombre larguísimo sin espacios no ensancha la pantalla", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  const LUCIA = "10000000-0000-4000-8000-000000000002";
  await servicio.from("miembros").update({ cargo: "Vicepresidentadelaasociacionmotociclistaculturalyrecreativa" }).eq("club_id", CLUB).eq("usuario_id", LUCIA);
  await servicio.from("perfiles").update({ nombre: `Lucía${"a".repeat(45)}` }).eq("id", LUCIA);
  try {
    await entrar(page, "presidente@demo.test");
    for (const pantalla of ["/c/demo/junta", "/c/demo/socios", `/c/demo/socios/${LUCIA}`]) {
      await page.goto(pantalla);
      await expect(page.getByText(/Vicepresidentadela/).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), pantalla).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
  } finally {
    await servicio.from("miembros").update({ cargo: "Secretaria" }).eq("club_id", CLUB).eq("usuario_id", LUCIA);
    await servicio.from("perfiles").update({ nombre: "Lucía Martín" }).eq("id", LUCIA);
  }
});

test("en ruta, «Pedir parada» avisa en las dudas de la salida sin ser una emergencia", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000e7";
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba de parada", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club" });
  expect(error).toBeNull();
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: "10000000-0000-4000-8000-000000000006" });
  try {
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${id}`);
    await page.getByRole("button", { name: "Pedir parada" }).click();
    // Sale en una hoja desde abajo, sin cambiar de pantalla.
    const hoja = page.getByRole("dialog", { name: "¿Por qué paramos?" });
    await expect(hoja).toBeVisible();
    await hoja.getByRole("button", { name: "Gasolina" }).click();
    await expect(page.getByRole("dialog", { name: "Parada pedida" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Sale en las dudas de la salida, como un mensaje suyo.
    // (el chat de dudas de una salida se refresca cada 15 s)
    await expect(page.getByRole("listitem").filter({ hasText: "Pido parada en cuanto se pueda: gasolina." })).toBeVisible({ timeout: 30_000 });
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("la junta: el Excel de cuotas sin simpatizantes y «La han leído» sin contar a quien la escribe", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Su propia cuota sin pagar: antes contaba con las que dejaba otra prueba, y si alguna fallaba antes ya no estaban.
  // La borra el `afterAll`, por el nombre.
  const { error } = await servicio.from("cuotas").insert({ club_id: "c0000000-0000-4000-8000-000000000001", nombre: `${TITULO_DE_PRUEBA} al grupo`, importe: 10 });
  expect(error).toBeNull();
  await entrar(page, "tesorero@demo.test");
  const excel = await page.request.get("/c/demo/junta/exportar?que=cuotas");
  expect(excel.status()).toBe(200);
  const csv = await excel.text();
  expect(csv).toContain("Elena Vargas");
  // Pepe Navarro es simpatizante: no paga cuota, como en la pantalla de cuotas.
  expect(csv).not.toContain("Pepe Navarro");
  // El importe de la cabecera, como se escribe aquí (0.89.65).
  expect(csv).toContain(`${TITULO_DE_PRUEBA} al grupo (10,00 €)`);

  // «Recordarlo a todos en el grupo»: un solo mensaje, sin teléfono (WhatsApp deja elegir el grupo) y sin nombres.
  await page.goto("/c/demo/cuotas");
  const alGrupo = page.locator("a[data-recordar-grupo]").first();
  await expect(alGrupo).toBeVisible();
  const enlace = await alGrupo.getAttribute("href");
  expect(enlace).toMatch(/^https:\/\/wa\.me\/\?text=/);
  const texto = decodeURIComponent(enlace!.split("text=")[1] ?? "");
  expect(texto).toMatch(/Faltan? \d+ por pagar \(de \d+\)/);
  expect(texto).not.toContain("Elena Vargas");

  // Una noticia del tesorero: «La han leído 0 de N», sin contarle a él.
  const { count } = await servicio
    .from("miembros")
    .select("usuario_id", { count: "exact", head: true })
    .eq("club_id", "c0000000-0000-4000-8000-000000000001")
    .eq("activo", true)
    .neq("rol", "simpatizante");
  const titulo = `Aviso del tesorero ${Date.now()}`;
  await page.goto("/c/demo/junta");
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Texto").fill("Recordad la cuota.");
  await page.getByRole("button", { name: /Publicar/ }).first().click();
  await expect(page.getByText(/Noticia publicada/)).toBeVisible();
  try {
    await page.goto("/c/demo/inicio");
    await page.getByRole("link", { name: new RegExp(titulo) }).first().click();
    await expect(page.getByText(`La han leído 0 de ${count! - 1}`)).toBeVisible();
  } finally {
    await servicio.from("noticias").delete().eq("titulo", titulo);
  }
});

test("una salida con inscripción llena tiene lista de espera, y al quitarse una inscripción se avisa", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Una comida de 2 plazas con inscripción, llena por alguien de fuera con un acompañante.
  const { data: salida, error } = await servicio.from("salidas").insert({
    club_id: "c0000000-0000-4000-8000-000000000001",
    titulo: `${TITULO_DE_PRUEBA} comida con espera`,
    fecha: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    punto_encuentro: "El bar",
    plazas: 2,
    abierta: true,
    creado_por: "10000000-0000-4000-8000-000000000004",
    inscripcion: true,
  }).select("id").single();
  expect(error).toBeNull();
  await servicio.rpc("inscribirse", {
    p_salida: salida!.id, p_nombre: "Ana de fuera", p_telefono: "600111222", p_email: null, p_moto: null,
    p_club_de_origen: null, p_talla: null, p_comida: null, p_acompanantes: 1, p_nota: null,
  });
  try {
    await entrar(page, "socio2@demo.test");
    await page.goto(`/c/demo/salidas/${salida!.id}`);
    await expect(page.getByText("Está completa.")).toBeVisible();
    await page.getByRole("button", { name: "Avísame si queda sitio" }).click();
    await expect(page.getByText(/Estás en la lista de espera/)).toBeVisible();

    // Ana se va: a Javi le sale en la campana que ha quedado sitio.
    await servicio.from("inscripciones").delete().eq("salida_id", salida!.id);
    await page.goto("/c/demo/avisos");
    await expect(page.getByText(new RegExp(`${TITULO_DE_PRUEBA} comida con espera`)).first()).toBeVisible();
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

test("cómo se ve: claro u oscuro a mano en Perfil, que se queda aunque el móvil diga otra cosa", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await entrar(page, "socio2@demo.test");
  const claro = () => page.evaluate(() => document.documentElement.hasAttribute("data-claro"));
  expect(await claro()).toBe(false);

  await page.goto("/c/demo/perfil");
  await page.getByRole("radio", { name: /^Claro/ }).click();
  expect(await claro()).toBe(true);
  // Se queda al cambiar de pantalla, aunque el móvil siga en oscuro.
  await page.goto("/c/demo/inicio");
  expect(await claro()).toBe(true);

  // Al volver a Perfil sale marcado «Claro» (no «Como el móvil»), y «Como el móvil» dice cómo está ahora el móvil.
  await page.goto("/c/demo/perfil");
  await expect(page.getByRole("radio", { name: /^Claro/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radio", { name: /^Como el móvil/ })).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("radio", { name: /^Como el móvil/ })).toContainText("Tu móvil está ahora en oscuro");
  // Elegir otro lo cambia al momento (desde la nueva cara, 5/12/2026, el botón de la luna ya no está en la cabecera del
  // móvil: tema y ayuda viven en Perfil).
  await page.getByRole("radio", { name: /^Oscuro/ }).click();
  await expect(page.getByRole("radio", { name: /^Oscuro/ })).toHaveAttribute("aria-checked", "true");
  expect(await claro()).toBe(false);

  // «Como el móvil» vuelve a seguirlo, también si cambia con la app abierta.
  await page.getByRole("radio", { name: /^Como el móvil/ }).click();
  expect(await claro()).toBe(false);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(claro).toBe(true);
  await expect(page.getByRole("radio", { name: /^Como el móvil/ })).toContainText("Tu móvil está ahora en claro");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(claro).toBe(false);
});

// Accesibilidad (socios de 45-65 años): en las pantallas que más se usan, que todo se lea (contraste) y que cada botón,
// enlace y campo tenga nombre. Solo lo grave hace fallar; se mira en los dos temas, oscuro y claro.
test("accesibilidad: entrar, inicio, salidas, una salida, perfil y la web del club se leen y todo tiene nombre", async ({ page }) => {
  test.setTimeout(90_000);
  const REGLAS = ["color-contrast", "button-name", "link-name", "label", "input-button-name", "select-name", "image-alt", "aria-input-field-name"];
  const revisar = async (pantalla: string) => {
    // Esperar a que acaben las animaciones de entrada (con el texto a medio aparecer, el contraste sale mal).
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => null)),
      ),
    );
    const r = await new AxeBuilder({ page }).withRules(REGLAS).analyze();
    const graves = r.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${pantalla} · ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
    expect(graves, graves.join("\n")).toEqual([]);
  };
  for (const tema of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto("/c/demo");
    await revisar(`web del club (${tema})`);
    await page.goto("/entrar");
    await revisar(`entrar (${tema})`);
    if (tema === "dark") await entrar(page, "socio@demo.test");
    await page.goto("/c/demo/inicio");
    await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
    await revisar(`inicio (${tema})`);
    await page.goto("/c/demo/salidas");
    await revisar(`salidas (${tema})`);
    await page.goto("/c/demo/salidas/30000000-0000-4000-8000-000000000001");
    await revisar(`una salida (${tema})`);
    await page.goto("/c/demo/perfil");
    await revisar(`perfil (${tema})`);
    await page.goto("/c/demo/perfil/cuenta");
    await revisar(`tu cuenta (${tema})`);
  }
});

// Lo mismo en las pantallas de la junta, el chat, el Ranking (sus tres pestañas y los logros) y la administración.
test("accesibilidad: junta, chat, Ranking y administración se leen y todo tiene nombre", async ({ page }) => {
  test.setTimeout(180_000);
  const REGLAS = ["color-contrast", "button-name", "link-name", "label", "input-button-name", "select-name", "image-alt", "aria-input-field-name"];
  const revisar = async (pantalla: string) => {
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => null)),
      ),
    );
    const r = await new AxeBuilder({ page }).withRules(REGLAS).analyze();
    const graves = r.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => `${pantalla} · ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
    expect(graves, graves.join("\n")).toEqual([]);
  };
  await entrar(page, "junta@demo.test");
  for (const tema of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await page.goto("/c/demo/junta");
    await revisar(`junta (${tema})`);
    await page.goto("/c/demo/chat");
    await expect(page.getByRole("textbox").first()).toBeVisible();
    await revisar(`chat (${tema})`);
    await page.goto("/c/demo/ranking");
    await revisar(`Ranking, Tú (${tema})`);
    for (const pestana of ["Clasificación", "Reglas"]) {
      await page.getByRole("tab", { name: new RegExp(pestana) }).click();
      await revisar(`Ranking, ${pestana} (${tema})`);
    }
    await page.goto("/c/demo/logros");
    await revisar(`logros (${tema})`);
  }
  // A la administración, con la sesión limpia (más rápido y seguro que «Salir» en un servidor cargado).
  await page.context().clearCookies();
  await entrarComoAdmin(page);
  for (const tema of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    for (const ruta of ["/admin", "/admin/clubes", "/admin/salud", "/admin/avisos"]) {
      await page.goto(ruta);
      await revisar(`${ruta} (${tema})`);
    }
  }
});

test("la junta retira la foto de otra moto de alguien desde su ficha", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const JAVI = "10000000-0000-4000-8000-000000000007";
  const { data: moto } = await servicio
    .from("motos")
    .insert({ usuario_id: JAVI, nombre: "Moto de la prueba de moderar", tipo: "trail", foto_ruta: `u/${JAVI}/prueba-moderar.webp` })
    .select("id")
    .single();
  try {
    await entrar(page, "junta@demo.test");
    await page.goto(`/c/demo/socios/${JAVI}`);
    const tarjeta = page.getByRole("listitem").filter({ hasText: "Moto de la prueba de moderar" });
    await tarjeta.getByRole("button", { name: "Retirar la foto" }).click();
    // La foto se va (y con ella su botón); la moto sigue en la ficha.
    await expect(tarjeta.getByRole("button", { name: "Retirar la foto" })).toHaveCount(0);
    await expect(tarjeta).toBeVisible();
    await expect
      .poll(async () => (await servicio.from("motos").select("foto_ruta").eq("id", moto!.id).single()).data?.foto_ruta ?? null)
      .toBeNull();
  } finally {
    await servicio.from("motos").delete().eq("id", moto!.id);
  }
});

test("en claro, los avisos en ámbar se leen sobre papel; y /clubes sin resultados habla de clubes y grupos", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/junta/radio");
  await page.getByRole("tab", { name: /BT Talk/ }).click();
  const aviso = page.getByText("Saldrá aquí cuando alguien marque «Tengo BT Talk»");
  await expect(aviso).toBeVisible();
  // Ámbar oscuro (#92400e) en claro; en oscuro, el ámbar claro de siempre.
  expect(await aviso.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(146, 64, 14)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => aviso.evaluate((el) => getComputedStyle(el).color)).not.toBe("rgb(146, 64, 14)");

  await page.goto("/clubes");
  await page.getByRole("searchbox", { name: "Buscar club" }).fill("zzzz");
  await expect(page.getByText("No hay ningún club ni grupo con esos filtros.")).toBeVisible();
});

test("la página de «no existe» de dentro de un club respeta el tema claro", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/comercios/00000000-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading", { name: "Por aquí no hay carretera" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-claro"))).toBe(true);
});

test("el botón de arriba cambia de claro a oscuro de un toque", async ({ page }) => {
  // En el ordenador el botón sigue arriba, en el menú de la izquierda; en el móvil, desde la nueva cara (5/12/2026),
  // claro u oscuro está en Perfil (lo mira «cómo se ve: claro u oscuro a mano en Perfil»).
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await entrar(page, "socio2@demo.test");
  const claro = () => page.evaluate(() => document.documentElement.hasAttribute("data-claro"));
  expect(await claro()).toBe(false);
  await page.getByRole("button", { name: "Pasar a claro" }).click();
  await expect.poll(claro).toBe(true);
  await page.getByRole("button", { name: "Pasar a oscuro" }).click();
  await expect.poll(claro).toBe(false);
  // Lo deja como «Como el móvil», para no cambiar las demás pruebas.
  await page.goto("/c/demo/perfil");
  await page.getByRole("radio", { name: /^Como el móvil/ }).click();
});

test("una socia elige que la nombren en femenino y su papel sale como «Socia»", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/perfil");
  await page.getByText("Femenino", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado").or(page.getByText("Guardado"))).toBeVisible();
  await page.goto("/c/demo/perfil");
  await expect(page.locator('main [data-slot="badge"]').first()).toHaveText("Socia");
  // Y lo deja como estaba.
  await page.goto("/c/demo/perfil");
  await page.getByText("Me da igual", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(page.getByText("Perfil guardado").or(page.getByText("Guardado"))).toBeVisible();
});

test("un club privado solo lo ven los de dentro: desde fuera, solo el nombre", async ({ page, browser, request }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    // Mientras es público, sale en el mapa del sitio para los buscadores.
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/c/ejemplo-norte</loc>");
    // Quien lo preside lo hace privado desde «Web del club».
    await sinTutorial(page);
    await page.goto("/entrar?club=ejemplo-norte");
    await page.getByLabel("Email").fill("presidente@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    await page.goto("/c/ejemplo-norte/junta/web");
    await page.getByText("Club privado", { exact: true }).click();
    await page.getByRole("button", { name: "Guardar la web del club" }).click();
    await expect(page.getByRole("status").first()).toBeVisible();

    // Ella sigue viendo su web, con el aviso de que es privada y sin «Quiero unirme».
    await page.goto("/c/ejemplo-norte");
    await expect(page.getByText(/esta página solo la veis quienes sois de dentro/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Quiero unirme" })).toHaveCount(0);

    // Desde fuera: solo el nombre y que hace falta invitación; ni en la lista de clubes ni en las rutas abiertas.
    const fuera = await browser.newPage();
    await fuera.goto("/c/ejemplo-norte");
    await expect(fuera.getByText("Este club es privado: solo lo ven quienes son de él.")).toBeVisible();
    await expect(fuera.getByText("Ruta de la costa norte")).toHaveCount(0);
    await fuera.goto("/clubes");
    await expect(fuera.getByText("Moto Club Cabo Mayor")).toHaveCount(0);
    await fuera.goto("/rutas");
    await expect(fuera.getByText("Ruta de la costa norte")).toHaveCount(0);
    await fuera.close();
    // Y sale del mapa del sitio al momento, no una hora después (auditoría del 12/12/2026).
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/c/ejemplo-norte");
  } finally {
    await servicio.from("clubes").update({ privado: false, en_liga: true }).eq("slug", "ejemplo-norte");
  }
});

test("la portada dice arriba lo que cuesta y dónde ir sin grupo, y se mide hasta dónde se baja y quién empieza a crear el suyo", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const desde = new Date().toISOString();
  await page.addInitScript(() => window.localStorage.setItem("jauria:medir-en-local", "1"));
  await page.goto("/");
  const inicio = page.locator('[data-parte="inicio"]');
  await expect(inicio.getByText(/gratis siempre/)).toBeVisible();
  await expect(inicio.getByRole("link", { name: "Mira las rutas abiertas a todos" })).toHaveAttribute("href", "/rutas");
  // En el móvil, lo de la carretera sale resumido y el resto con un toque, en la misma pantalla.
  await expect(page.getByText("Dónde repostar", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Ver el resto (6 cosas más)" }).click();
  await expect(page.getByText("Dónde repostar", { exact: true })).toBeVisible();

  // Baja hasta los precios y abre «Crea tu club o grupo»: viene puesto el grupo, y desde «Motoclubs», el club.
  await page.locator("#precios").scrollIntoViewIfNeeded();
  await page.locator('a[href="/crear?tipo=club"]').click();
  await expect(page.getByRole("radio", { name: /Un motoclub/ })).toBeChecked();
  await page.goto("/crear");
  await expect(page.getByRole("radio", { name: /Un grupo de amigos/ })).toBeChecked();
  await page.getByLabel("Nombre del club o grupo").pressSequentially("Los de prueba");
  const apuntado = async () => {
    const { data } = await servicio.from("metricas").select("nombre, detalle").is("usuario_id", null).in("nombre", ["portada_hasta", "crear_empieza"]).gte("creado_en", desde);
    return (data ?? []) as { nombre: string; detalle: string | null }[];
  };
  await expect.poll(async () => (await apuntado()).map((m) => m.nombre).sort(), { timeout: 20_000 }).toEqual(["crear_empieza", "portada_hasta"]);
  const todo = await apuntado();
  expect(todo.find((m) => m.nombre === "portada_hasta")!.detalle).toMatch(/^\d+ de 11 · (precios|preguntas)$/);
  // Que empieza, nunca lo que escribe.
  expect(todo.find((m) => m.nombre === "crear_empieza")!.detalle).toBeNull();
});

test("al crear un club, el pueblo escrito entero vale sin tocar la lista, y si hay varios se dice", async ({ page }) => {
  await page.goto("/crear");
  // Nombres oficiales de dos partes: salen en la lista aunque en los datos vengan del revés.
  const pueblo = page.getByRole("combobox");
  await pueblo.fill("Vitoria-Gas");
  await expect(page.getByRole("option", { name: /Vitoria · Álava/ })).toBeVisible();
  // Como lo escribe la gente: con su provincia, sin artículo, en castellano, junto o separado, o con una letra mal.
  for (const [escrito, sale] of [
    ["Vera, Almería", "Vera · Almería"],
    ["hospitalet", "L'Hospitalet de Llobregat · Barcelona"],
    ["la coruña", "A Coruña · A Coruña"],
    ["Gerona", "Girona · Girona"],
    ["Santa Fe", "Santafé · Granada"],
    ["Roqetas de Mar", "Roquetas de Mar · Almería"],
  ] as const) {
    await pueblo.fill(escrito);
    await expect(page.getByRole("option", { name: sale, exact: true })).toBeVisible();
  }
  // Escrito a mano y sin tocar la lista: el servidor sabe cuál es si solo hay uno, y si no, lo dice con su nombre.
  await pueblo.fill("Santa Cruz");
  await page.getByLabel("Nombre del club o grupo").fill("Prueba del pueblo");
  await page.getByLabel("Tu nombre").fill("Prueba");
  await page.getByLabel("Tu email").fill("no-es-un-correo@demo");
  await page.getByRole("button", { name: "Quiero Jauría para los míos" }).click();
  await expect(page.getByText(/No sabemos cuál es «Santa Cruz»/)).toBeVisible();
  // Con uno que no tiene duda pasa de ahí (y se queda en el email, puesto mal a propósito para no crear nada).
  await pueblo.fill("Roquetas");
  await page.getByRole("button", { name: "Quiero Jauría para los míos" }).click();
  await expect(page.getByText("Ese email no parece bien escrito.")).toBeVisible();
});

test("un grupo se crea desde «Crea tu club» al confirmar el correo, nace privado y la administración lo da por bueno", async ({ page, browser }) => {
  const NOMBRE = `Los del Puerto ${Date.now() % 100000}`;
  const EMAIL = `quique-${Date.now()}${DOMINIO_INVITADO}`;
  const BUZON = "http://127.0.0.1:56324/api/v1";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const asuntos = async () =>
    ((await (await fetch(`${BUZON}/messages?limit=50`)).json()) as { messages: { ID: string; Subject: string; To: { Address: string }[] }[] }).messages;
  const pedirlo = async () => {
    await page.goto("/crear");
    await expect(page.getByRole("heading", { name: /Crea tu club/i })).toBeVisible();
    // Sin plazos que no dependen de la app.
    await expect(page.getByText(/menos de un día/)).toHaveCount(0);
    await page.getByText("Un grupo de amigos").click();
    await page.getByLabel("Nombre del club o grupo").fill(NOMBRE);
    // El pueblo, de la lista de pueblos y ciudades de verdad.
    await page.getByLabel("Pueblo o ciudad").fill("Garru");
    await page.getByRole("option", { name: "Garrucha · Almería" }).click();
    await page.getByLabel("Tu nombre").fill("Quique Prueba");
    await page.getByLabel("Tu email").fill(EMAIL);
    await page.getByRole("button", { name: "Quiero Jauría para los míos" }).click();
  };
  const paraQuique = async () => (await asuntos()).filter((m) => m.To.some((t) => t.Address === EMAIL)).map((m) => m.Subject).reverse();
  await pedirlo();

  // Hasta confirmar el correo no se crea nada (migración 142).
  await expect(page.getByText(`Te hemos mandado un correo a ${EMAIL}`)).toBeVisible();
  expect((await servicio.from("clubes").select("id").eq("nombre", NOMBRE)).data).toHaveLength(0);
  let enlace = "";
  await expect(async () => {
    const m = (await asuntos()).find((x) => x.Subject.includes(`Confirma tu correo para crear ${NOMBRE}`));
    expect(m).toBeTruthy();
    const html = ((await (await fetch(`${BUZON}/message/${m!.ID}`)).json()) as { HTML: string }).HTML;
    enlace = /href="([^"]*\/crear\/confirmar\/[0-9a-f]{48})"/.exec(html)![1]!;
  }).toPass({ timeout: 20_000 });
  // Si lo vuelve a pedir (no ve el correo, toca dos veces…), no sale otra petición ni otro correo igual.
  await pedirlo();
  await expect(page.getByText(`Ya te lo hemos mandado a ${EMAIL}`)).toBeVisible();
  expect((await servicio.from("peticiones_alta").select("id").eq("contacto_email", EMAIL)).data).toHaveLength(1);
  await page.goto(new URL(enlace).pathname);
  await page.getByRole("button", { name: "Crear mi grupo y entrar" }).click();

  // A su invitación de quien lo lleva, con su email ya puesto.
  await expect(page).toHaveURL(/\/c\/los-del-puerto-\d+\/unirse\/[0-9a-f]+\?email=/);
  const slug = /\/c\/([a-z0-9-]+)\/unirse/.exec(page.url())![1]!;
  const { data: club } = await servicio.from("clubes").select("id, tipo, localidad, provincia, sede_lat, privado, revisado").eq("slug", slug).single();
  const clubId = (club as { id: string }).id;
  const otra = await browser.newContext();
  try {
    // Nace privado y sin revisar: no sale en la lista de clubes.
    expect(club).toMatchObject({ tipo: "grupo", localidad: "Garrucha", provincia: "Almería", privado: true, revisado: false });
    // Sale en el mapa en su pueblo (luego lo afinan).
    expect(Math.round((club as { sede_lat: number }).sede_lat)).toBe(37);
    // Es su último paso, no una invitación: solo le falta la contraseña (sin pedirle la moto).
    await expect(page.getByText("Último paso para entrar en")).toBeVisible();
    // Pegada en WhatsApp, una invitación personal dice de qué grupo es, nunca de quién.
    const previa = await (await page.request.get(new URL(page.url()).pathname, { headers: { "user-agent": "WhatsApp/2.24" } })).text();
    expect(previa).toContain(`<meta property="og:title" content="Te invitan a ${NOMBRE}"`);
    for (const m of previa.match(/<meta [^>]*>|<title>[^<]*/g)!) expect(m).not.toMatch(/quique|@prueba/i);
    // Sin el papel con género («como Presidente») antes de que diga cómo quiere que lo nombren.
    await expect(page.getByText("Lo llevas tú.")).toBeVisible();
    await expect(page.getByText("Presidente", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Tu moto (opcional)")).toHaveCount(0);
    await expect(page.getByLabel("Email")).toHaveValue(EMAIL);
    await page.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
    await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
    await expect(page).toHaveURL(/\/inicio$/);
    // Sabe que está pendiente de revisar y que mientras tanto puede usarlo todo; lo primero, meter a su gente.
    await expect(page.getByText("Pendiente de revisar")).toBeVisible();
    await expect(page.getByRole("region", { name: "Pon en marcha tu grupo" }).getByRole("link").first()).toContainText("Mete a tu gente");
    // Su correo ya está confirmado (tocó el botón): solo le llegan el de confirmar y la bienvenida, uno de cada.
    await expect(async () => {
      expect(await paraQuique()).toEqual([`Confirma tu correo para crear ${NOMBRE}`, expect.stringContaining(`bienvenida a ${NOMBRE}`)]);
    }).toPass({ timeout: 20_000 });

    // Quien lo lleva no puede hacerlo público por su cuenta.
    await page.goto(`/c/${slug}/junta/web`);
    await expect(page.getByText(/De momento es privado/)).toBeVisible();

    // A la administración le llega que hay un grupo nuevo.
    await expect(async () => {
      expect((await asuntos()).some((m) => m.Subject.includes(`Grupo nuevo en Jauría: ${NOMBRE}`))).toBe(true);
    }).toPass({ timeout: 20_000 });
    // Y a la administración, uno solo (no otro de «ya tiene quien lo lleve»).
    expect((await asuntos()).filter((m) => m.Subject.includes(NOMBRE) && m.To.some((t) => t.Address !== EMAIL))).toHaveLength(1);
    const admin = await otra.newPage();
    await entrarComoAdmin(admin);
    // En la portada de la administración, arriba: lo que espera revisión.
    await admin.goto("/admin");
    await admin.getByRole("region", { name: /Por revisar/ }).getByRole("link", { name: new RegExp(NOMBRE) }).click();
    await expect(admin).toHaveURL(new RegExp(`/admin/clubes/${clubId}$`));
    await expect(admin.getByText("Quique Prueba")).toBeVisible();
    await expect(admin.getByRole("heading", { name: "Sin revisar" })).toBeVisible();
    await admin.getByRole("button", { name: "Está bien: hacerlo público" }).click();
    // Revisado: el aviso se va.
    await expect(admin.getByRole("heading", { name: "Sin revisar" })).toHaveCount(0);
    const { data: despues } = await servicio.from("clubes").select("privado, revisado").eq("id", clubId).single();
    expect(despues).toMatchObject({ privado: false, revisado: true });
    // Y a quien lo creó se le dice: por su chat (con aviso al móvil) y por correo; el aviso de «pendiente» se va.
    await expect(async () => {
      expect(await paraQuique()).toContainEqual(`${NOMBRE} ya está revisado ✅`);
    }).toPass({ timeout: 20_000 });
    await page.goto(`/c/${slug}/chat`);
    await expect(page.getByText(/Hemos revisado .* y está todo bien/)).toBeVisible();
    await page.goto(`/c/${slug}/inicio`);
    await expect(page.getByRole("heading", { name: /Hola/ })).toBeVisible();
    await expect(page.getByText("Pendiente de revisar")).toHaveCount(0);

    // Lo primero, quedar: con el día y el sitio sale la primera salida y el mensaje para el grupo de WhatsApp.
    await expect(page.getByRole("button", { name: "Mes siguiente" })).toBeHidden();
    await page.getByRole("button", { name: "Otro día" }).click();
    await expect(page.getByRole("button", { name: "Mes siguiente" })).toBeVisible();
    // Con «¿Cuándo salís?» delante, no se ofrece crear la misma salida otra vez más abajo.
    await expect(page.getByRole("link", { name: /Crear la próxima salida/ })).toHaveCount(0);
    await page.getByLabel("Dónde quedáis").fill("Gasolinera del puerto");
    // Sin elegir día se dice en la pantalla (antes, solo un globo del navegador en un campo que no se ve).
    await page.getByRole("button", { name: "Crear la salida y avisar" }).click();
    await expect(page.getByText("Falta el día: tócalo aquí debajo")).toBeInViewport();
    await page.getByRole("button", { name: /^Mañana/ }).click();
    await expect(page.getByText(/Falta el día/)).toHaveCount(0);
    await page.getByRole("button", { name: "Crear la salida y avisar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Primera salida" })).toBeVisible();
    const avisa = page.getByRole("region", { name: "Avisa a tu gente" });
    // A la vista sin bajar: es lo que toca ahora.
    await expect(avisa.getByRole("heading", { name: "Avisa a tu gente" })).toBeInViewport();
    const mensaje = new URL((await avisa.getByRole("link", { name: "Enviar por WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!;
    expect(mensaje).toContain("Gasolinera del puerto");
    const paraEntrar = new URL(/https?:\/\/\S+$/.exec(mensaje)![0]);
    expect(paraEntrar.pathname + paraEntrar.search).toMatch(new RegExp(`^/c/${slug}/entra/[0-9a-f]{64}\\?salida=[0-9a-f-]{36}$`));
    const suSalida = new RegExp(`/c/${slug}/salidas/${paraEntrar.searchParams.get("salida")}$`);

    // Lo que enseña WhatsApp al pegarlo: el grupo y la salida, con su imagen; nada de «Únete» a secas.
    // Sin sesión, como lo pide WhatsApp (con la de quien lo lleva, iría derecho a la salida).
    const vista = await (await fetch(new URL(paraEntrar.pathname + paraEntrar.search, page.url()), { headers: { "user-agent": "WhatsApp/2.24" } })).text();
    expect(vista).toContain(`<meta property="og:title" content="Únete a ${NOMBRE}"`);
    expect(vista).toMatch(/<meta property="og:description" content="Próxima salida: Primera salida, [a-záé]+, [^"]*Sin instalar nada\."/);
    const suImagen = /<meta property="og:image" content="([^"]+)"/.exec(vista)![1]!;
    expect(suImagen).toContain("/entra/");
    expect((await page.request.get(suImagen)).headers()["content-type"]).toContain("image/png");

    // Un amigo sin cuenta abre el mensaje, se la crea y llega a esa salida, donde se apunta.
    const deFuera = await browser.newContext();
    const amigo = await deFuera.newPage();
    await sinTutorial(amigo);
    await amigo.goto(paraEntrar.pathname + paraEntrar.search);
    // Primero dice «Voy» con solo su nombre (migración 181); quien lo lleva le ve y puede echarse atrás.
    const suya = amigo.getByRole("region", { name: "La salida" });
    await expect(suya).toContainText("Primera salida");
    await expect(amigo.locator("body")).not.toContainText("Gasolinera del puerto");
    await suya.getByLabel("¿Cómo te llaman?").fill("Paco el del bar");
    await suya.getByRole("button", { name: "Voy", exact: true }).click();
    await expect(suya).toContainText("Vas, Paco el del bar");
    await suya.getByRole("button", { name: "Ya no voy" }).click();
    await suya.getByLabel("¿Cómo te llaman?").fill("Paco el del bar");
    await suya.getByRole("button", { name: "Voy", exact: true }).click();
    await expect(suya).toContainText("Vas, Paco el del bar");
    await amigo.reload();
    await expect(suya).toContainText("Ya van 2");
    // Sin cuenta no se le avisa de nada: se lo recuerda su calendario, con el enlace y sin el sitio (26/12/2026).
    const alCalendario = await suya.getByRole("link", { name: "Añadir a mi calendario" }).getAttribute("href");
    const cita = await amigo.request.get(alCalendario!);
    expect(cita.headers()["content-type"]).toContain("text/calendar");
    const ics = (await cita.text()).replace(/\r\n /g, "");
    expect(ics).toContain(`SUMMARY:Primera salida · ${NOMBRE}`);
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics).toContain(paraEntrar.pathname + paraEntrar.search);
    expect(ics).not.toMatch(/Gasolinera|LOCATION|Paco/);
    // Solo quien dijo «Voy»: con el enlace a secas, no.
    expect((await fetch(new URL(alCalendario!, page.url()))).status).toBe(404);
    await page.goto(`/c/${slug}/avisos`);
    await expect(page.getByText("1 persona más va, sin cuenta")).toBeVisible();
    await page.goto(`/c/${slug}/inicio`);
    await expect(page.getByText("Y va 1 más sin cuenta")).toBeVisible();
    await page.goto(`/c/${slug}/salidas/${paraEntrar.searchParams.get("salida")}`);
    await expect(page.getByText("Y 1 más sin cuenta: Paco el del bar")).toBeVisible();
    await expect(page.locator("#quien-va").getByRole("button", { name: "Quitar" })).toBeVisible();
    // Con gente sin cuenta tampoco se borra a la primera: antes, cancelarla.
    await page.goto(`/c/${slug}/salidas/${paraEntrar.searchParams.get("salida")}/editar`);
    await page.locator('input[name="seguro"]').last().check();
    await page.getByRole("button", { name: /Borrar/ }).last().click();
    await expect(page.getByText("Hay gente apuntada: cancélala primero")).toBeVisible();
    // Quien lo lleva cierra la entrada: él sigue viendo que va; y con la salida quitada del enlace, se dice.
    await servicio.from("enlaces_entrada").update({ activo: false }).eq("token", paraEntrar.pathname.split("/").pop()!);
    await amigo.reload();
    await expect(amigo.getByText("Este enlace ya no sirve")).toBeVisible();
    await expect(suya).toContainText("confirma con quien organiza");
    await servicio.from("enlaces_entrada").update({ activo: true }).eq("token", paraEntrar.pathname.split("/").pop()!);
    await amigo.goto(`${paraEntrar.pathname}?salida=00000000-0000-4000-8000-000000000000`);
    await expect(amigo.getByText("La salida de este enlace ya no está")).toBeVisible();
    await amigo.goto(paraEntrar.pathname + paraEntrar.search);
    // Y al crearse la cuenta pasa a apuntado solo, sin repetirse.
    await amigo.getByLabel("Nombre y apellidos").fill("Amigo del Puerto");
    await amigo.getByLabel("Email").fill(`amigo-${Date.now()}${DOMINIO_INVITADO}`);
    await amigo.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
    await amigo.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
    await expect(amigo).toHaveURL(suSalida);
    expect((await servicio.from("van_sin_cuenta").select("id").eq("salida_id", paraEntrar.searchParams.get("salida")!)).data).toHaveLength(0);
    await expect(async () => {
      const { count } = await servicio.from("asistencias").select("usuario_id", { count: "exact", head: true }).eq("salida_id", paraEntrar.searchParams.get("salida")!);
      expect(count).toBe(2);
    }).toPass({ timeout: 10_000 });
    // A quien ya está dentro, el mismo enlace le lleva derecho a la salida; y él no ve el de meter gente.
    await amigo.goto(paraEntrar.pathname + paraEntrar.search);
    await expect(amigo).toHaveURL(suSalida);
    await expect(amigo.getByRole("region", { name: "Avisa a tu gente" })).toHaveCount(0);
    await deFuera.close();
    // Con la salida creada, en el inicio ya no se pregunta cuándo salís.
    await page.goto(`/c/${slug}/inicio`);
    await expect(page.getByRole("region", { name: "Pon en marcha tu grupo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "¿Cuándo salís?" })).toHaveCount(0);

    // El mensaje se queda en WhatsApp: con la salida ya pasada, quien entra nuevo va al inicio y quien ya está dentro,
    // a verla; con la salida borrada, los dos al inicio (daba «Por aquí no hay carretera»). Auditoría del 24/12/2026.
    const idSalida = paraEntrar.searchParams.get("salida")!;
    const entraNuevo = async (quien: string) => {
      const contexto = await browser.newContext();
      const nuevo = await contexto.newPage();
      await sinTutorial(nuevo);
      await nuevo.goto(paraEntrar.pathname + paraEntrar.search);
      await nuevo.getByLabel("Nombre y apellidos").fill(quien);
      await nuevo.getByLabel("Email").fill(`tarde-${Date.now()}${DOMINIO_INVITADO}`);
      await nuevo.getByLabel("Contraseña").fill("Clave-de-recorrido-2026");
      await nuevo.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
      await expect(nuevo).toHaveURL(new RegExp(`/c/${slug}/inicio$`));
      await contexto.close();
    };
    expect((await servicio.from("salidas").update({ fecha: new Date(Date.now() - 3 * 86_400_000).toISOString() }).eq("id", idSalida)).error).toBeNull();
    await entraNuevo("Llega Tarde");
    await page.goto(paraEntrar.pathname + paraEntrar.search);
    await expect(page).toHaveURL(suSalida);
    expect((await servicio.from("salidas").delete().eq("id", idSalida)).error).toBeNull();
    await entraNuevo("Llega Muy Tarde");
    await page.goto(paraEntrar.pathname + paraEntrar.search);
    await expect(page).toHaveURL(new RegExp(`/c/${slug}/inicio$`));
  } finally {
    await servicio.from("clubes").delete().eq("id", clubId);
    await otra.close();
  }
});

test("el día antes, «Antes de salir» avisa de la ITV vencida y recuerda lo marcado", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const elena = "10000000-0000-4000-8000-000000000006";
  const id = "30000000-0000-4000-8000-0000000000ea";
  const vieja = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
  const limpiar = async () => {
    await servicio.from("salidas").delete().eq("id", id);
    await servicio.from("taller_fechas").delete().eq("usuario_id", elena).eq("tipo", "itv").eq("vence", vieja);
  };
  await limpiar();
  const { data: moto } = await servicio.from("motos").select("id").eq("usuario_id", elena).limit(1).single();
  await servicio.from("taller_fechas").insert({ usuario_id: elena, moto_id: moto!.id, tipo: "itv", vence: vieja });
  await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba antes de salir", fecha: new Date(Date.now() + 20 * 3_600_000).toISOString(), punto_encuentro: "Local del club", llevar: "Bocadillo" });
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: elena });
  try {
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${id}`);
    const lista = page.getByRole("region", { name: "Antes de salir" });
    await expect(lista.getByText(/ojo con la ITV/)).toBeVisible();
    await expect(lista.getByText("Bocadillo")).toBeVisible();
    await lista.getByText("Ruedas", { exact: true }).click();
    await page.reload();
    await expect(page.getByRole("region", { name: "Antes de salir" }).getByRole("checkbox", { name: /Ruedas/ })).toBeChecked();
  } finally {
    await limpiar();
  }
});

test("el carné avisa en Mi taller y la asistencia del seguro sale en «Tengo un problema en ruta»", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const elena = "10000000-0000-4000-8000-000000000006";
  const id = "30000000-0000-4000-8000-0000000000e9";
  const limpiar = async () => {
    await servicio.from("salidas").delete().eq("id", id);
    await servicio.from("taller_fechas").delete().eq("usuario_id", elena).in("tipo", ["carne", "seguro"]);
    await servicio.from("taller_papeles").delete().eq("usuario_id", elena);
  };
  await limpiar();
  const { data: moto } = await servicio.from("motos").select("id").eq("usuario_id", elena).limit(1).single();
  await servicio.from("taller_fechas").insert({ usuario_id: elena, moto_id: moto!.id, tipo: "seguro", titulo: "Mutua", vence: "2030-01-01", telefono: "900 555 010" });
  // Su póliza guardada en Mi taller (v0.89.38): sale a mano para enseñarla (aquí solo el registro; el fichero no hace falta).
  const { data: poliza, error: errorPoliza } = await servicio
    .from("taller_papeles")
    .insert({ moto_id: moto!.id, clase: "seguro", ruta: `u/${elena}/p.prueba-a-mano.pdf`, nombre_fichero: "poliza.pdf", tipo: "application/pdf", bytes: 10 })
    .select("id")
    .single();
  expect(errorPoliza).toBeNull();
  await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba de asistencia", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club" });
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: elena });
  try {
    await entrar(page, "socio@demo.test");
    await page.goto("/c/demo/taller");
    await page.getByRole("button", { name: "Poner cuándo caduca" }).click();
    const hoja = page.getByRole("dialog", { name: "Tu carné de conducir" });
    await hoja.getByLabel("Caduca el").fill("2031-05-20");
    await hoja.getByRole("button", { name: "Guardar" }).click();
    await expect(hoja.getByText(/Te avisaremos en el inicio/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Caduca el 20 de mayo de 2031")).toBeVisible();

    await page.goto(`/c/demo/salidas/${id}`);
    await page.getByRole("button", { name: "Tengo un problema en ruta" }).click();
    await expect(page.getByRole("link", { name: "Asistencia de Mutua" })).toHaveAttribute("href", "tel:900555010");
    await expect(page.getByRole("link", { name: "Mi póliza del seguro" })).toHaveAttribute("href", `/c/demo/taller/${moto!.id}/papel/${poliza!.id}`);
  } finally {
    await limpiar();
  }
});

test("durante la salida, el modo en ruta da los botones grandes, la tarjeta para compartir es una imagen y «Terminar» vuelve", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000e8";
  await servicio.from("salidas").delete().eq("id", id);
  const { error } = await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba en ruta", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club" });
  expect(error).toBeNull();
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: "10000000-0000-4000-8000-000000000006" });
  try {
    await entrar(page, "socio@demo.test");
    await page.goto(`/c/demo/salidas/${id}`);
    // La tarjeta: una imagen vertical de 1080×1350 (el ancho y el alto van en la cabecera del PNG).
    const tarjeta = await page.request.get(`/c/demo/salidas/${id}/tarjeta.png`);
    expect(tarjeta.headers()["content-type"]).toContain("image/png");
    const png = await tarjeta.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
    // Lo de compartir va en una hoja desde abajo: se abre, está la imagen y se cierra.
    await page.getByRole("button", { name: "Compartir la salida" }).click();
    const hoja = page.getByRole("dialog", { name: "Compartir la salida" });
    await expect(hoja.getByRole("button", { name: "Compartir", exact: true })).toBeVisible();
    await hoja.getByRole("button", { name: "Cerrar" }).click();
    await expect(hoja).toBeHidden();

    await page.getByRole("link", { name: "Modo en ruta" }).click();
    const modo = page.getByRole("dialog", { name: /Modo en ruta/ });
    await expect(modo.getByText(/Sale en/)).toBeVisible();
    await modo.getByRole("button", { name: "Pedir parada" }).click();
    await expect(page.getByText("¿Por qué paramos?")).toBeVisible();
    await page.getByRole("button", { name: "Cerrar" }).click();
    // Con teclado: el tabulador no se escapa a lo de debajo y «Esc» cierra solo lo de encima.
    await modo.getByRole("button", { name: "Pedir parada" }).click();
    const parada = page.getByRole("dialog", { name: "Pedir parada" });
    await expect(parada).toBeFocused();
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press("Tab");
      expect(await parada.evaluate((d) => d.contains(document.activeElement) && d !== document.activeElement)).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(parada).toBeHidden();
    await expect(modo).toBeVisible();
    await modo.getByRole("button", { name: "Ver el mapa" }).click();
    await expect(modo.getByRole("button", { name: "Compartir mi ubicación" })).toBeVisible();
    await modo.getByRole("button", { name: "Botones" }).click();
    // Pantalla negra para el bolsillo: no se quita con un toque, sí manteniendo el dedo.
    await modo.getByRole("button", { name: "Pantalla negra para el bolsillo" }).click();
    const negra = page.getByRole("dialog", { name: "Pantalla negra para el bolsillo" });
    await expect(negra.getByText("Mantén el dedo para volver.")).toBeVisible();
    await negra.click();
    await expect(negra).toBeVisible();
    await negra.click({ delay: 1300 });
    await expect(negra).toBeHidden();
    await modo.getByRole("link", { name: "Terminar" }).click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salidas/${id}$`));
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("quien está en dos clubes cambia de uno a otro tocando el nombre de arriba y ve las salidas del otro en Inicio", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: norte } = await servicio.from("clubes").select("id").eq("slug", "ejemplo-norte").single();
  const { data: lista } = await servicio.auth.admin.listUsers({ perPage: 200 });
  const nuria = lista.users.find((u) => u.email === "socio3@demo.test")!;
  await servicio.from("miembros").insert({ club_id: norte!.id, usuario_id: nuria.id, rol: "socio" });
  try {
    await entrar(page, "socio3@demo.test");
    // En Inicio, las próximas salidas de su otro club, con su nombre.
    const otras = page.locator("section", { has: page.getByRole("heading", { name: "En tus otros clubes y grupos" }) });
    await expect(otras.getByRole("link").first()).toContainText("Moto Club Cabo Mayor");
    // El nombre de arriba abre la lista de sus clubes y lleva al otro de un toque.
    await page.getByRole("button", { name: /Cambiar de club o grupo \(ahora: Motoclub Viento Sur\)/ }).click();
    const hoja = page.getByRole("dialog", { name: "Tus clubes y grupos" });
    await expect(hoja.getByRole("link", { name: /Motoclub Viento Sur/ })).toHaveAttribute("aria-current", "page");
    await hoja.getByRole("link", { name: /Moto Club Cabo Mayor/ }).click();
    await expect(page).toHaveURL(/\/c\/ejemplo-norte\/inicio$/);
    // En Perfil, una sola fila para cambiar (no una por club).
    await page.goto("/c/ejemplo-norte/perfil");
    await expect(page.locator("main").getByRole("button", { name: /Cambiar de club o grupo/ })).toHaveCount(1);
  } finally {
    await servicio.from("miembros").delete().eq("club_id", norte!.id).eq("usuario_id", nuria.id);
  }
});

test("dos ingresos seguidos se apuntan los dos como ingreso", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const concepto = `${TITULO_DE_PRUEBA} patrocinio ${Date.now()}`;
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/cuentas");
  try {
    await page.locator("label").filter({ hasText: /^Ingreso$/ }).click();
    for (const n of [1, 2]) {
      await expect(page.getByRole("radio", { name: "Ingreso" })).toBeChecked();
      await page.getByLabel("Importe (€)").fill(`${n}0`);
      await page.getByLabel("De dónde").fill(`${concepto} ${n}`);
      await page.getByRole("button", { name: "Apuntar el ingreso" }).click();
      await expect(page.getByRole("button", { name: new RegExp(`${concepto} ${n}`) })).toContainText(`+${n}0,00`);
    }
  } finally {
    await servicio.from("movimientos").delete().like("concepto", `${concepto}%`);
  }
});

test("sin cobertura, el mensaje no se manda, se dice y lo escrito no se pierde", async ({ page, context }) => {
  const mensaje = `Escrito en el túnel ${Date.now()}`;
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/chat");
  await page.getByLabel("Escribe un mensaje").fill(mensaje);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("No se ha podido enviar. Mira si tienes cobertura y prueba otra vez.")).toBeVisible();
  await expect(page.getByLabel("Escribe un mensaje")).toHaveValue(mensaje);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.locator("ol[aria-label='Mensajes']").getByText(mensaje)).toBeVisible();
});

test("la junta apunta un gasto con la foto del ticket, lo ve y lo quita", async ({ page }) => {
  const concepto = `${TITULO_DE_PRUEBA} comida ${Date.now()}`;
  page.on("dialog", (d) => void d.accept().catch(() => {}));
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/junta");
  await page.getByRole("link", { name: "Cuentas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cuentas del club" })).toBeVisible();

  await page.getByLabel("Importe (€)").fill("312,50");
  await page.getByLabel("En qué").fill(concepto);
  // Se toca la casilla (la etiqueta), no el círculo escondido: con «force» el toque caía en el menú de abajo, que tapa
  // esa parte de la pantalla según lo larga que sea la lista de arriba.
  await page.locator("label").filter({ hasText: /^Comidas$/ }).click();
  await expect(page.getByRole("radio", { name: "Comidas" })).toBeChecked();
  // Si la pantalla aún se está preparando, la foto elegida no llega: se vuelve a elegir.
  await expect(async () => {
    await page.getByLabel("Foto del ticket o la factura").setInputFiles(FOTO);
    await expect(page.getByRole("button", { name: "Quitar foto" })).toBeVisible({ timeout: 2000 });
  }).toPass();
  await page.getByRole("button", { name: "Apuntar el gasto" }).click();
  await expect(page.getByText("Gasto apuntado.")).toBeVisible();

  // Sale en la lista, con su justificante, que solo se descarga por la app.
  const fila = page.getByRole("button", { name: new RegExp(concepto) });
  await expect(fila).toContainText("−312,50");
  await fila.click();
  const enlace = page.getByRole("link", { name: "Ver el justificante" });
  const respuesta = await page.request.get((await enlace.getAttribute("href"))!);
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()["content-type"]).toMatch(/^image\//);

  // Se corrige sin borrarlo: sale con lo que tenía puesto, y el justificante se queda.
  await page.getByRole("button", { name: "Corregir este apunte" }).click();
  const corregir = page.locator("form").filter({ has: page.getByRole("button", { name: "Guardar los cambios" }) });
  await expect(corregir.getByLabel("Importe (€)")).toHaveValue("312,50");
  await expect(corregir.getByRole("radio", { name: "Comidas" })).toBeChecked();
  await corregir.getByLabel("Importe (€)").fill("0");
  await corregir.getByRole("button", { name: "Guardar los cambios" }).click();
  await expect(corregir.getByText(/El importe no parece correcto/)).toBeVisible();
  await expect(corregir.getByLabel("En qué")).toHaveValue(concepto);
  await corregir.getByLabel("Importe (€)").fill("1.213,05");
  await corregir.locator("label").filter({ hasText: /^Ingreso$/ }).click();
  await corregir.getByRole("button", { name: "Guardar los cambios" }).click();
  await expect(corregir.getByText("Apunte corregido.")).toBeVisible();
  await expect(fila).toContainText("+1213,05");
  await expect(fila).toContainText("Otros");
  await expect(enlace).toBeVisible();

  await page.getByRole("button", { name: "Quitar este apunte" }).click();
  await expect(page.getByRole("button", { name: new RegExp(concepto) })).toHaveCount(0);
});

test("una socia no ve las cuentas del club", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  const respuesta = await page.goto("/c/demo/cuentas");
  expect(respuesta?.status()).toBe(404);
  // Se dice por qué puede ser, sin salirse del club (auditoría del 17/12/2026).
  await expect(page.getByText(/o que sea solo para quien lleva esa parte/)).toBeVisible();
  await page.getByRole("link", { name: "Ir al inicio" }).click();
  await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
});

test("cada uno se lleva sus datos en un archivo desde su perfil", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/perfil/cuenta#mis-datos");
  const descarga = page.waitForEvent("download");
  await page.getByRole("link", { name: "Descargar mis datos" }).click();
  const fichero = await descarga;
  expect(fichero.suggestedFilename()).toMatch(/^jauria-mis-datos-\d{4}-\d{2}-\d{2}\.zip$/);
  const contenido = await readFile((await fichero.path())!);
  const { unzipSync, strFromU8 } = await import("fflate");
  const dentro = unzipSync(new Uint8Array(contenido));
  expect(Object.keys(dentro)).toEqual(expect.arrayContaining(["LEEME.txt", "todo.json", "mi-taller.csv", "salidas.csv", "puntos.csv"]));
  const todo = JSON.parse(strFromU8(dentro["todo.json"]!));
  expect(todo.cuenta.email).toBe("socio@demo.test");
  expect(todo.perfil.nombre).toBe("Elena Vargas");
  expect(strFromU8(dentro["salidas.csv"]!)).toContain("Motoclub Viento Sur");
});

test("ficha antirrobo: si te roban la moto sale un cartel que se ve sin cuenta, y al recuperarla se quita", async ({ page, browser }) => {
  page.on("dialog", (d) => void d.accept().catch(() => {}));
  await entrar(page, "socio3@demo.test");
  await page.goto("/c/demo/taller");
  await page.getByRole("link", { name: /Ducati Scrambler 800/ }).first().click();
  await expect(page.getByRole("heading", { name: "Si te la roban" })).toBeVisible();

  await page.getByLabel("Número de bastidor").fill("zdm k100aa 1234567");
  await page.getByLabel("Color").fill("Amarillo");
  await page.getByLabel("Señas que la distinguen").fill("Maletas laterales de lona y pegatina del club");
  await page.getByRole("button", { name: "Guardar la ficha" }).click();
  await expect(page.getByText(/Ficha guardada/)).toBeVisible();

  await page.getByRole("button", { name: "Me la han robado" }).click();
  const hoja = page.getByRole("dialog", { name: "Me han robado la moto" });
  await hoja.getByLabel("Dónde estaba").fill("Calle Real, Berja");
  await hoja.getByLabel("Teléfono para avisarte").fill("600 123 456");
  await hoja.getByLabel(/Contarlo en el chat/).uncheck();
  await hoja.getByRole("button", { name: "Sacar el cartel" }).click();
  await expect(page.getByText(/Robada el/)).toBeVisible();
  const cartel = (await page.getByRole("link", { name: "Ver el cartel" }).getAttribute("href"))!;

  // Sin cuenta, el cartel se ve con lo que ayuda a reconocerla.
  const fuera = await browser.newPage();
  await fuera.goto(cartel);
  await expect(fuera.getByText("Moto robada", { exact: true })).toBeVisible();
  await expect(fuera.getByText("ZDMK100AA1234567")).toBeVisible();
  await expect(fuera.getByText("Amarillo")).toBeVisible();
  await expect(fuera.getByRole("link", { name: /Si la ves, llama al 600 123 456/ })).toHaveAttribute("href", "tel:600123456");
  // Jauría no es «la app del club»: es la que usa.
  await expect(fuera.getByText(/la app que usa Motoclub Viento Sur/)).toBeVisible();

  // Recuperada: el cartel ya no enseña nada.
  await page.getByRole("button", { name: "La he recuperado" }).click();
  await expect(page.getByRole("button", { name: "Me la han robado" })).toBeVisible();
  await fuera.reload();
  await expect(fuera.getByRole("heading", { name: "Este cartel ya no está" })).toBeVisible();
  await expect(fuera.getByText("ZDMK100AA1234567")).toHaveCount(0);
  await fuera.close();
});

test("un socio marca gravilla en el mapa, otro dice que sigue ahí y quien lo puso lo quita", async ({ page, browser }) => {
  await entrar(page, "socio3@demo.test");
  await page.goto("/c/demo/peligros");
  await expect(page.getByRole("heading", { name: "Peligros en la carretera" })).toBeVisible();
  // Se marca tocando el mapa.
  const mapa = page.getByRole("application", { name: /Mapa de los peligros/ });
  await expect(mapa.locator(".leaflet-container, .leaflet-pane").first()).toBeAttached();
  const caja = (await mapa.boundingBox())!;
  await page.mouse.click(caja.x + caja.width / 3, caja.y + caja.height / 2);
  await expect(page.getByText("Marcado en el mapa.", { exact: false })).toBeVisible();
  await page.getByLabel("Gravilla").check();
  await page.getByLabel("3. Una nota (opcional)").fill("Gravilla suelta en la curva de prueba");
  await page.getByLabel("24 h").check();
  await page.getByRole("button", { name: "Poner el aviso" }).click();
  await expect(page.getByText(/Aviso puesto/)).toBeVisible();
  const aviso = page.locator("li", { hasText: "Gravilla suelta en la curva de prueba" });
  await expect(aviso).toContainText("Lo pusiste tú");
  await expect(aviso).toContainText("caduca en 24 h");

  // Otra socia lo ve y dice que sigue ahí.
  const otra = await browser.newPage();
  await entrar(otra, "socio@demo.test");
  await otra.goto("/c/demo/peligros");
  const suyo = otra.locator("li", { hasText: "Gravilla suelta en la curva de prueba" });
  await suyo.getByRole("button", { name: "Sigue ahí" }).click();
  await expect(otra.getByText("Gracias: el aviso dura más.")).toBeVisible();
  await otra.close();

  // Quien lo puso lo quita.
  await page.reload();
  await expect(aviso).toContainText("confirmado");
  await aviso.getByRole("button", { name: "Ya no está: quitarlo" }).click();
  await expect(page.getByText("Gravilla suelta en la curva de prueba")).toHaveCount(0);
});

test("salida entre clubes: un club invita a otro, el otro dice que va y su socio se apunta de visita", async ({ page, browser }) => {
  page.on("dialog", (d) => void d.accept().catch(() => {}));
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Vuelta al cabo con paella/ }).first().click();
  const seccion = page.locator("#otros-clubes");
  await expect(seccion.getByRole("heading", { name: "Con otros clubes" })).toBeVisible();
  // Si quedó una invitación de otra vuelta, se quita antes.
  const quitar = seccion.getByRole("button", { name: "Quitar" });
  for (let n = await quitar.count(); n > 0; n--) {
    await quitar.first().click();
    await expect(quitar).toHaveCount(n - 1);
  }
  await seccion.getByLabel("Invitar a otro club o grupo").fill("Cabo Mayor");
  await seccion.getByRole("button", { name: "Invitar" }).click();
  await expect(seccion.getByText("Invitación enviada.", { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.locator("#otros-clubes").getByText("sin contestar")).toBeVisible();
  const salidaDemo = page.url();

  // Quien organiza en Cabo Mayor lo ve en su panel y dice que van.
  const otroCtx = await browser.newContext();
  const otro = await otroCtx.newPage();
  await entrarEnNorte(otro, "presidente@norte.test");
  await otro.goto("/c/ejemplo-norte/junta");
  await otro.getByRole("link", { name: /os invita/ }).click();
  const invitacion = otro.getByRole("listitem").filter({ hasText: "Vuelta al cabo con paella" });
  await expect(invitacion.getByText("Motoclub Viento Sur os invita a")).toBeVisible();
  // El botón manda el formulario por la propia pantalla: se espera a que esté lista antes de pulsar.
  await otro.waitForLoadState("networkidle");
  await invitacion.getByRole("button", { name: "Vamos" }).click();
  await expect(otro.getByRole("heading", { level: 2, name: "Vuelta al cabo con paella" })).toBeVisible();
  await otroCtx.close();

  // Su socio la ve en «Salidas» y se apunta.
  const socioCtx = await browser.newContext();
  const socio = await socioCtx.newPage();
  await entrarEnNorte(socio, "socio@norte.test");
  await socio.goto("/c/ejemplo-norte/salidas");
  await socio.getByRole("link", { name: /Con otros clubes/ }).click();
  const vuelta = socio.locator("section").filter({ has: socio.getByRole("heading", { level: 2, name: "Vuelta al cabo con paella" }) });
  await socio.waitForLoadState("networkidle");
  await vuelta.getByRole("button", { name: "Me apunto" }).click();
  await expect(vuelta.getByText("Vas.", { exact: false })).toBeVisible();
  await socioCtx.close();

  // A quien organiza le sale quién viene de visita; al quitar la invitación, deja de ir.
  await page.goto(salidaDemo);
  await expect(page.locator("#otros-clubes").getByText(/Iván Cobo \(Moto Club Cabo Mayor\)/)).toBeVisible();
  await page.locator("#otros-clubes").getByRole("button", { name: "Quitar" }).click();
  await expect(page.locator("#otros-clubes").getByText("Vienen de visita", { exact: false })).toHaveCount(0);
});

test("el calendario de concentraciones se ve sin cuenta", async ({ page }) => {
  const respuesta = await page.goto("/concentraciones");
  expect(respuesta?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Concentraciones y eventos" })).toBeVisible();
});

test("la junta escribe un acta, la aprueba y la socia la lee en el libro; el libro de socios va numerado", async ({ page, browser }) => {
  const acuerdo = `${TITULO_DE_PRUEBA} acuerdo ${Date.now()}`;
  page.on("dialog", (d) => void d.accept().catch(() => {}));
  await entrar(page, "presidente@demo.test");
  await page.goto("/c/demo/junta");
  await page.getByRole("link", { name: "Libro de actas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Libro de actas" })).toBeVisible();

  // Se toca la casilla (la etiqueta), no el círculo escondido: con «force» el toque podía caer en el menú de abajo.
  await page.locator("label").filter({ hasText: "Reunión de la junta directiva" }).click();
  await expect(page.getByRole("radio", { name: "Reunión de la junta directiva" })).toBeChecked();
  await page.getByLabel("Dónde (opcional)").fill("Sede del club");
  await page.getByLabel("Qué se trató y se acordó").fill(acuerdo);
  await page.getByRole("button", { name: "Guardar el borrador" }).click();
  await expect(page.getByText("Borrador.", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("article").getByText(acuerdo)).toBeVisible();
  await page.getByRole("button", { name: "Aprobar el acta" }).click();
  await expect(page.getByRole("button", { name: "Aprobar el acta" })).toHaveCount(0);
  await expect(page.getByText(/^Aprobada el /)).toBeVisible();

  // El libro de socios: lo lleva la app sola, con su número.
  await page.goto("/c/demo/junta/libro-socios");
  await expect(page.getByRole("heading", { level: 1, name: "Libro de socios" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Elena Vargas/ })).toBeVisible();
  const excel = await page.request.get("/c/demo/junta/exportar?que=libro-socios");
  expect(excel.status()).toBe(200);
  expect(await excel.text()).toContain("Elena Vargas");

  // La socia la ve desde Documentos.
  const otra = await browser.newContext();
  const socia = await otra.newPage();
  await entrar(socia, "socio@demo.test");
  await socia.goto("/c/demo/documentos");
  await socia.getByRole("link", { name: /Libro de actas/ }).click();
  await socia.getByRole("link", { name: /Reunión de la junta directiva/ }).first().click();
  await expect(socia.getByRole("article").getByText(acuerdo)).toBeVisible();
  await expect(socia.getByRole("button", { name: "Aprobar el acta" })).toHaveCount(0);
  expect((await socia.goto("/c/demo/junta/libro-socios"))?.status()).toBe(404);
  await otra.close();
});

test("la salida dice qué cortes y obras tiene la DGT cerca de la ruta y por qué tramos de riesgo para motos pasa", async ({ page }) => {
  // Con JAURIA_DGT_FICHEROS=e2e/datos/dgt: obras con la carretera cortada y niebla cerca de la ruta de ejemplo, un
  // accidente en Madrid (no debe salir) y un tramo de riesgo para motos cerca y otro en Canarias (tampoco).
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).first().click();
  const dgt = page.locator("section", { has: page.getByRole("heading", { name: "Según la DGT, cerca de la ruta" }) });
  await expect(dgt).toBeVisible();
  await expect(dgt).toContainText("Obras · carretera cortada");
  await expect(dgt).toContainText("AL-4404, km 12,0 al 14,2 (Berja)");
  await expect(dgt).toContainText("Niebla");
  await expect(dgt).not.toContainText("M-30");
  await expect(dgt.getByRole("heading", { name: "Pasáis por un tramo de riesgo para motos" })).toBeVisible();
  await expect(dgt).toContainText("AL-5402");
  await expect(dgt).not.toContainText("GC-240");
  await expect(dgt).toContainText("Datos: DGT.");
  // En el móvil, primero qué salida es (nombre, día y hora) y después los avisos: el nombre, en la primera pantalla.
  const titulo = await page.getByRole("heading", { level: 1, name: "Ruta de los pueblos blancos" }).boundingBox();
  const avisos = await dgt.boundingBox();
  expect(titulo!.y).toBeLessThan(avisos!.y);
  expect(titulo!.y + titulo!.height).toBeLessThan(page.viewportSize()!.height);
});

test("al preparar la salida se ven los radares fijos de la ruta y de cuándo es la lista; en ruta, no", async ({ page }) => {
  // Con JAURIA_DGT_FICHEROS=e2e/datos/dgt: uno fijo y uno de tramo en la ruta de ejemplo; los demás no son de la ruta.
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).first().click();
  const radares = page.locator("details", { hasText: "2 radares fijos en la ruta" });
  await expect(radares.getByRole("listitem").first()).toBeHidden();
  await radares.locator("summary").click();
  await expect(radares.getByRole("listitem")).toHaveCount(2);
  await expect(radares.getByRole("listitem").first()).toHaveText(/^Km \d+ de la ruta · A-348, km 45,3 \(Almería\)$/);
  await expect(radares.getByRole("listitem").last()).toContainText("A-337, km 12,0 al 18,5 (Almería) · de tramo");
  await expect(radares).toContainText("Lista de la DGT de diciembre de 2025: puede faltar alguno nuevo");
  await expect(page.locator('.leaflet-marker-icon[title^="Radar"]')).toHaveCount(2);

  // Desde dos horas antes manda el directo: ni en la salida ni en el modo en ruta (lo demás de la DGT, sí).
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const id = "30000000-0000-4000-8000-0000000000ea";
  await servicio.from("salidas").delete().eq("id", id);
  const { data: buena } = await servicio.from("salidas").select("ruta").eq("id", "30000000-0000-4000-8000-000000000001").single();
  const { error } = await servicio
    .from("salidas")
    .insert({ id, club_id: "c0000000-0000-4000-8000-000000000001", titulo: "Prueba de radares en marcha", fecha: new Date(Date.now() + 3_600_000).toISOString(), punto_encuentro: "Local del club", ruta: buena!.ruta });
  expect(error).toBeNull();
  await servicio.from("asistencias").insert({ salida_id: id, usuario_id: "10000000-0000-4000-8000-000000000006" });
  try {
    for (const donde of ["", "/en-ruta"]) {
      await page.goto(`/c/demo/salidas/${id}${donde}`);
      await expect(page).toHaveURL(new RegExp(`${id}${donde}$`));
      if (donde) await page.getByRole("button", { name: "Ver el mapa" }).click();
      await expect(page.locator('.leaflet-marker-icon[title^="DGT"]').first()).toBeAttached();
      await expect(page.locator('.leaflet-marker-icon[title^="Radar"]')).toHaveCount(0);
      await expect(page.getByText(/radares fijos en la ruta/)).toHaveCount(0);
    }
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }
});

test("la salida dice cuánto sube y baja la ruta, con su perfil", async ({ page }) => {
  // Con JAURIA_ALTURAS_FICHERO=e2e/datos/alturas.json: de 350 m sube a 1240 m y vuelve a bajar a 350 m.
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).first().click();
  const seccion = page.locator("section", { has: page.getByRole("heading", { name: "Cómo es la ruta" }) });
  await expect(seccion).toContainText("Sube 890 m y baja 890 m");
  await expect(seccion).toContainText(/Lo más alto, 1240 m en el km \d+/);
  const dibujo = seccion.getByRole("img", { name: /Perfil de la ruta: de 350 m a 1240 m/ });
  await expect(dibujo).toBeVisible();
  // Al tocar el perfil, dice la altura en ese km.
  await dibujo.click();
  await expect(seccion).toContainText(/km [\d,]+ · \d+ m/);
});

test("la salida enseña las gasolineras de la ruta con el precio de hoy y avisa del tramo largo sin ninguna", async ({ page }) => {
  // Con JAURIA_GASOLINERAS_FICHERO=e2e/datos/gasolineras/estaciones.json: dos en Berja (km 9; la más barata abre 24 h),
  // una en Dalías (km 79), una en Madrid (no debe salir), una cooperativa que no vende al público y una que solo tiene
  // gasóleo (tampoco).
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).first().click();
  const gasolineras = page.locator("section", { has: page.getByRole("heading", { name: "Gasolineras en la ruta" }) });
  await expect(gasolineras).toBeVisible();
  await expect(gasolineras).toContainText("Hay 3 gasolineras a menos de 1 km de la ruta");
  await expect(gasolineras.getByRole("list", { name: "Tramos sin gasolinera" })).toContainText(/Del km 9 al 79 no hay ninguna gasolinera cerca/);
  const lista = gasolineras.getByRole("list", { name: "Gasolineras a lo largo de la ruta" }).getByRole("listitem");
  await expect(lista).toHaveCount(2);
  await expect(lista.first()).toContainText("Cepsa Los Llanos");
  await expect(lista.first()).toContainText("abre 24 h");
  await expect(lista.first()).toContainText("95: 1,579 €");
  await expect(lista.first()).toContainText("La más barata");
  await expect(lista.nth(1)).toContainText("Galp");
  await expect(lista.nth(1)).toContainText("98: 1,739 €");
  await expect(lista.first().getByRole("link", { name: /Cómo llegar/ })).toHaveAttribute("href", /google\.com\/maps\/dir/);
  await expect(gasolineras).not.toContainText("Plenoil");
  await expect(gasolineras).not.toContainText("Cooperativa");
  await expect(gasolineras).not.toContainText("Gasóleos del campo");
  await expect(gasolineras).toContainText("Datos: Ministerio para la Transición Ecológica.");
});

test("en el chat se sabe quién escribe desde el equipo de Jauría", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const texto = `${TITULO_DE_PRUEBA} hola desde Jauría`;
  const { data: mensaje, error } = await servicio
    .from("chat_mensajes")
    .insert({ club_id: "c0000000-0000-4000-8000-000000000001", canal: "general", autor_id: "10000000-0000-4000-8000-000000000099", texto })
    .select("id")
    .single();
  expect(error).toBeNull();
  try {
    await entrar(page, "socio2@demo.test");
    await page.goto("/c/demo/chat");
    const linea = page.getByRole("listitem").filter({ hasText: texto });
    await expect(linea.getByText("Equipo de Jauría")).toBeVisible();
    // No es del club: su cara no lleva a una ficha del club, sino a «Novedades», donde está su carta.
    await expect(linea.getByRole("link", { name: /Ver la ficha/ })).toHaveCount(0);
    await linea.getByRole("link", { name: /del equipo de Jauría/ }).click();
    await expect(page).toHaveURL(/\/novedades/);
    // Y quien lo escribió ve que los demás le ven así.
    await page.context().clearCookies();
    await entrarComoAdmin(page);
    await page.goto("/c/demo/chat");
    await expect(page.getByRole("listitem").filter({ hasText: texto }).getByText("Te ven como Equipo de Jauría")).toBeVisible();
  } finally {
    await servicio.from("chat_mensajes").delete().eq("id", mensaje!.id);
  }
});

test("quien pasa de simpatizante a socio se entera en la campana", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const pepe = { club_id: "c0000000-0000-4000-8000-000000000001", usuario_id: "10000000-0000-4000-8000-000000000012" };
  // Primero entra (entrar lleva al inicio, que da el aviso por visto) y luego la junta le hace socio.
  await entrar(page, "simpatizante@demo.test");
  const { error } = await servicio.from("miembros").update({ rol: "socio" }).match(pepe);
  expect(error).toBeNull();
  try {
    await page.goto("/c/demo/avisos");
    await expect(page.getByText("Ya eres de pleno derecho")).toBeVisible();
    await page.getByText("Ya eres de pleno derecho").click();
    await expect(page).toHaveURL(/\/c\/demo\/inicio$/);
    await page.goto("/c/demo/avisos");
    await expect(page.getByText("Ya eres de pleno derecho")).toHaveCount(0);
  } finally {
    await servicio.from("miembros").update({ rol: "simpatizante" }).match(pepe);
  }
});

test("quien ya tiene cuenta no vuelve a escribir sus datos para pedir unirse a otro club", async ({ page }) => {
  await entrarEnNorte(page, "socio@norte.test");
  await page.goto("/c/demo#unirme");
  await expect(page.getByText("Lo hemos rellenado con tu cuenta de Jauría")).toBeVisible();
  await expect(page.locator("#unirme ~ div").getByLabel("Email")).toHaveValue("socio@norte.test");
  await expect(page.locator("#unirme ~ div").getByLabel("Nombre")).not.toHaveValue("");
});

test("la sede: la junta da llave, un socio la abre de un toque, los demás la ven abierta con aviso en la app y queda el registro", async ({ page, browser }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const clubId = (club as { id: string }).id;
  await servicio.from("sede_aperturas").delete().eq("club_id", clubId);
  try {
    // El presidente enciende la sede en «Lo que usa el club» (desde su panel) y le da llave a Javi.
    await entrar(page, "presidente@demo.test");
    await page.goto("/c/demo/junta");
    await page.getByRole("link", { name: "Lo que usa el club" }).click();
    await page.getByLabel(/^Sede/).check();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText(/El menú y las pantallas ya enseñan solo lo que usáis/)).toBeVisible();
    await page.goto("/c/demo/sede");
    await expect(page.getByRole("heading", { name: "Sede cerrada" })).toBeVisible();
    await page.getByLabel("Dar llave a").selectOption({ label: "Javi" });
    await page.getByRole("button", { name: "Dar llave" }).click();
    await expect(page.getByText("Hecho: ya puede abrir y cerrar la sede.")).toBeVisible();

    // Javi la abre de un toque.
    const javi = await browser.newPage();
    await entrar(javi, "socio2@demo.test");
    await javi.goto("/c/demo/sede");
    await javi.getByRole("button", { name: "Abrir la sede" }).click();
    await expect(javi.getByRole("heading", { name: "Sede abierta" })).toBeVisible();
    await expect(javi.getByText(/La abriste tú/)).toBeVisible();
    // El aviso dice la misma hora de cierre que la pantalla (antes decía «de madrugada» aunque no lo fuera).
    const cierre = (await javi.getByText(/Se cierra sola a las \d{1,2}:\d{2} si nadie/).innerText()).match(/Se cierra sola a las (\d{1,2}:\d{2})/)![1];
    await expect(javi.getByText(`si nadie la cierra, se cierra sola a las ${cierre}.`, { exact: false })).toBeVisible();

    // Elena la ve abierta en el inicio y le llega el aviso en la app (la campana), sin correo.
    const elena = await browser.newPage();
    await entrar(elena, "socio@demo.test");
    await elena.goto("/c/demo/inicio");
    await expect(elena.getByRole("link", { name: /Sede.*Abierta/ })).toBeVisible();
    // Arriba del inicio, en verde y con «Estoy en la sede» a mano.
    await expect(elena.getByRole("region", { name: "Sede abierta" }).getByRole("button", { name: "Estoy en la sede" })).toBeVisible();
    await elena.goto("/c/demo/avisos");
    await expect(elena.getByText("Ya está abierta: pásate cuando quieras")).toBeVisible();
    await elena.goto("/c/demo/sede");
    await expect(elena.getByRole("heading", { name: "Sede abierta" })).toBeVisible();
    await expect(elena.getByRole("button", { name: /Abrir la sede|Cerrar la sede/ })).toHaveCount(0);
    // Elena dice que está dentro y Javi la ve en la lista.
    await elena.getByRole("button", { name: "Estoy en la sede" }).click();
    await expect(elena.getByRole("heading", { name: /Dentro ahora: 1/ })).toBeVisible();
    await javi.reload();
    await expect(javi.locator("#dentro").locator("..").getByText("Elena")).toBeVisible();
    await elena.close();

    // Javi la cierra y el registro lo cuenta.
    await javi.getByRole("button", { name: "Cerrar la sede" }).click();
    await expect(javi.getByRole("heading", { name: "Sede cerrada" })).toBeVisible();
    await expect(javi.locator("#registro + ol li").first()).toContainText("cerraste tú");
    await expect(javi.getByRole("heading", { name: /Dentro ahora/ })).toHaveCount(0);
    await javi.close();
  } finally {
    await servicio.from("sede_presencias").delete().eq("club_id", clubId);
    await servicio.from("sede_aperturas").delete().eq("club_id", clubId);
    await servicio.from("sede_llaves").delete().eq("club_id", clubId);
    await servicio.from("chat_vistos").delete().eq("canal", "sede");
    await servicio.from("clubes").update({ sede_activa: false, sede_en_la_web: false }).eq("id", clubId);
  }
});

// Auditoría 16/12/2026: a quien es de la junta pero no administra el club, lo apagado le dice a quién pedírselo.
test("a la junta que no administra, lo que el club no usa le dice a quién pedírselo", async ({ page }) => {
  await entrar(page, "junta@demo.test");
  await page.goto("/c/demo/buzon");
  await expect(page.getByText("Este club no usa el buzón en Jauría. Si os hace falta, pídeselo a quien administra el club")).toBeVisible();
  // No le lleva a «Lo que usa el club», que no puede tocar.
  await expect(page.getByRole("link", { name: "Ir a «Lo que usa el club»" })).toHaveCount(0);
});

test("la nevera: la junta pone una cerveza, un socio la apunta de un toque (y puede deshacer) y la junta lo da por pagado", async ({ page, browser }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const clubId = (club as { id: string }).id;
  try {
    // El presidente enciende la nevera y pone una cerveza a 1,50 con 10 unidades.
    await entrar(page, "presidente@demo.test");
    await page.goto("/c/demo/junta/funciones");
    await page.getByLabel(/^Nevera/).check();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText(/El menú y las pantallas ya enseñan solo lo que usáis/)).toBeVisible();
    await page.goto("/c/demo/nevera");
    await page.getByRole("link", { name: "Cambiar productos y precios" }).click();
    await page.getByLabel("Nombre").fill("Cerveza");
    await page.getByLabel("Precio (€)").fill("1,50");
    await page.getByLabel("Cuántos hay").fill("10");
    await page.getByLabel("Código de barras (si quieres)").fill("8410793210118");
    await page.getByRole("button", { name: "Añadir a la nevera" }).click();
    await expect(page.getByText("Añadido a la nevera: «Cerveza».")).toBeVisible();
    await expect(page.getByLabel("Código de barras (si quieres)").nth(1)).toHaveValue("8410793210118");

    // Otra «cerveza» no entra: se confundirían al tocarlas.
    await page.getByLabel("Nombre").first().fill("cerveza ");
    await page.getByLabel("Precio (€)").first().fill("2,00");
    await page.getByRole("button", { name: "Añadir a la nevera" }).click();
    await expect(page.getByText(/Ya hay un producto que se llama «cerveza»/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Los que hay (1)" })).toBeVisible();

    // Javi la ve en el inicio, la toca y queda apuntada; se equivoca con la segunda y la deshace.
    const javi = await browser.newPage();
    await entrar(javi, "socio2@demo.test");
    await javi.goto("/c/demo/inicio");
    await javi.getByRole("link", { name: /Nevera/ }).first().click();
    await javi.getByRole("button", { name: /Me he tomado Cerveza/ }).click();
    await expect(javi.getByText("Apuntado: Cerveza. Llevas 1,50 € sin pagar.")).toBeVisible();
    await javi.getByRole("button", { name: /Me he tomado Cerveza/ }).click();
    await expect(javi.getByText("Apuntado: Cerveza. Llevas 3,00 € sin pagar.")).toBeVisible();
    await javi.getByRole("button", { name: "Deshacer" }).first().click();
    await expect(javi.locator("#llevas + p")).toHaveText("1,50 €");
    await expect(javi.getByRole("heading", { name: "Quién debe" })).toHaveCount(0);

    // La junta ve que Javi debe 1,50 y lo marca como pagado.
    await page.goto("/c/demo/nevera");
    await expect(page.getByText("Javi · 1,50 €")).toBeVisible();
    await page.getByRole("button", { name: "Ya ha pagado" }).click();
    await expect(page.getByText("Nadie debe nada.")).toBeVisible();
    await javi.reload();
    await expect(javi.getByText("No debes nada.")).toBeVisible();
    await javi.close();
  } finally {
    await servicio.from("nevera_consumos").delete().eq("club_id", clubId);
    await servicio.from("nevera_productos").delete().eq("club_id", clubId);
    await servicio.from("clubes").update({ nevera_activa: false }).eq("id", clubId);
  }
});

test("normas y buzón: la junta escribe una norma y apunta una falta, el socio ve sus puntos; el buzón llega sin nombre y se contesta", async ({ page, browser }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const clubId = (club as { id: string }).id;
  try {
    // El presidente enciende las dos cosas y escribe una norma.
    await entrar(page, "presidente@demo.test");
    await page.goto("/c/demo/junta/funciones");
    await page.getByLabel(/^Normas con puntos/).check();
    await page.getByLabel(/^Buzón anónimo/).check();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText(/El menú y las pantallas ya enseñan solo lo que usáis/)).toBeVisible();
    await page.goto("/c/demo/normas/cambiar");
    await page.getByLabel("Puntos que quita").first().fill("3");
    await page.getByLabel("La norma").first().fill("Casco siempre, también en la explanada.");
    await page.getByRole("button", { name: "Añadir la norma" }).click();
    await expect(page.getByText("Norma 1 añadida.")).toBeVisible();
    // Otra con el mismo número no se deja, y se dice cuál es el primero libre.
    await page.getByLabel("Número").first().fill("1");
    await page.getByLabel("La norma").first().fill("Otra norma con el mismo número.");
    await page.getByRole("button", { name: "Añadir la norma" }).click();
    await expect(page.getByText("Ya hay una norma con el número 1. El primero libre es el 2.")).toBeVisible();

    // Le apunta una falta a Javi.
    await page.goto("/c/demo/normas");
    await page.getByLabel("Quién").selectOption({ label: "Javi" });
    await page.getByLabel("Qué norma").selectOption({ index: 1 });
    await page.getByLabel("Nota (si quieres)").fill("En la salida del domingo");
    await page.getByRole("button", { name: "Apuntar la falta" }).click();
    await expect(page.getByText("Falta apuntada. Le avisamos en la app.")).toBeVisible();

    // Javi: aviso, 12 de 15 en «Normas» y en su carné. Escribe al buzón.
    const javi = await browser.newPage();
    await entrar(javi, "socio2@demo.test");
    await javi.goto("/c/demo/avisos");
    await expect(javi.getByText("Te han apuntado una falta")).toBeVisible();
    await javi.goto("/c/demo/normas");
    await expect(javi.locator("#mis-puntos + p")).toContainText("12 de 15");
    await expect(javi.getByText("Casco siempre, también en la explanada.").first()).toBeVisible();
    await javi.getByRole("button", { name: "Las he leído" }).click();
    await expect(javi.getByText("Ya las has leído.")).toBeVisible();
    await javi.getByLabel("Lo que pasó, según tú (le llega a la junta)").fill("Se me olvidó en el coche y volví a por él");
    await javi.getByRole("button", { name: "Dar mi versión" }).click();
    await expect(javi.getByText("Enviada a la junta.")).toBeVisible();
    await javi.goto("/c/demo/carne");
    await expect(javi.getByText("12/15 puntos")).toBeVisible();
    await javi.goto("/c/demo/buzon");
    await javi.getByLabel("Lo que quieras contar").fill("La nevera huele raro");
    await javi.getByRole("button", { name: "Enviar sin mi nombre" }).click();
    await expect(javi.getByText(/Enviado. No saben que eres tú/)).toBeVisible();

    // La junta ve su versión.
    await page.goto("/c/demo/normas");
    await expect(page.getByText("Su versión: Se me olvidó en el coche y volví a por él")).toBeVisible();

    // La junta ve el buzón sin nombre y contesta.
    await page.goto("/c/demo/buzon");
    await expect(page.getByText("La nevera huele raro")).toBeVisible();
    await expect(page.locator("#recibidos").locator("..").getByText("Javi")).toHaveCount(0);
    await page.getByLabel("Respuesta").fill("Gracias, la limpiamos el sábado");
    await page.getByRole("button", { name: "Contestar" }).click();
    await expect(page.getByText("Contestado", { exact: true })).toBeVisible();

    // Javi ve la respuesta.
    await javi.goto("/c/demo/avisos");
    await expect(javi.getByText("Te han contestado en el buzón")).toBeVisible();
    await javi.goto("/c/demo/buzon");
    await expect(javi.getByText("Gracias, la limpiamos el sábado")).toBeVisible();
    await javi.close();
  } finally {
    await servicio.from("buzon").delete().eq("club_id", clubId);
    await servicio.from("faltas").delete().eq("club_id", clubId);
    await servicio.from("normas_aceptadas").delete().eq("club_id", clubId);
    await servicio.from("normas").delete().eq("club_id", clubId);
    await servicio.from("chat_vistos").delete().in("canal", ["normas", "buzon"]);
    await servicio.from("clubes").update({ normas_activas: false, buzon_activo: false }).eq("id", clubId);
  }
});

test("material: la junta apunta la banderola, un socio se la lleva, otro la ve prestada y la devuelve", async ({ page, browser }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const clubId = (club as { id: string }).id;
  try {
    await entrar(page, "presidente@demo.test");
    await page.goto("/c/demo/junta/funciones");
    await page.getByLabel(/^Material/).check();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText(/El menú y las pantallas ya enseñan solo lo que usáis/)).toBeVisible();
    await page.goto("/c/demo/material/cambiar");
    await page.getByLabel("Qué es").first().fill("Banderola");
    await page.getByLabel("Dónde se guarda").first().fill("Armario de la sede");
    await page.getByRole("button", { name: "Apuntar" }).click();
    await expect(page.getByText("«Banderola» apuntado.")).toBeVisible();

    // Javi se la lleva desde «Inicio → Material».
    const javi = await browser.newPage();
    await entrar(javi, "socio2@demo.test");
    await javi.getByRole("link", { name: "Material" }).first().click();
    await javi.waitForURL(/\/material$/);
    await javi.getByRole("button", { name: "Me lo llevo" }).click();
    await expect(javi.getByRole("heading", { name: "Lo tienes tú" })).toBeVisible();

    // Elena la ve prestada y no puede llevársela.
    const elena = await browser.newPage();
    await entrar(elena, "socio@demo.test");
    // Lo encuentra también en «Perfil», como la sede o la nevera (auditoría del 16/12/2026).
    await elena.goto("/c/demo/perfil");
    await elena.getByRole("main").getByRole("link", { name: "Material", exact: true }).click();
    await elena.waitForURL(/\/c\/demo\/material$/);
    await expect(elena.getByText("Prestado")).toBeVisible();
    await expect(elena.getByText("Javi")).toBeVisible();
    await expect(elena.getByRole("button", { name: "Me lo llevo" })).toHaveCount(0);

    // Javi la devuelve: vuelve a estar en su sitio.
    await javi.getByRole("button", { name: "Lo devuelvo" }).first().click();
    await expect(javi.getByText("En su sitio")).toBeVisible();
    await expect(javi.getByRole("heading", { name: "Lo tienes tú" })).toHaveCount(0);
    await javi.close();
    await elena.close();
  } finally {
    await servicio.from("material").delete().eq("club_id", clubId);
    await servicio.from("clubes").update({ material_activo: false }).eq("id", clubId);
  }
});

test("la verificación en dos pasos se activa en «Tu cuenta», la pide al entrar y se quita", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const NURIA = "10000000-0000-4000-8000-000000000008";
  const quitar = async () => {
    const { data } = await servicio.auth.admin.mfa.listFactors({ userId: NURIA });
    for (const f of data?.factors ?? []) await servicio.auth.admin.mfa.deleteFactor({ id: f.id, userId: NURIA });
  };
  await quitar();
  try {
    await entrar(page, "socio3@demo.test");
    await page.goto("/c/demo/perfil/cuenta");
    await page.getByRole("button", { name: "Activarla" }).click();
    const clave = (await page.getByTestId("clave-dos-pasos").textContent())!.trim();
    await page.getByLabel("Código de 6 cifras").fill(codigoDelMovil(clave));
    await page.getByRole("button", { name: "Activar", exact: true }).click();
    await expect(page.getByText("Activada", { exact: true })).toBeVisible();

    // Con la contraseña sola no se ve nada: pide el código y después lleva a donde se iba.
    await page.context().clearCookies();
    await page.goto("/entrar");
    await page.getByLabel("Email").fill("socio3@demo.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/entrar\/codigo/);
    await page.goto("/c/demo/salidas");
    await expect(page).toHaveURL(/\/entrar\/codigo\?siguiente=%2Fc%2Fdemo%2Fsalidas/);
    await page.getByLabel("Código de 6 cifras").fill(codigoDelMovil(clave));
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/c\/demo\/salidas$/);

    await page.goto("/c/demo/perfil/cuenta");
    await page.getByRole("button", { name: "Quitarla" }).click();
    await expect(page.getByRole("button", { name: "Activarla" })).toBeVisible();
  } finally {
    await quitar();
  }
});

test("al volver de Google sin cuenta en Jauría, «Entrar» lo explica y no queda nada a medias", async ({ page }) => {
  // La galleta la pone «Entrar con Google» antes de ir a Google; aquí se simula la vuelta con el registro cerrado.
  await page.context().addCookies([{ name: "jauria_google", value: "-", url: "http://localhost:3002" }]);
  await page.goto("/auth/confirmar?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed");
  await expect(page).toHaveURL(/\/entrar\?google=sin-cuenta$/);
  await expect(page.getByText("No hay ninguna cuenta de Jauría con ese correo de Google")).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === "jauria_google")).toBe(false);
});

test("en «Rutas», sin entrar, salen las rutas abiertas que ya se hicieron, con su forma y sus km, y se filtran por distancia y dificultad", async ({ page }) => {
  const TITULO = `${TITULO_DE_PRUEBA} ruta hecha ${Date.now() % 100000}`;
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const { data: salida, error } = await servicio
    .from("salidas")
    .insert({
      club_id: club!.id,
      titulo: TITULO,
      fecha: new Date(Date.now() - 20 * 86_400_000).toISOString(),
      punto_encuentro: "Gasolinera de la prueba",
      abierta: true,
      oficial: true,
      ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3], [36.99, -2.2], [36.93, -2.1]],
      dificultad: "facil",
      creado_por: "10000000-0000-4000-8000-000000000001",
    })
    .select("id, ruta_km")
    .single();
  expect(error).toBeNull();
  try {
    // La que viene, con su ruta, también enseña su forma en la tarjeta (sin entrar en ella).
    const { data: viene, error: errorViene } = await servicio
      .from("salidas")
      .insert({
        club_id: club!.id,
        titulo: `${TITULO} (la próxima)`,
        fecha: new Date(Date.now() + 20 * 86_400_000).toISOString(),
        punto_encuentro: "Gasolinera de la prueba",
        abierta: true,
        oficial: true,
        ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3]],
        creado_por: "10000000-0000-4000-8000-000000000001",
      })
      .select("id")
      .single();
    expect(errorViene).toBeNull();
    try {
      await page.goto("/rutas");
      const proxima = page.getByRole("link", { name: new RegExp(`${TITULO} \\(la próxima\\)`) });
      await expect(proxima.getByRole("img", { name: "Forma de la ruta" })).toBeVisible();
    } finally {
      await servicio.from("salidas").delete().eq("id", viene!.id);
    }
    await page.goto("/rutas");
    const hechas = page.getByTestId("rutas-hechas");
    await expect(hechas.getByRole("heading", { name: "Rutas que ya se hicieron" })).toBeVisible();
    const tarjeta = hechas.getByRole("link", { name: new RegExp(TITULO) });
    await expect(tarjeta).toBeVisible();
    await expect(tarjeta.getByRole("img", { name: "Forma de la ruta" })).toBeVisible();
    await expect(tarjeta).toContainText(`${Math.round(Number(salida!.ruta_km))} km`);
    // No dice dónde se quedó.
    await expect(tarjeta).not.toContainText("Gasolinera de la prueba");
    // Es corta: con «Más de 300 km» desaparece, y vuelve con «Hasta 150 km», sin recargar.
    await hechas.getByRole("button", { name: "Más de 300 km" }).click();
    await expect(tarjeta).toHaveCount(0);
    await hechas.getByRole("button", { name: "Hasta 150 km" }).click();
    await expect(tarjeta).toBeVisible();
    // Otra exigente: con «Exigente» solo sale esa, con «Fácil» solo la nuestra (v0.89.34).
    const { data: dura, error: errorDura } = await servicio
      .from("salidas")
      .insert({
        club_id: club!.id,
        titulo: `${TITULO} (la dura)`,
        fecha: new Date(Date.now() - 25 * 86_400_000).toISOString(),
        punto_encuentro: "Gasolinera de la prueba",
        abierta: true,
        oficial: true,
        ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3]],
        dificultad: "exigente",
        creado_por: "10000000-0000-4000-8000-000000000001",
      })
      .select("id")
      .single();
    expect(errorDura).toBeNull();
    try {
      await page.reload();
      const laDura = hechas.getByRole("link", { name: new RegExp(`${TITULO} \\(la dura\\)`) });
      const facil = hechas.getByRole("link").filter({ hasText: TITULO }).filter({ hasNotText: "la dura" });
      await hechas.getByRole("group", { name: "Dificultad" }).getByRole("button", { name: "Exigente" }).click();
      await expect(laDura).toBeVisible();
      await expect(facil).toHaveCount(0);
      await hechas.getByRole("group", { name: "Dificultad" }).getByRole("button", { name: "Fácil" }).click();
      await expect(facil).toBeVisible();
      await expect(laDura).toHaveCount(0);
    } finally {
      await servicio.from("salidas").delete().eq("id", dura!.id);
    }
    await tarjeta.first().click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salida/${salida!.id}$`));
    await expect(page.getByRole("heading", { name: TITULO })).toBeVisible();
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

// «Hacerla con mi club» (v0.89.35): desde la página pública de una ruta abierta de otro club, quien puede crear salidas
// en el suyo la lleva a una salida nueva con el trazado ya puesto. Sin cuenta no sale el botón.
test("desde la página de una ruta abierta de otro club, «Hacerla con…» crea una salida en el tuyo con ese trazado", async ({ page }) => {
  const TITULO = `${TITULO_DE_PRUEBA} ruta para copiar ${Date.now() % 100000}`;
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const { data: original, error } = await servicio
    .from("salidas")
    .insert({
      club_id: club!.id,
      titulo: TITULO,
      fecha: new Date(Date.now() - 10 * 86_400_000).toISOString(),
      punto_encuentro: "Gasolinera de la prueba",
      abierta: true,
      oficial: true,
      ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3], [36.99, -2.2]],
      creado_por: "10000000-0000-4000-8000-000000000001",
    })
    .select("id, ruta_km")
    .single();
  expect(error).toBeNull();
  let copia: string | null = null;
  try {
    await page.goto(`/c/demo/salida/${original!.id}`);
    await expect(page.getByRole("heading", { name: TITULO })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Hacerla con/ })).toHaveCount(0);
    // Sin cuenta: «Entrar para hacerla con mi club o grupo» y, tras entrar, de vuelta aquí (v0.89.36).
    await sinTutorial(page);
    // En el móvil, el texto del botón cabe dentro (se salía por los dos lados, 24/12/2026).
    await page.setViewportSize({ width: 360, height: 780 });
    const entrarParaHacerla = page.getByRole("link", { name: "Entrar para hacerla con mi club o grupo" });
    expect(await entrarParaHacerla.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await entrarParaHacerla.click();
    await page.getByLabel("Email").fill("presidente@norte.test");
    await page.getByLabel("Contraseña").fill(CONTRASENA);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salida/${original!.id}$`));
    await expect(page.getByRole("link", { name: "Entrar para hacerla con mi club o grupo" })).toHaveCount(0);
    // «Guardar para hacerla otro día» (v0.89.42): sale arriba en «Rutas abiertas» y se quita desde la ruta.
    await page.getByRole("button", { name: "Guardar para hacerla otro día" }).click();
    await expect(page.getByText("La tienes guardada: sale arriba en «Rutas abiertas».")).toBeVisible();
    await page.goto("/rutas");
    const guardadas = page.getByRole("region", { name: "Tus rutas guardadas" });
    await guardadas.getByRole("link", { name: new RegExp(TITULO) }).click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salida/${original!.id}$`));
    await page.getByRole("button", { name: "Quitar de guardadas" }).click();
    await expect(page.getByRole("button", { name: "Guardar para hacerla otro día" })).toBeVisible();
    await page.goto("/rutas");
    await expect(page.getByRole("region", { name: "Tus rutas guardadas" })).toHaveCount(0);
    await page.goto(`/c/demo/salida/${original!.id}`);
    await page.getByRole("link", { name: "Hacerla con Moto Club Cabo Mayor" }).click();
    await expect(page).toHaveURL(new RegExp(`/c/ejemplo-norte/salidas/nueva\\?ruta=${original!.id}$`));
    await expect(page.getByText(`Con la ruta de «${TITULO}», de Motoclub Viento Sur`)).toBeVisible();
    await expect(page.getByLabel("Nombre de la salida")).toHaveValue(TITULO);
    const dia = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.locator(`[data-dia="${dia}"]`).click();
    await page.getByLabel("Punto de encuentro", { exact: true }).fill("Gasolinera del norte");
    await page.getByRole("button", { name: "Crear la salida" }).click();
    await page.waitForURL(/\/c\/ejemplo-norte\/salidas\/[0-9a-f-]{36}$/);
    copia = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
    const { data: nueva } = await servicio.from("salidas").select("club_id, ruta_km, ruta_nombre").eq("id", copia).single();
    expect(nueva!.club_id).not.toBe(club!.id);
    expect(Math.round(Number(nueva!.ruta_km))).toBe(Math.round(Number(original!.ruta_km)));
    expect(nueva!.ruta_nombre).toContain("Motoclub Viento Sur");
  } finally {
    if (copia) await servicio.from("salidas").delete().eq("id", copia);
    await servicio.from("salidas").delete().eq("id", original!.id);
  }
});

// Los papeles de la moto en «Mi taller» (v0.89.36, migración 163): se guardan en PDF o foto, se abren desde la app y
// nadie más los ve, ni con el enlace. Al final se quitan (fichero incluido).
test("mi taller: un socio guarda la póliza de su moto, la abre y nadie más puede abrirla", async ({ page, browser, baseURL }) => {
  await entrar(page, "socio2@demo.test");
  await page.goto("/c/demo/taller");
  await page.getByRole("link", { name: /Honda CBR650R/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Honda CBR650R" })).toBeVisible();
  await expect(page.getByText(/Guarda aquí la póliza del seguro/)).toBeVisible();
  const PDF = { name: "poliza-de-prueba.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% papel de prueba\n%%EOF\n") };
  await page.getByText("Póliza del seguro", { exact: true }).click();
  await page.getByLabel("El papel, en PDF o foto").setInputFiles(PDF);
  await page.getByLabel("Detalle (opcional)").last().fill("Compañía de prueba");
  await page.getByRole("button", { name: "Guardar el papel" }).click();
  await expect(page.getByText("Papel guardado.")).toBeVisible();
  const guardados = page.getByRole("list", { name: "Papeles guardados" });
  const enlace = guardados.getByRole("link", { name: /Póliza del seguro/ });
  await expect(enlace).toContainText("Compañía de prueba");
  await expect(enlace).toContainText("PDF");
  const direccion = new URL((await enlace.getAttribute("href"))!, baseURL).toString();
  const abierto = await page.request.get(direccion);
  expect(abierto.status()).toBe(200);
  expect(abierto.headers()["content-type"]).toBe("application/pdf");
  expect((await abierto.body()).toString()).toContain("papel de prueba");

  // Otra persona del club, aunque sea de la junta, no lo abre ni con el enlace.
  const otra = await browser.newContext({ baseURL });
  const junta = await otra.newPage();
  await entrar(junta, "junta@demo.test");
  expect((await junta.request.get(direccion)).status()).toBe(404);
  await otra.close();

  // «Llévate tus datos» lo lleva dentro, tal cual se subió.
  const zip = await page.request.get("/mis-datos");
  const { unzipSync, strFromU8 } = await import("fflate");
  const dentro = unzipSync(new Uint8Array(await zip.body()));
  expect(strFromU8(dentro["papeles/Honda CBR650R - Póliza del seguro.pdf"]!)).toContain("papel de prueba");

  // Un fichero que no es un PDF ni una foto no vale.
  await page.getByLabel("El papel, en PDF o foto").setInputFiles({ name: "papel.pdf", mimeType: "application/pdf", buffer: Buffer.from("no soy un pdf") });
  await page.getByRole("button", { name: "Guardar el papel" }).click();
  await expect(page.getByText(/Ese fichero no vale/)).toBeVisible();

  // Se quita, y con él el fichero.
  await guardados.getByRole("button", { name: "Quitar", exact: true }).click();
  await expect(guardados).toHaveCount(0);
  expect((await page.request.get(direccion)).status()).toBe(404);
});

// «La vuelven a hacer» (v0.89.43): una ruta ya hecha que el club vuelve a poner (mismo nombre, abierta) lleva a la
// próxima, en su página y en «Tus rutas guardadas».
test("una ruta ya hecha avisa de que el club la vuelve a hacer, también en tus rutas guardadas y en tu inicio", async ({ page }) => {
  const TITULO = `${TITULO_DE_PRUEBA} ruta que vuelve ${Date.now() % 100000}`;
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const comun = { club_id: club!.id, punto_encuentro: "Gasolinera de la prueba", abierta: true, oficial: true, ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3]], creado_por: "10000000-0000-4000-8000-000000000001" };
  const { data: hecha } = await servicio.from("salidas").insert({ ...comun, titulo: TITULO, fecha: new Date(Date.now() - 30 * 86_400_000).toISOString() }).select("id").single();
  const { data: proxima } = await servicio.from("salidas").insert({ ...comun, titulo: TITULO.toUpperCase(), fecha: new Date(Date.now() + 9 * 86_400_000).toISOString() }).select("id").single();
  try {
    await page.goto(`/c/demo/salida/${hecha!.id}`);
    await page.getByRole("link", { name: /La vuelven a hacer/ }).click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salida/${proxima!.id}$`));
    await expect(page.getByRole("link", { name: /La vuelven a hacer/ })).toHaveCount(0);

    await entrarEnNorte(page, "presidente@norte.test");
    await page.goto(`/c/demo/salida/${hecha!.id}`);
    await page.getByRole("button", { name: "Guardar para hacerla otro día" }).click();
    await expect(page.getByText("La tienes guardada: sale arriba en «Rutas abiertas».")).toBeVisible();
    await page.goto("/rutas");
    const tarjeta = page.getByRole("region", { name: "Tus rutas guardadas" }).getByRole("link", { name: new RegExp(TITULO) });
    await expect(tarjeta).toContainText("Vuelve el");
    await expect(tarjeta).toHaveAttribute("href", `/c/demo/salida/${proxima!.id}`);
    // Y en el Inicio de su propio club, aunque la ruta sea de otro: a un toque de apuntarse.
    await page.goto("/c/ejemplo-norte/inicio");
    const aviso = page.getByRole("region", { name: "Vuelve una ruta que guardaste" }).getByRole("link", { name: new RegExp(TITULO) });
    await expect(aviso).toContainText("Motoclub Viento Sur");
    await expect(aviso).toHaveAttribute("href", `/c/demo/salida/${proxima!.id}`);
  } finally {
    await servicio.from("salidas").delete().in("id", [hecha!.id, proxima!.id]);
  }
});

// «Repetirla otro día» (v0.89.47): desde una salida ya hecha, otra igual con todo puesto menos el día. Y la de antes avisa
// de que vuelve. Al final se borran las dos.
test("un jefe de ruta repite una salida ya hecha con todo puesto menos el día", async ({ page }) => {
  const TITULO = `${TITULO_DE_PRUEBA} para repetir ${Date.now() % 100000}`;
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const { data: original, error } = await servicio
    .from("salidas")
    .insert({
      club_id: club!.id,
      titulo: TITULO,
      fecha: new Date(Date.now() - 20 * 86_400_000).toISOString(),
      punto_encuentro: "Venta de la prueba",
      encuentro_lat: 36.84,
      encuentro_lon: -2.46,
      plazas: 12,
      descripcion: "Detalles de la prueba",
      abierta: true,
      oficial: true,
      ruta: [[36.84, -2.46], [36.9, -2.4], [36.95, -2.3], [36.99, -2.2]],
      paradas: [{ tipo: "desayuno", km: 10, minutos: 45, sitio: "Bar de la prueba" }],
      creado_por: "10000000-0000-4000-8000-000000000004",
    })
    .select("id, ruta_km")
    .single();
  expect(error).toBeNull();
  let copia: string | null = null;
  try {
    await entrar(page, "ruta@demo.test");
    await page.goto(`/c/demo/salidas/${original!.id}`);
    await page.getByRole("link", { name: "Repetirla otro día" }).click();
    await expect(page).toHaveURL(new RegExp(`/c/demo/salidas/nueva\\?repetir=${original!.id}$`));
    await expect(page.getByText(`Repites «${TITULO}»`)).toBeVisible();
    await expect(page.getByLabel("Nombre de la salida")).toHaveValue(TITULO);
    await expect(page.getByLabel("Punto de encuentro", { exact: true })).toHaveValue("Venta de la prueba");
    await expect(page.getByLabel("Plazas")).toHaveValue("12");
    await expect(page.getByLabel("Detalles (opcional)")).toHaveValue("Detalles de la prueba");
    const dia = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
    if ((await page.locator(`[data-dia="${dia}"]`).count()) === 0) await page.getByRole("button", { name: "Mes siguiente" }).click();
    await page.locator(`[data-dia="${dia}"]`).click();
    await page.getByRole("button", { name: "Crear la salida" }).click();
    await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
    copia = /salidas\/([0-9a-f-]{36})/.exec(page.url())![1]!;
    expect(copia).not.toBe(original!.id);
    const { data: nueva } = await servicio.from("salidas").select("titulo, encuentro_lat, plazas, abierta, ruta_km, paradas").eq("id", copia).single();
    expect(nueva!.titulo).toBe(TITULO);
    expect(Number(nueva!.encuentro_lat)).toBeCloseTo(36.84);
    expect(nueva!.plazas).toBe(12);
    expect(nueva!.abierta).toBe(true);
    expect(Math.round(Number(nueva!.ruta_km))).toBe(Math.round(Number(original!.ruta_km)));
    expect(JSON.stringify(nueva!.paradas)).toContain("Bar de la prueba");
    // La de antes, en su página abierta, ya lleva a la nueva.
    await page.goto(`/c/demo/salida/${original!.id}`);
    await expect(page.getByRole("link", { name: /La vuelven a hacer/ })).toHaveAttribute("href", new RegExp(copia));
  } finally {
    if (copia) await servicio.from("salidas").delete().eq("id", copia);
    await servicio.from("salidas").delete().eq("id", original!.id);
  }
});

// Las rutas abiertas, en tu calendario (v0.89.50): de toda España o de una provincia, para quien no tiene grupo. El
// fichero lo pide el servidor del calendario, sin sesión. Al final se borra la salida de prueba.
test("las rutas abiertas se llevan al calendario, de toda España o de una provincia", async ({ page, request }) => {
  const TITULO = `${TITULO_DE_PRUEBA} ruta al calendario ${Date.now() % 100000}`;
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: club } = await servicio.from("clubes").select("id").eq("slug", "demo").single();
  const { data: salida } = await servicio
    .from("salidas")
    .insert({ club_id: club!.id, titulo: TITULO, fecha: new Date(Date.now() + 8 * 86_400_000).toISOString(), punto_encuentro: "Gasolinera de la prueba", abierta: true, oficial: true, creado_por: "10000000-0000-4000-8000-000000000001" })
    .select("id")
    .single();
  try {
    await page.goto("/rutas");
    const calendario = page.getByRole("region", { name: "Las rutas abiertas, en tu calendario" });
    await expect(calendario).toContainText("de toda España");
    await expect(calendario.getByRole("link", { name: "iPhone y otros calendarios" })).toHaveAttribute("href", /^webcal:\/\/.+\/rutas\/calendario\.ics$/);
    // En la página de la provincia, el de esa provincia.
    await page.goto("/clubes/almeria");
    const deAlmeria = page.getByRole("region", { name: "Las rutas abiertas, en tu calendario" });
    await expect(deAlmeria).toContainText("de Almería");
    await expect(deAlmeria.getByRole("link", { name: "iPhone y otros calendarios" })).toHaveAttribute("href", /\/rutas\/calendario\.ics\?provincia=almeria$/);

    const toda = await request.get("/rutas/calendario.ics");
    expect(toda.headers()["content-type"]).toContain("text/calendar");
    expect(await toda.text()).toContain(TITULO);
    expect(await (await request.get("/rutas/calendario.ics?provincia=almeria")).text()).toContain(TITULO);
    const otra = await (await request.get("/rutas/calendario.ics?provincia=cantabria")).text();
    expect(otra).toContain("BEGIN:VCALENDAR");
    expect(otra).not.toContain(TITULO);
    expect((await request.get("/rutas/calendario.ics?provincia=atlantida")).status()).toBe(404);
  } finally {
    await servicio.from("salidas").delete().eq("id", salida!.id);
  }
});

// El muro de pegatinas (v0.89.24): el club sube la suya, no sale hasta que la administración la acepta y entonces sale
// en la portada de Jauría. Al final se deja como estaba (sin pegatina ni el mensaje del equipo en el chat).
test("el club manda su pegatina y sale en el muro cuando la administración la acepta", async ({ page, browser }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const CLUB = "c0000000-0000-4000-8000-000000000001";
  try {
    await entrar(page, "presidente@demo.test");
    await page.goto("/c/demo/junta/web");
    await page.getByLabel("Elegir la foto de la pegatina").setInputFiles(FOTO);
    await page.getByRole("button", { name: "Enviar la pegatina" }).click();
    await expect(page.getByText("Pegatina enviada.")).toBeVisible();
    await page.reload();
    await expect(page.getByText(/^Pendiente:/)).toBeVisible();

    // Sin aceptar, la portada no la enseña.
    const fuera = await browser.newContext();
    const visitante = await fuera.newPage();
    // Con `?q=`, la de este momento: la guardada puede recordar la de una pasada anterior de esta prueba.
    await visitante.goto("/?q=");
    await expect(visitante.getByRole("img", { name: "Pegatina de Motoclub Viento Sur" })).toHaveCount(0);

    // La administración la acepta.
    const otra = await browser.newContext();
    const admin = await otra.newPage();
    admin.on("dialog", (d) => void d.accept().catch(() => {}));
    await entrarComoAdmin(admin);
    await expect(admin.getByRole("link", { name: /pegatina espera tu visto bueno/ })).toBeVisible();
    await admin.goto("/admin/pegatinas");
    await admin.getByRole("button", { name: "Aceptar: que salga en el muro" }).click();
    // Pasa a «Ya revisadas», como «En el muro».
    await expect(admin.getByText("En el muro", { exact: true })).toBeVisible();
    await otra.close();

    // Ya sale en el muro y lleva a la web del club. Se pregunta primero al servidor: la portada guardada se rehace al
    // aceptarla. (Con `next start` el navegador puede enseñar su copia de antes; en Vercel no la guarda.)
    expect(await (await visitante.request.get("/")).text()).toContain("El muro de pegatinas");
    await visitante.goto("/");
    await visitante.reload();
    await expect(visitante.getByRole("heading", { name: "El muro de pegatinas" })).toBeVisible();
    await visitante.getByRole("img", { name: "Pegatina de Motoclub Viento Sur" }).click();
    await expect(visitante).toHaveURL(/\/c\/demo$/);
    await fuera.close();

    // El club ve que está aceptada y la puede quitar.
    await page.reload();
    await expect(page.getByText("Aceptada: ya sale en el muro.")).toBeVisible();
    await page.getByRole("button", { name: "Quitar la pegatina" }).click();
    await expect(page.getByRole("button", { name: "Enviar la pegatina" })).toBeVisible();
  } finally {
    await servicio.from("pegatinas").delete().eq("club_id", CLUB);
    await servicio.from("chat_mensajes").delete().eq("club_id", CLUB).like("texto", "%muro de pegatinas%");
  }
});

test("al confirmar con la contraseña (borrar la cuenta) también frena a los 5 fallos", async ({ page }) => {
  const EMAIL = "socio3@demo.test";
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const huellaEmail = createHash("sha256").update(`jauria:${EMAIL}`).digest("hex");
  try {
    await entrar(page, EMAIL);
    await page.goto("/c/demo/perfil/cuenta");
    // Siempre con una contraseña mala: si el freno fallase, la cuenta no se borra.
    for (let i = 0; i < 6; i++) {
      await page.getByLabel("Tu contraseña, para confirmar").fill(`no-es-esta-${i}`);
      await page.getByRole("checkbox", { name: "Sí, quiero borrar mi cuenta y todo lo mío" }).check();
      await page.getByRole("button", { name: "Borrar mi cuenta para siempre" }).click();
      await expect(page.getByText(i < 5 ? "La contraseña no es correcta." : /Demasiados intentos fallidos/)).toBeVisible();
    }
  } finally {
    await servicio.from("intentos_entrada").delete().eq("email_huella", huellaEmail);
  }
});

test("los avisos del móvil se encienden de un toque, y «Ahora no» los calla", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // El navegador de las pruebas trae los avisos bloqueados: se le hace preguntar, como un móvil.
  await page.addInitScript(() => {
    let permiso = "default";
    Object.defineProperty(Notification, "permission", { get: () => permiso });
    Notification.requestPermission = async () => (permiso = "granted") as NotificationPermission;
  });
  await entrar(page, "socio2@demo.test");
  const { data: gente } = await servicio.auth.admin.listUsers({ perPage: 1000 });
  const yo = gente.users.find((u) => u.email === "socio2@demo.test");
  const antes = await servicio.from("preferencias_avisos").select("*").eq("usuario_id", yo!.id).maybeSingle();
  const pregunta = page.getByRole("region", { name: "Avisos en el móvil" });
  try {
    await expect(pregunta).toBeVisible();
    await pregunta.getByRole("button", { name: "Ahora no" }).click();
    await expect(pregunta).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(pregunta).toHaveCount(0);
    await page.evaluate(() => localStorage.removeItem("jauria:avisos-luego"));
    await page.reload();
    await pregunta.getByRole("button", { name: "Sí, avísame" }).click();
    await expect(page.getByRole("status").filter({ hasText: /te aviso en este móvil|Queda encendido/ })).toBeVisible();
    await expect(async () => {
      const { data } = await servicio.from("preferencias_avisos").select("en_pantalla, chat_general, sede").eq("usuario_id", yo!.id).single();
      expect(data).toEqual({ en_pantalla: true, chat_general: true, sede: true });
    }).toPass();
    // La casilla de «Avisos» sale ya marcada.
    await page.goto("/c/demo/avisos");
    await expect(page.getByLabel(/^Aviso en la pantalla del móvil/)).toBeChecked();
  } finally {
    await servicio.from("preferencias_avisos").delete().eq("usuario_id", yo!.id);
    if (antes.data) await servicio.from("preferencias_avisos").insert(antes.data);
  }
});

test("la campana baja al mirar los avisos, y lo de cada salida sigue marcado en el menú", async ({ page }) => {
  await entrar(page, "presidente@demo.test");
  const campana = page.getByRole("link", { name: /^Avisos: \d+ sin ver$/ }).filter({ visible: true });
  await expect(campana).toBeVisible();
  await campana.click();
  await expect(page.getByRole("heading", { level: 1, name: "Avisos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Darlo todo por visto" })).toBeVisible();
  await expect(campana).toHaveCount(0);
  await page.goto("/c/demo/perfil");
  await expect(page.getByRole("link", { name: "Avisos", exact: true }).filter({ visible: true })).toBeVisible();
  await expect(campana).toHaveCount(0);
});

test("una salida se crea con el nombre, el día y el sitio, sin bajar hasta el final", async ({ page }) => {
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await entrar(page, "ruta@demo.test");
  await page.goto("/c/demo/salidas/nueva");
  const titulo = `Salida corta ${Date.now()}`;
  await page.getByLabel("Nombre de la salida").fill(titulo);
  await page.getByRole("button", { name: /^Mañana/ }).click();
  await page.getByLabel("Punto de encuentro", { exact: true }).fill("Bar de la plaza");
  try {
    // Un toque doble no crea dos.
    await page.getByRole("button", { name: "Crearla así" }).dblclick();
    await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
    const { count } = await servicio.from("salidas").select("id", { count: "exact", head: true }).eq("titulo", titulo);
    expect(count).toBe(1);
  } finally {
    await servicio.from("salidas").delete().eq("titulo", titulo);
  }
});

test("en una salida, de qué va y quién va salen antes que las alturas y el tiempo", async ({ page }) => {
  await entrar(page, "socio@demo.test");
  await page.goto("/c/demo/salidas");
  await page.getByRole("link", { name: /Ruta de los pueblos blancos/ }).first().click();
  const van = await page.getByRole("heading", { name: /^Van? \d+$/ }).boundingBox();
  const alturas = await page.getByRole("heading", { name: "Cómo es la ruta" }).boundingBox();
  expect(van!.y).toBeLessThan(alturas!.y);
});

test("al corregir una salida o el perfil, «Guardar» se queda a la vista en cuanto cambias algo", async ({ page }) => {
  await entrar(page, "ruta@demo.test");
  const crear = async () => {
    await page.goto("/c/demo/salidas/nueva");
    await page.getByLabel("Nombre de la salida").fill(`Salida para corregir ${Date.now()}`);
    await page.getByRole("button", { name: /^Mañana/ }).click();
    await page.getByLabel("Punto de encuentro", { exact: true }).fill("Bar de la plaza");
    await page.getByRole("button", { name: "Crearla así" }).click();
    await page.waitForURL(/\/c\/demo\/salidas\/[0-9a-f-]{36}$/);
    return page.url().split("/").pop()!;
  };
  const id = await crear();
  const servicio = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    await page.goto(`/c/demo/salidas/${id}/editar`);
    const guardar = page.getByRole("button", { name: "Guardar cambios" });
    await expect(guardar).toBeAttached();
    // Sin tocar nada, el botón sigue en su sitio, al final (y se espera a que el mapa se asiente).
    await page.waitForTimeout(1500);
    await expect(guardar).not.toBeInViewport();
    // La hora se guarda en un campo escondido: también cuenta como cambio.
    await page.getByRole("button", { name: "10:30", exact: true }).first().click();
    await expect(guardar).toBeInViewport();
    // Al dejarlo como estaba, vuelve a su sitio.
    await page.getByRole("button", { name: "9:00", exact: true }).first().click();
    await expect(guardar).not.toBeInViewport();
    await page.getByRole("button", { name: "10:30", exact: true }).first().click();
    await guardar.click();
    await page.waitForURL(new RegExp(`/c/demo/salidas/${id}$`));
    await expect(page.getByText(/10:30\s?h/).first()).toBeVisible();
  } finally {
    await servicio.from("salidas").delete().eq("id", id);
  }

  await page.goto("/c/demo/perfil#mis-datos");
  const guardarPerfil = page.getByRole("button", { name: "Guardar perfil" });
  await expect(guardarPerfil).not.toBeInViewport();
  const mote = page.getByLabel("Mote (opcional)");
  const deAntes = await mote.inputValue();
  await mote.fill("Martuki la rápida");
  await expect(guardarPerfil).toBeInViewport();
  await guardarPerfil.click();
  // La respuesta sale junto al botón, sin tener que bajar a buscarla.
  await expect(page.getByRole("status").filter({ hasText: /guardad/i })).toBeInViewport();
  await mote.fill(deAntes);
  await guardarPerfil.click();
  await expect(mote).toHaveValue(deAntes);
  await expect(page.getByRole("status").filter({ hasText: /guardad/i })).toBeInViewport();
});

test("al pasar de campo en campo, ni el menú ni «Guardar» tapan donde estás", async ({ page }) => {
  await entrar(page, "socio2@demo.test");
  await page.goto("/c/demo/perfil#mis-datos");
  await page.getByLabel("Mote (opcional)").fill("Prueba de foco");
  await expect(page.locator("[data-guardar-pegado]")).toBeVisible();
  for (const campo of ["localidad", "sobre_mi", "telefono", "emergencia_telefono"]) {
    await page.locator(`#${campo}`).focus();
    // Entero a la vista: el punto de abajo del campo es el campo, y no lo que haya pegado encima.
    await expect
      .poll(() =>
        page.locator(`#${campo}`).evaluate((e) => {
          const r = e.getBoundingClientRect();
          return document.elementFromPoint(r.left + r.width / 2, r.bottom - 3) === e;
        }),
      )
      .toBe(true);
  }
});

test("las pantallas de socios no se bajan de entrada la pieza de la base de datos ni la biblioteca entera de botones", async ({ page }) => {
  await entrar(page, "socio2@demo.test");
  const pesadas: string[] = [];
  page.on("response", async (r) => {
    if (!r.url().includes("/_next/static/chunks/")) return;
    const texto = await r.text().catch(() => "");
    if (/GoTrueClient|NavigationMenuContent/.test(texto)) pesadas.push(r.url());
  });
  await page.goto("/c/demo/inicio", { waitUntil: "networkidle" });
  await page.goto("/c/demo/socios", { waitUntil: "networkidle" });
  expect(pesadas).toEqual([]);
});
