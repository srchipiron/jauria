import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 17/12/2026: lo cambiado el 15 y el 16/12. El muro de pegatinas con visto bueno de la administración
// (migración 161), las paradas de siempre del club (162) y «Hacerla con mi club», que copia la ruta de una salida
// abierta de otro club (0.89.35 y 0.89.36, también sin cuenta).

const P = PERSONAS;

test.describe("el muro de pegatinas", () => {
  test.afterAll(() => {
    sql(`begin; set local session_replication_role = replica;
         delete from public.pegatinas where club_id in ('${CLUB}', '${GRUPO}');
         update public.clubes set privado = false where id = '${CLUB}';
         commit;`);
  });

  test("solo pone la pegatina quien lleva el club, con su imagen, y no se la aprueba solo", async () => {
    for (const papel of ["socio", "jefeRuta", "aspirante", "loLleva"] as const) {
      aguanta(`${papel} pone la pegatina del club`,
        await (await como(papel)).rpc("poner_pegatina", { p_club: CLUB, p_ruta: `${CLUB}/pegatina.webp` }), { rechazo: true });
    }
    aguanta("la presidencia pone de pegatina una imagen de otro grupo",
      await (await como("presidencia")).rpc("poner_pegatina", { p_club: CLUB, p_ruta: `${GRUPO}/pegatina.webp` }), { rechazo: true, hint: "JAU158" });
    aguanta("la presidencia se aprueba su pegatina",
      await (await como("presidencia")).rpc("admin_revisar_pegatina", { p_club: CLUB, p_aceptar: true }), { rechazo: true });
    aguanta("la presidencia mete la pegatina a mano ya aceptada",
      await (await como("presidencia")).from("pegatinas").insert({ club_id: CLUB, ruta: `${CLUB}/p.webp`, estado: "aceptada" }).select("club_id"), { rechazo: true });
    aguanta("quien lleva el grupo quita la pegatina del club", await (await como("loLleva")).rpc("quitar_pegatina", { p_club: CLUB }), { rechazo: true });
    aguanta("la presidencia ve las pegatinas pendientes de todos los clubes", await (await como("presidencia")).rpc("admin_pegatinas"), { rechazo: true, hint: "JAU090" });
  });

  test("en el muro solo salen las aceptadas de clubes que se enseñan", async () => {
    sql(`begin; set local session_replication_role = replica;
         insert into public.pegatinas (club_id, ruta, estado, revisada_en) values ('${CLUB}', '${CLUB}/ataque-aceptada.webp', 'aceptada', now())
           on conflict (club_id) do update set ruta = excluded.ruta, estado = 'aceptada', revisada_en = now();
         insert into public.pegatinas (club_id, ruta, estado) values ('${GRUPO}', '${GRUPO}/ataque-pendiente.webp', 'pendiente')
           on conflict (club_id) do update set ruta = excluded.ruta, estado = 'pendiente';
         commit;`);
    const muro = JSON.stringify((await visitante().rpc("muro_de_pegatinas")).data);
    expect(muro, "la aceptada de un club abierto debería salir").toContain("ataque-aceptada");
    expect(muro, "ROTO: sale en el muro una pegatina sin aprobar").not.toContain("ataque-pendiente");
    sql(`update public.clubes set privado = true where id = '${CLUB}';`);
    const privado = JSON.stringify((await visitante().rpc("muro_de_pegatinas")).data);
    expect(privado, "ROTO: sale en el muro la pegatina de un club privado").not.toContain("ataque-aceptada");
  });
});

test.describe("las paradas de siempre del club", () => {
  let salida = "";
  test.beforeAll(() => {
    salida = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque: paradas', now() + interval '6 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}') returning id;
      commit;`)[0] ?? "";
    sql(`update public.salidas set paradas = '[{"tipo":"desayuno","km":10,"minutos":30,"sitio":"Ataque: Bar del Puerto"}]'::jsonb where id = '${salida}';`);
  });
  test.afterAll(() => {
    if (salida) borrarSalida(salida);
    sql(`delete from public.paradas_del_club where club_id = '${CLUB}' and sitio like 'Ataque%';`);
  });

  test("las paradas del club no las ve ni las borra otro grupo", async () => {
    expect(sql(`select count(*) from public.paradas_del_club where club_id = '${CLUB}' and sitio like 'Ataque%';`)[0], "la parada debería apuntarse sola").toBe("1");
    aguanta("alguien del grupo ve las paradas del club", await (await como("miembroGrupo")).from("paradas_del_club").select("sitio").eq("club_id", CLUB), { nada: true });
    aguanta("visitante ve las paradas", await visitante().from("paradas_del_club").select("sitio"), { bloqueado: true });
    for (const papel of ["socio", "aspirante", "loLleva"] as const) {
      aguanta(`${papel} borra las paradas del club`,
        await (await como(papel)).from("paradas_del_club").delete().eq("club_id", CLUB).select("id"), { nada: true });
    }
    aguanta("el jefe de ruta mete una parada a mano", await (await como("jefeRuta")).from("paradas_del_club").insert({ club_id: CLUB, tipo: "cafe", sitio: "Ataque" }).select("id"), { rechazo: true });
  });
});

test.describe("hacerla con mi club", () => {
  let cerrada = "";
  test.beforeAll(() => {
    cerrada = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta, ruta)
      values ('${CLUB}', 'Ataque: ruta de los nuestros', now() + interval '6 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', false,
              '[[36.80,-2.40],[36.81,-2.40]]'::jsonb) returning id;
      commit;`)[0] ?? "";
  });
  test.afterAll(() => {
    if (cerrada) borrarSalida(cerrada);
  });

  test("la ruta de una salida que no es abierta no la copia nadie de fuera", async () => {
    aguanta("visitante lee la ruta de una salida no abierta", await visitante().from("salidas").select("ruta").eq("id", cerrada), { nada: true });
    aguanta("alguien de otro grupo lee la ruta de una salida no abierta",
      await (await como("loLleva")).from("salidas").select("ruta").eq("id", cerrada), { nada: true });
  });
});
