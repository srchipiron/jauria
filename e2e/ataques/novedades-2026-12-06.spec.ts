import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 7/12/2026: lo cambiado el 6/12. Avisos con la app cerrada (migración 115), las cuentas del club (116),
// «Llévate tus datos» (117) y la ficha antirrobo con el cartel de «moto robada» (118).

const P = PERSONAS;
let motoLaura = "";
let motoMiguel = "";

test.beforeAll(async () => {
  for (const [papel, nombre] of [["socia", "Ataque: moto de Laura"], ["socio", "Ataque: moto de Miguel"]] as const) {
    const r = await (await como(papel)).from("motos").insert({ usuario_id: P[papel].id, nombre }).select("id").single();
    expect(r.error, r.error?.message).toBeNull();
    if (papel === "socia") motoLaura = r.data!.id as string;
    else motoMiguel = r.data!.id as string;
  }
});
test.afterAll(() => {
  sql(`delete from public.motos where id in ('${motoLaura}', '${motoMiguel}');
       delete from public.suscripciones_avisos where endpoint like 'https://ataque.push.services.mozilla.com/%';
       delete from public.movimientos where concepto like 'Ataque%';`);
});

test.describe("ficha antirrobo y cartel de moto robada", () => {
  test("nadie hace ni lee la ficha de la moto de otro", async () => {
    const yo = await como("socio");
    aguanta("Miguel hace la ficha de la moto de Laura", await yo.from("motos_antirrobo").insert({ moto_id: motoLaura, color: "rojo" }).select("moto_id"), { rechazo: true });
    const laura = await como("socia");
    const suya = await laura.from("motos_antirrobo").insert({ moto_id: motoLaura, bastidor: "VBKJGJ40JPC123456", color: "rojo" }).select("moto_id");
    expect(suya.error, suya.error?.message).toBeNull();
    for (const papel of ["socio", "junta", "presidencia"] as const) {
      aguanta(`${papel} lee la ficha antirrobo de Laura`, await (await como(papel)).from("motos_antirrobo").select("*").eq("moto_id", motoLaura), { nada: true });
    }
    aguanta("visitante lee fichas antirrobo", await visitante().from("motos_antirrobo").select("*"), { bloqueado: true });
  });

  test("no se cambia el cartel ni se pasa la ficha a otra moto", async () => {
    const laura = await como("socia");
    await laura.from("motos_antirrobo").upsert({ moto_id: motoLaura, color: "rojo" });
    aguanta("Laura se pone un cartel elegido", await laura.from("motos_antirrobo").update({ cartel: "0".repeat(32) }).eq("moto_id", motoLaura).select("moto_id"), { rechazo: true });
    await laura.from("motos_antirrobo").update({ moto_id: motoMiguel }).eq("moto_id", motoLaura);
    const [duena] = sql(`select usuario_id from public.motos_antirrobo where moto_id = '${motoMiguel}'`);
    expect(duena, "ROTO: la ficha de Laura acaba colgada de la moto de Miguel").toBeUndefined();
  });

  test("el cartel solo se ve mientras está robada, y nunca adivinándolo", async () => {
    const [cartel] = sql(`select cartel from public.motos_antirrobo where moto_id = '${motoLaura}'`);
    const v = visitante();
    const sin = await v.rpc("moto_robada", { p_cartel: cartel });
    expect(sin.data, "ROTO: el cartel enseña la moto sin estar robada").toBeNull();
    for (const raro of ["", "%", "0".repeat(32), "' or 1=1 --", (cartel ?? "").toUpperCase()]) {
      const r = await v.rpc("moto_robada", { p_cartel: raro });
      expect(r.data, `ROTO: moto_robada(«${raro.slice(0, 12)}») enseña algo`).toBeNull();
    }
    await (await como("socia")).from("motos_antirrobo").update({ robada_en: "2026-12-05", robada_donde: "Níjar", contacto: "600111222" }).eq("moto_id", motoLaura);
    const con = await v.rpc("moto_robada", { p_cartel: cartel });
    expect(con.data, "Con la moto robada, el cartel debería verse").not.toBeNull();
    // Recuperada: deja de verse.
    await (await como("socia")).from("motos_antirrobo").update({ robada_en: null }).eq("moto_id", motoLaura);
    const otra = await v.rpc("moto_robada", { p_cartel: cartel });
    expect(otra.data, "ROTO: el cartel se sigue viendo con la moto recuperada").toBeNull();
  });

  test("el cartel de alguien de un club privado no dice el club", async () => {
    sql(`update public.clubes set privado = true where id = '${CLUB}'`);
    try {
      await (await como("socia")).from("motos_antirrobo").update({ robada_en: "2026-12-05" }).eq("moto_id", motoLaura);
      const [cartel] = sql(`select cartel from public.motos_antirrobo where moto_id = '${motoLaura}'`);
      const r = await visitante().rpc("moto_robada", { p_cartel: cartel });
      expect((r.data as { club?: string } | null)?.club ?? null, "ROTO: el cartel de moto robada nombra un club privado").toBeNull();
    } finally {
      sql(`update public.clubes set privado = false where id = '${CLUB}'`);
      await (await como("socia")).from("motos_antirrobo").update({ robada_en: null }).eq("moto_id", motoLaura);
    }
  });
});

