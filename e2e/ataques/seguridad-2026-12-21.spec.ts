import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { como, GRUPO, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Revisión de seguridad del 21/12/2026 (Javi: «Quiero que no me hackeen la aplicación»). Lo arreglado ese día:
// envíos desde otra web, cron con su clave, enlace de entrada que caduca, contraseñas flojas, vigilancia solo para la
// administración, cabeceras y ficheros que no se sirven.

const APP = "http://localhost:3002";

test.describe("envíos desde otra web (CSRF)", () => {
  for (const origen of ["https://malo.example", "null", "http://localhost:3002.malo.example"]) {
    test(`un envío con Origin «${origen}» no pasa`, async ({ request }) => {
      const metricas = await request.post(`${APP}/api/metricas`, { headers: { Origin: origen }, data: [] });
      expect(metricas.status(), `ROTO: /api/metricas acepta un envío de ${origen}`).toBe(403);
      const accion = await request.post(`${APP}/entrar`, { headers: { Origin: origen, "Next-Action": "0".repeat(40) }, form: { email: "x" } });
      expect(accion.status(), `ROTO: una acción de la app acepta un envío de ${origen}`).toBe(403);
      const fotos = await request.post(`${APP}/api/fotos`, { headers: { Origin: origen, Authorization: "Bearer x" }, multipart: { carpeta: "x" } });
      expect(fotos.status(), `ROTO: /api/fotos acepta un envío de ${origen}`).toBe(403);
    });
  }

  test("desde la propia app y sin Origin (app de Android, base de datos) sí pasa", async ({ request }) => {
    expect((await request.post(`${APP}/api/metricas`, { headers: { Origin: APP }, data: [] })).status()).toBe(204);
    expect((await request.post(`${APP}/api/metricas`, { data: [] })).status()).toBe(204);
  });
});

test.describe("puertas sin llave", () => {
  test("el cron de correos no arranca sin su clave ni con una parecida", async ({ request }) => {
    for (const cabecera of [undefined, "Bearer ", "Bearer prueba-loca", "Bearer prueba-local-y-algo", "prueba-local"]) {
      const r = await request.get(`${APP}/api/cron/correos`, { headers: cabecera === undefined ? {} : { Authorization: cabecera } });
      expect(r.status(), `ROTO: el cron arranca con «${cabecera}»`).toBe(401);
    }
  });

  test("la administración no se ve sin sesión", async ({ request }) => {
    for (const ruta of ["/admin", "/admin/usuarios", "/admin/taller/datos"]) {
      const r = await request.get(`${APP}${ruta}`, { maxRedirects: 0 });
      expect([302, 303, 307, 401, 404], `ROTO: ${ruta} contesta ${r.status()} sin sesión`).toContain(r.status());
    }
  });

  test("ficheros de la app que no se sirven", async ({ request }) => {
    for (const ruta of ["/.env", "/.env.local", "/.git/config", "/package.json", "/next.config.ts", "/supabase/seed.sql", "/.vercel/project.json"]) {
      expect((await request.get(`${APP}${ruta}`)).status(), `ROTO: se sirve ${ruta}`).toBe(404);
    }
  });

  test("cabeceras de seguridad en todas las páginas", async ({ request }) => {
    const r = await request.get(`${APP}/entrar`);
    const c = r.headers();
    expect(c["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(c["content-security-policy"]).toContain("object-src 'none'");
    expect(c["strict-transport-security"]).toContain("max-age=");
    expect(c["x-frame-options"]).toBe("DENY");
    expect(c["x-content-type-options"]).toBe("nosniff");
    expect(c["x-powered-by"], "no se dice con qué está hecha").toBeUndefined();
  });
});

test.describe("vigilancia: solo la administración", () => {
  for (const papel of ["socio", "presidencia", "loLleva", "adminSinCodigo"] as const) {
    test(`${papel} no ve la vigilancia`, async () => {
      const yo = await como(papel);
      aguanta(`${papel} lee admin_vigilancia`, await yo.rpc("admin_vigilancia"), { bloqueado: true });
    });
  }
  test("sin sesión tampoco", async () => {
    aguanta("visitante lee admin_vigilancia", await visitante().rpc("admin_vigilancia"), { bloqueado: true });
  });
});

test.describe("enlace de entrada que caduca", () => {
  let token = "";
  test.beforeAll(async () => {
    const yo = await como("loLleva");
    const { data, error } = await yo.rpc("enlace_entrada_abrir", { p_club: GRUPO, p_nuevo: true });
    expect(error, error?.message).toBeNull();
    token = data as string;
  });
  test.afterAll(() => {
    sql(`update public.enlaces_entrada set activo = false, cambiado_en = now() where club_id = '${GRUPO}'`);
  });

  test("a los 91 días no vale, ni para verlo ni para entrar; alargado vuelve a valer", async () => {
    sql(`update public.enlaces_entrada set cambiado_en = now() - interval '91 days' where club_id = '${GRUPO}'`);
    const { data } = await visitante().rpc("enlace_entrada_ver", { p_token: token });
    expect((data as { valida: boolean }[])[0]?.valida, "ROTO: un enlace de hace 91 días sigue valiendo").toBe(false);
    const fuera = await como("socio"); // del club, no del grupo
    aguanta("entrar en el grupo con un enlace caducado", await fuera.rpc("enlace_entrada_aceptar", { p_token: token }), { rechazo: true, hint: "JAU040" });
    // Alguien que no lleva a la gente no puede alargarlo.
    aguanta("un miembro alarga el enlace", await (await como("miembroGrupo")).rpc("enlace_entrada_abrir", { p_club: GRUPO, p_nuevo: false }), {
      rechazo: true,
      hint: "JAU049",
    });
    await (await como("loLleva")).rpc("enlace_entrada_abrir", { p_club: GRUPO, p_nuevo: false });
    const { data: otra } = await visitante().rpc("enlace_entrada_ver", { p_token: token });
    expect((otra as { valida: boolean }[])[0]?.valida).toBe(true);
  });

  test("pantalla: contraseñas flojas no se aceptan al crear la cuenta", async ({ page }) => {
    for (const [clave, aviso] of [
      ["12345678", "de las primeras que prueba"],
      ["aaaaaaaa", "de las primeras que prueba"],
      ["Contraseña", "de las primeras que prueba"],
      ["floja.pruebas2026", "no puede llevar dentro tu email"],
    ] as const) {
      await page.goto(`/c/auditoria-grupo/entra/${token}`);
      await page.getByLabel("Nombre y apellidos").fill("Persona de Prueba");
      await page.getByLabel("Email").fill(`floja.pruebas-${Date.now()}@aud.test`);
      await page.getByLabel("Contraseña").fill(clave);
      await page.getByRole("button", { name: "Crear mi cuenta y entrar" }).click();
      await expect(page.getByText(aviso, { exact: false }), `ROTO: se acepta la contraseña «${clave}»`).toBeVisible();
    }
    expect(sql(`select count(*) from auth.users where email like 'floja.pruebas-%'`)[0], "ROTO: se ha creado una cuenta con contraseña floja").toBe("0");
  });
});

test("las cuentas de prueba siguen entrando (la revisión no rompe la entrada)", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("Email").fill(PERSONAS.socia.email);
  await page.getByLabel("Contraseña").fill("Jauria-local-2026");
  await page.getByRole("button", { name: /^Entrar$/ }).click();
  await page.waitForURL(/\/c\//);
});
