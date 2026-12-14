import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Noche del 9/12/2026: lo cambiado el 8/12. Pagos, recordatorios y cortes (migraciones 132-134), el aviso al pasar a
// socio (129), la radio con el móvil bloqueado (131), «Equipo de Jauría» en el chat (128) y «El club en cifras» (136).

const P = PERSONAS;
const HOY = new Date().toISOString().slice(0, 10);

test.describe("pagos y plan: nadie se lo apaña", () => {
  test("ni la presidencia ni nadie del club alarga su plan, se pone padrino o se apunta pagos", async () => {
    for (const papel of ["presidencia", "junta", "socio", "loLleva"] as const) {
      const yo = await como(papel);
      const club = P[papel].club;
      aguanta(`${papel} se alarga el plan a mano`,
        await yo.from("suscripciones").update({ pagado_hasta: "2099-12-31" }).eq("club_id", club).select("club_id"), { bloqueado: true });
      aguanta(`${papel} se pone un descuento de padrino`,
        await yo.from("suscripciones").update({ descuento_padrino: 99999 }).eq("club_id", club).select("club_id"), { bloqueado: true });
      aguanta(`${papel} se alarga el mes de prueba`,
        await yo.from("suscripciones").update({ prueba_hasta: "2099-12-31" }).eq("club_id", club).select("club_id"), { bloqueado: true });
      aguanta(`${papel} se apunta un pago`,
        await yo.from("pagos").insert({ club_id: club, importe: 99, metodo: "bizum", pagado_el: HOY, cubre_hasta: "2099-12-31" }).select("id"), { rechazo: true });
      aguanta(`${papel} apunta un pago como la administración`,
        await yo.rpc("admin_apuntar_pago", { p_club: club, p_importe: 99, p_metodo: "bizum", p_pagado_el: HOY }), { rechazo: true });
      aguanta(`${papel} se pone de padrino a sí mismo`,
        await yo.rpc("admin_poner_padrino", { p_club: club, p_padrino_slug: "auditoria-grupo" }), { rechazo: true });
      aguanta(`${papel} cambia el Bizum al que se paga Jauría`,
        await yo.rpc("admin_guardar_cobro", { p_bizum: "600000000", p_revolut: null }), { rechazo: true });
    }
    // La administración sin el código del móvil tampoco.
    const admin = await como("adminSinCodigo");
    aguanta("administración sin segundo paso apunta un pago",
      await admin.rpc("admin_apuntar_pago", { p_club: CLUB, p_importe: 99, p_metodo: "bizum", p_pagado_el: HOY }), { rechazo: true });
  });

  test("«Ya hemos pagado» solo lo dice quien lleva el club, y solo del suyo", async () => {
    for (const papel of ["junta", "socio", "simpatizante", "miembroGrupo"] as const) {
      aguanta(`${papel} avisa de que su club ha pagado`,
        await (await como(papel)).rpc("avisar_de_pago", { p_club: P[papel].club, p_metodo: "bizum" }), { rechazo: true });
    }
    aguanta("quien lleva el grupo avisa del pago de otro club",
      await (await como("loLleva")).rpc("avisar_de_pago", { p_club: CLUB, p_metodo: "bizum" }), { rechazo: true });
    aguanta("visitante avisa de un pago",
      await visitante().rpc("avisar_de_pago", { p_club: CLUB, p_metodo: "bizum" }), { rechazo: true });
  });

  test("lo cobrado y el estado del plan, solo para quien lleva el club", async () => {
    for (const papel of ["junta", "socio", "simpatizante", "loLleva"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} lee los pagos del club`, await yo.from("pagos").select("id").eq("club_id", CLUB), { nada: true });
      aguanta(`${papel} lee el estado del plan del club`, await yo.rpc("estado_de_mi_plan", { p_club: CLUB }), { nada: true });
    }
    aguanta("visitante lee los pagos", await visitante().from("pagos").select("id"), { bloqueado: true });
    aguanta("visitante lee el estado del plan", await visitante().rpc("estado_de_mi_plan", { p_club: CLUB }), { bloqueado: true });
  });

  test("a qué Bizum se paga: ni un socio ni un visitante", async () => {
    for (const papel of ["socio", "simpatizante", "aspirante"] as const) {
      aguanta(`${papel} lee los datos de cobro de Jauría`, await (await como(papel)).rpc("datos_de_cobro"), { nada: true });
    }
    aguanta("visitante lee los datos de cobro", await visitante().rpc("datos_de_cobro"), { rechazo: true });
    aguanta("socio lee la tabla de cobro", await (await como("socio")).from("cobro").select("*"), { bloqueado: true });
    aguanta("la lista de recordatorios, con sesión", await (await como("presidencia")).rpc("planes_para_recordar"), { rechazo: true });
  });
});

test.describe("aviso al pasar a socio", () => {
  test("la fecha del aviso la pone la base de datos, no la junta ni el propio", async () => {
    aguanta("la junta pone a mano la fecha de paso a socio",
      await (await como("junta")).from("miembros").update({ pasa_a_socio_en: new Date().toISOString() })
        .eq("club_id", CLUB).eq("usuario_id", P.simpatizante.id).select("usuario_id"), { rechazo: true });
    aguanta("el simpatizante se la pone él",
      await (await como("simpatizante")).from("miembros").update({ pasa_a_socio_en: new Date().toISOString() })
        .eq("club_id", CLUB).eq("usuario_id", P.simpatizante.id).select("usuario_id"), { rechazo: true });
    aguanta("el simpatizante se sube a socio",
      await (await como("simpatizante")).from("miembros").update({ rol: "socio" })
        .eq("club_id", CLUB).eq("usuario_id", P.simpatizante.id).select("usuario_id"), { bloqueado: true });
  });
});

test.describe("la radio de la ruta", () => {
  let hoy = "";
  test.beforeAll(() => {
    // Una salida dentro de una hora a la que va la socia, no el socio.
    hoy = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque: radio', now() + interval '1 hour', 'Plaza', true, now(), false, '${P.socia.id}') returning id;
      commit;`)[0] ?? "";
    sql(`insert into public.asistencias (salida_id, usuario_id, club_id) values ('${hoy}', '${P.socia.id}', '${CLUB}') on conflict do nothing;`);
  });
  test.afterAll(() => {
    if (hoy) borrarSalida(hoy);
  });

  test("quien no va no pide pase, y lo del pase no se llama con sesión ni sin ella", async () => {
    aguanta("socio que no va pide pase de radio", await (await como("socio")).rpc("pase_de_radio", { p_salida: hoy }), { rechazo: true, hint: "JAU136" });
    aguanta("alguien del grupo pide pase de radio del club", await (await como("miembroGrupo")).rpc("pase_de_radio", { p_salida: hoy }), { rechazo: true, hint: "JAU136" });
    aguanta("visitante pide pase de radio", await visitante().rpc("pase_de_radio", { p_salida: hoy }), { rechazo: true });
    const inventado = "a".repeat(64);
    for (const [nombre, sesion] of [["visitante", visitante()], ["socia", await como("socia")]] as const) {
      aguanta(`${nombre} oye la radio con un pase`, await sesion.rpc("radio_con_pase", { p_pase: inventado, p_desde: new Date().toISOString() }), { rechazo: true });
      aguanta(`${nombre} habla por la radio con un pase`, await sesion.rpc("voz_con_pase", { p_pase: inventado, p_ruta: `${CLUB}/v.x.mp4`, p_ms: 1000 }), { rechazo: true });
      aguanta(`${nombre} pregunta de qué club es un pase`, await sesion.rpc("club_de_pase", { p_pase: inventado }), { rechazo: true });
      aguanta(`${nombre} pregunta de quién es un pase`, await sesion.rpc("datos_de_pase", { p_pase: inventado }), { rechazo: true });
    }
  });

  test("el pase de la radio no sirve para mandar la ubicación", async () => {
    const { data: pase, error } = await (await como("socia")).rpc("pase_de_radio", { p_salida: hoy });
    expect(error, error?.message).toBeNull();
    const r = sql(`select public.ubicacion_con_pase('${pase as string}', 36.8, -2.4);`)[0];
    expect(r, "ROTO: con el pase de la radio se manda la ubicación").toBe("fin");
    expect(sql(`select count(*) from public.ubicaciones where salida_id = '${hoy}';`)[0]).toBe("0");
  });
});

