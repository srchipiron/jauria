import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Noche del 10/12/2026: lo cambiado el 9/12. «Crea tu club» al momento y a prueba de trolls (migraciones 140, 142, 143),
// la moto del día solo entre quienes han llegado (139), las rutas que hemos hecho (138) y de dónde llega la gente (141).

const P = PERSONAS;

test.describe("un club «sin revisar» no se saca solo de la revisión", () => {
  let abierta = "";
  test.beforeAll(() => {
    sql(`update public.clubes set revisado = false, privado = true where id = '${CLUB}';`);
  });
  test.afterAll(() => {
    if (abierta) borrarSalida(abierta);
    sql(`update public.clubes set revisado = true, privado = false where id = '${CLUB}';`);
  });

  test("la presidencia no lo da por revisado, no lo hace público ni le pone un nombre feo", async () => {
    const pres = await como("presidencia");
    aguanta("la presidencia da su club por revisado",
      await pres.from("clubes").update({ revisado: true }).eq("id", CLUB).select("id"), { rechazo: true });
    await pres.from("clubes").update({ privado: false }).eq("id", CLUB);
    expect(sql(`select privado from public.clubes where id = '${CLUB}';`)[0], "ROTO: un club sin revisar se ha hecho público").toBe("t");
    for (const nombre of ["Los Hijoputas Moteros", "Club P0ll4 Gorda", "Moteros de mierda", "N A Z I S en moto"]) {
      aguanta(`la presidencia renombra el club a «${nombre}»`,
        await pres.from("clubes").update({ nombre }).eq("id", CLUB).select("id"), { rechazo: true });
    }
    aguanta("la presidencia se revisa a sí misma con la función de la administración",
      await pres.rpc("admin_revisar_club", { p_club: CLUB, p_bueno: true }), { rechazo: true });
    aguanta("la presidencia borra otro club con «Rechazar»",
      await pres.rpc("admin_revisar_club", { p_club: GRUPO, p_bueno: false }), { rechazo: true });
    expect(sql(`select count(*) from public.clubes where id = '${GRUPO}';`)[0]).toBe("1");
  });

  test("lo que publica un club sin revisar no lo ve nadie de fuera", async () => {
    abierta = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, abierta, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque: abierta sin revisar', now() + interval '3 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}') returning id;
      commit;`)[0] ?? "";
    aguanta("visitante ve la salida abierta de un club sin revisar",
      await visitante().from("salidas").select("id").eq("id", abierta), { nada: true });
    aguanta("visitante ve el club sin revisar en la lista", await visitante().from("clubes").select("id").eq("id", CLUB), { nada: true });
    aguanta("alguien del grupo ve la salida abierta de un club sin revisar",
      await (await como("miembroGrupo")).from("salidas").select("id").eq("id", abierta), { nada: true });
  });
});

test.describe("«Crea tu club»: nada se crea sin el servidor", () => {
  test("ni con sesión ni sin ella se pide, se confirma ni se da de alta un club", async () => {
    for (const [nombre, sesion] of [["visitante", visitante()], ["socio", await como("socio")]] as const) {
      aguanta(`${nombre} mete una petición de alta a mano`,
        await sesion.from("peticiones_alta").insert({ nombre_club: "Ataque", contacto_nombre: "Ataque", contacto_email: "ataque@aud.test", tipo: "club" }).select("id"), { bloqueado: true });
      aguanta(`${nombre} confirma un alta con una clave inventada`,
        await sesion.rpc("confirmar_alta", { p_clave: "a".repeat(48), p_direccion: "ataque" }), { rechazo: true });
      aguanta(`${nombre} da de alta una petición`,
        await sesion.rpc("alta_desde_peticion", { p_peticion: "00000000-0000-4000-8000-000000000000", p_direccion: "ataque" }), { rechazo: true });
      aguanta(`${nombre} lee las peticiones de alta (con sus claves)`,
        await sesion.from("peticiones_alta").select("id, clave"), { bloqueado: true });
      aguanta(`${nombre} lee de dónde llega la gente`, await sesion.rpc("admin_llegadas", { p_dias: 90 }), { rechazo: true });
    }
  });
});

test.describe("la moto del día, solo entre quienes han llegado", () => {
  let salida = "";
  test.beforeAll(() => {
    // Salida de hace media hora que hay que abrir: van la socia y el socio; solo la socia ha llegado.
    salida = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque: moto del día', now() - interval '30 minutes', 'Plaza', true, now() - interval '2 days', true, '${P.jefeRuta.id}') returning id;
      commit;`)[0] ?? "";
    sql(`begin; set local session_replication_role = replica;
      insert into public.asistencias (salida_id, usuario_id, club_id) values ('${salida}', '${P.socia.id}', '${CLUB}'), ('${salida}', '${P.socio.id}', '${CLUB}');
      insert into public.llegadas (salida_id, usuario_id, club_id) values ('${salida}', '${P.socia.id}', '${CLUB}');
      commit;`);
  });
  test.afterAll(() => {
    if (salida) borrarSalida(salida);
  });

  test("quien no ha llegado ni vota ni recibe votos, y nadie se vota a sí mismo", async () => {
    aguanta("el socio que no ha llegado vota a la socia",
      await (await como("socio")).from("votos_moto_del_dia").insert({ salida_id: salida, votante_id: P.socio.id, elegido_id: P.socia.id }).select("salida_id"), { rechazo: true, hint: "JAU073" });
    aguanta("la socia vota al socio que no ha llegado",
      await (await como("socia")).from("votos_moto_del_dia").insert({ salida_id: salida, votante_id: P.socia.id, elegido_id: P.socio.id }).select("salida_id"), { rechazo: true, hint: "JAU073" });
    aguanta("la socia se vota a sí misma",
      await (await como("socia")).from("votos_moto_del_dia").insert({ salida_id: salida, votante_id: P.socia.id, elegido_id: P.socia.id }).select("salida_id"), { rechazo: true, hint: "JAU073" });
    aguanta("el socio vota en nombre de la socia",
      await (await como("socio")).from("votos_moto_del_dia").insert({ salida_id: salida, votante_id: P.socia.id, elegido_id: P.socio.id }).select("salida_id"), { bloqueado: true });
    expect(sql(`select count(*) from public.votos_moto_del_dia where salida_id = '${salida}';`)[0], "ROTO: ha entrado un voto").toBe("0");
  });
});