test.describe("avisos con la app cerrada", () => {
  test("cada uno sus móviles: ni se leen ni se borran los de otro", async () => {
    const laura = await como("socia");
    const ok = await laura.rpc("guardar_suscripcion_avisos", { p_endpoint: "https://ataque.push.services.mozilla.com/laura", p_p256dh: "clave", p_auth: "auth" });
    expect(ok.error, ok.error?.message).toBeNull();
    const yo = await como("socio");
    aguanta("Miguel lee los móviles de Laura", await yo.from("suscripciones_avisos").select("*").eq("usuario_id", P.socia.id), { nada: true });
    aguanta("Miguel borra los móviles de Laura", await yo.from("suscripciones_avisos").delete().eq("usuario_id", P.socia.id).select("id"), { nada: true });
    aguanta("visitante guarda un móvil", await visitante().rpc("guardar_suscripcion_avisos", { p_endpoint: "https://ataque.push.services.mozilla.com/x", p_p256dh: "a", p_auth: "b" }), { rechazo: true });
    for (const fn of ["sacar_empujes", "claves_de_avisos"]) {
      aguanta(`Miguel llama a ${fn}`, await yo.rpc(fn), { rechazo: true });
    }
  });

  test("direcciones raras de móvil no valen, y no se guardan más de 10", async () => {
    const yo = await como("socio");
    for (const ep of ["http://ataque.test/a", "https://ataque.test/a", "https://ataque.test/?x=https://fcm.googleapis.com/", "javascript:alert(1)", "https://" + "a".repeat(1000), ""]) {
      aguanta(`Miguel guarda el móvil «${ep.slice(0, 20)}»`, await yo.rpc("guardar_suscripcion_avisos", { p_endpoint: ep, p_p256dh: "a", p_auth: "b" }), { rechazo: true });
    }
    for (let i = 0; i < 15; i++) await yo.rpc("guardar_suscripcion_avisos", { p_endpoint: `https://ataque.push.services.mozilla.com/miguel/${i}`, p_p256dh: "a", p_auth: "b" });
    const n = Number(sql(`select count(*) from public.suscripciones_avisos where usuario_id = '${P.socio.id}'`)[0]);
    expect(n, `ROTO: Miguel tiene ${n} móviles guardados (el tope es 10)`).toBeLessThanOrEqual(10);
  });
});

test.describe("cuentas del club", () => {
  test("solo las ve y las lleva quien gestiona la gente", async () => {
    for (const papel of ["socio", "jefeRuta", "aspirante", "simpatizante", "miembroGrupo", "loLleva"] as const) {
      const c = await como(papel);
      aguanta(`${papel} lee las cuentas del club`, await c.from("movimientos").select("id").eq("club_id", CLUB), { nada: true });
      aguanta(`${papel} apunta un gasto en el club`, await c.from("movimientos").insert({ club_id: CLUB, tipo: "gasto", concepto: "Ataque", importe: 10 }).select("id"), { bloqueado: true });
    }
  });

  test("el justificante no sale de la carpeta del club, ni se leen rutas", async () => {
    const tesorero = await como("junta");
    for (const ruta of [`${GRUPO}/j.x.pdf`, `${CLUB}/d.x.pdf`, `../${CLUB}/j.x.pdf`]) {
      const r = await tesorero.from("movimientos")
        .insert({ club_id: CLUB, tipo: "gasto", concepto: "Ataque ruta", importe: 1, justificante_ruta: ruta, justificante_tipo: "application/pdf" })
        .select("id");
      aguanta(`el secretario pone de justificante «${ruta.slice(-30)}»`, r, { rechazo: true });
    }
    aguanta("el secretario lee la ruta de los justificantes", await tesorero.from("movimientos").select("justificante_ruta").eq("club_id", CLUB), { rechazo: true });
    for (const [tipo, categoria, importe] of [["gasto", "cuotas", 5], ["ingreso", "otros", -5], ["ingreso", "otros", 0], ["ingreso", "otros", 1e9]] as const) {
      const r = await tesorero.from("movimientos").insert({ club_id: CLUB, tipo, categoria, concepto: "Ataque raro", importe }).select("id");
      aguanta(`el secretario apunta ${tipo} de ${importe} en ${categoria}`, r, { rechazo: true });
    }
  });
});

test.describe("llévate tus datos", () => {
  test("cada uno se lleva solo lo suyo", async () => {
    const r = await (await como("socio")).rpc("mis_datos");
    expect(r.error, r.error?.message).toBeNull();
    const texto = JSON.stringify(r.data);
    for (const ajeno of [P.socia.email, P.presidencia.email, P.socia.id, "VBKJGJ40JPC123456"]) {
      expect(texto, `ROTO: los datos de Miguel traen «${ajeno}», que no es suyo`).not.toContain(ajeno);
    }
    aguanta("visitante pide «mis datos»", await visitante().rpc("mis_datos"), { rechazo: true });
  });
});
