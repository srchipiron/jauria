import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";

// Lo cambiado el 2/12/2026: retirar la foto de otra moto (94), la plantilla del taller (95-96), cómo te nombramos (97)
// y la vitrina de logros.

test.describe("retirar la foto de otra moto", () => {
  test("solo la junta de su club; ni un socio ni la junta de otro club", async () => {
    const rafa = await como("miembroGrupo");
    const moto = await rafa.from("motos").insert({ usuario_id: PERSONAS.miembroGrupo.id, nombre: "Ataque: moto de Rafa" }).select("id").single();
    expect(moto.error, moto.error?.message).toBeNull();
    try {
      for (const papel of ["socio", "junta", "presidencia", "miembro2Grupo"] as const) {
        const r = await (await como(papel)).rpc("moderar_foto_moto", { p_moto: moto.data!.id });
        aguanta(`${papel} retira la foto de una moto de Rafa`, r, { rechazo: true });
      }
    } finally {
      await rafa.from("motos").delete().eq("id", moto.data!.id);
    }
  });
});

test.describe("el taller de los agentes", () => {
  test("ni con sesión ni sin ella se contrata, despide o apunta", async () => {
    const intentos = [
      ["taller_contratar", { p_id: "colado", p_apodo: "Colado", p_nombre: "x", p_color: "#000000", p_que: "x", p_motivo: "x" }],
      ["taller_despedir", { p_id: "rompedor", p_motivo: "por pesado" }],
      ["admin_taller", {}],
    ] as const;
    for (const quien of ["visitante", "presidencia", "adminSinCodigo"] as const) {
      const cliente = quien === "visitante" ? visitante() : await como(quien);
      for (const [fn, args] of intentos) {
        const r = await cliente.rpc(fn, args);
        aguanta(`${quien} llama a ${fn}`, r, { rechazo: true });
      }
    }
  });
});

test.describe("cómo te nombramos", () => {
  test("cada uno el suyo y solo m o f", async () => {
    const yo = await como("socio");
    const otro = await yo.from("perfiles").update({ genero: "f" }).eq("id", PERSONAS.socia.id).select("id");
    aguanta("socio cambia el género de Laura", otro, { nada: true });
    for (const raro of ["x", "M", "", "<b>f</b>", "f".repeat(500)]) {
      const r = await yo.from("perfiles").update({ genero: raro }).eq("id", PERSONAS.socio.id).select("id");
      aguanta(`socio se pone género «${raro.slice(0, 20)}»`, r, { rechazo: true });
    }
    await yo.from("perfiles").update({ genero: null }).eq("id", PERSONAS.socio.id);
  });
});

test.describe("vitrina de logros", () => {
  test("no se cuelan claves raras ni en la vitrina de otro", async () => {
    const yo = await como("socio");
    for (const claves of [["a", "b", "c", "d"], ["x".repeat(41)], ["<script>"], ["Campeon"]]) {
      const r = await yo.from("logros_destacados").upsert({ club_id: CLUB, usuario_id: PERSONAS.socio.id, claves }).select("claves");
      aguanta(`socio pone en su vitrina ${JSON.stringify(claves).slice(0, 40)}`, r, { rechazo: true });
    }
    const ajena = await yo.from("logros_destacados").upsert({ club_id: CLUB, usuario_id: PERSONAS.socia.id, claves: [] }).select("claves");
    aguanta("socio toca la vitrina de Laura", ajena, { bloqueado: true });
    const simpa = await (await como("simpatizante"))
      .from("logros_destacados")
      .insert({ club_id: CLUB, usuario_id: PERSONAS.simpatizante.id, claves: ["campeon"] })
      .select("claves");
    aguanta("simpatizante se hace vitrina", simpa, { bloqueado: true });
  });

  test("pantalla: un logro que no tienes, puesto por la API, no sale en tu ficha", async ({ page }) => {
    const yo = await como("socio");
    await yo.from("logros_destacados").upsert({ club_id: CLUB, usuario_id: PERSONAS.socio.id, claves: ["campeon", "pionero"] });
    try {
      // Laura mira la ficha de Miguel.
      await page.goto("/entrar");
      await page.getByLabel("Email").fill(PERSONAS.socia.email);
      await page.getByLabel("Contraseña").fill("Jauria-local-2026");
      await page.getByRole("button", { name: /^Entrar$/ }).click();
      await page.waitForURL(/\/c\//);
      await page.goto(`/c/auditoria-club/socios/${PERSONAS.socio.id}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText("Campeón de temporada"), "ROTO: la ficha enseña un logro que no tiene").toHaveCount(0);
    } finally {
      await yo.from("logros_destacados").delete().eq("club_id", CLUB).eq("usuario_id", PERSONAS.socio.id);
    }
  });
});