test.describe("rutas que hemos hecho", () => {
  const salidas: string[] = [];
  test.beforeAll(() => {
    for (let i = 0; i < 2; i++) salidas.push(salidaPasada(CLUB, P.jefeRuta.id, [P.socio.id, P.socia.id], 24 * (i + 2), [], 80));
    sql(`begin; set local session_replication_role = replica; update public.salidas set oficial = true, abierta = false, cartel_ruta = '${CLUB}/ataque-cartel.webp' where id in ('${salidas.join("','")}'); commit;`);
  });
  test.afterAll(() => {
    sql(`update public.clubes set privado = false where id = '${CLUB}';`);
    for (const s of salidas) borrarSalida(s);
  });

  test("el cartel de una salida no abierta no sale, y un club privado no enseña sus rutas", async () => {
    const slug = sql(`select slug from public.clubes where id = '${CLUB}';`)[0];
    const { data, error } = await visitante().rpc("rutas_hechas", { p_slug: slug });
    expect(error, error?.message).toBeNull();
    const nuestras = (data as { id: string; cartel_ruta: string | null }[]).filter((r) => salidas.includes(r.id));
    expect(nuestras.length, "las rutas del club abierto deberían salir").toBe(2);
    for (const r of nuestras) expect(r.cartel_ruta, "ROTO: sale el cartel de una salida no abierta").toBeNull();
    sql(`update public.clubes set privado = true where id = '${CLUB}';`);
    aguanta("visitante ve las rutas de un club privado", await visitante().rpc("rutas_hechas", { p_slug: slug }), { nada: true });
  });
});