test.describe("Equipo de Jauría en el chat", () => {
  test("solo contesta a quien ve el chat de ese club", async () => {
    const ids = [P.presidencia.id, P.loLleva.id];
    aguanta("visitante pregunta quién es de Jauría", await visitante().rpc("de_jauria", { p_club: CLUB, p_ids: ids }), { rechazo: true });
    aguanta("alguien del grupo pregunta por el chat del club", await (await como("miembroGrupo")).rpc("de_jauria", { p_club: CLUB, p_ids: ids }), { nada: true });
  });
});

test.describe("el club en cifras", () => {
  const salidas: string[] = [];
  test.beforeAll(() => {
    for (let i = 0; i < 3; i++) salidas.push(salidaPasada(CLUB, P.jefeRuta.id, [P.socio.id, P.socia.id], 24 * (i + 2), [], 100));
  });
  test.afterAll(() => {
    sql(`update public.clubes set privado = false where id = '${CLUB}';`);
    for (const s of salidas) borrarSalida(s);
  });

  test("un club privado no enseña sus cifras ni a un visitante ni a otro club", async () => {
    const slug = sql(`select slug from public.clubes where id = '${CLUB}';`)[0];
    const { data: abierto } = await visitante().rpc("club_en_cifras", { p_slug: slug });
    expect((abierto as unknown[]).length, "el club abierto con 3 salidas debería enseñar cifras").toBe(1);
    sql(`update public.clubes set privado = true where id = '${CLUB}';`);
    aguanta("visitante ve las cifras de un club privado", await visitante().rpc("club_en_cifras", { p_slug: slug }), { nada: true });
    aguanta("alguien de otro grupo ve las cifras de un club privado",
      await (await como("miembroGrupo")).rpc("club_en_cifras", { p_slug: slug }), { nada: true });
  });

  test("el grupo tampoco cuenta simpatizantes como gente", async () => {
    const slug = sql(`select slug from public.clubes where id = '${GRUPO}';`)[0];
    const r = await visitante().rpc("club_en_cifras", { p_slug: slug });
    expect(r.error).toBeNull();
  });
});
