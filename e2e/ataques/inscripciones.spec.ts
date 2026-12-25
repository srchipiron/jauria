import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 25/12/2026, zona nueva: las inscripciones de gente de fuera en una salida abierta (concentraciones, rutas
// con precio). Entran solo por el servidor; los datos de cada inscrito (teléfono, email, talla) los ve la organización
// y cada uno los suyos. Lo de pagar ya está en `seguridad.spec.ts`.

const P = PERSONAS;
const MARCA = "Ataque inscripción";

test.describe("inscripciones de gente de fuera", () => {
  let salida = "";
  let deFuera = "";
  let delSocio = "";
  test.beforeAll(() => {
    salida = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta, inscripcion, inscripcion_precio)
      values ('${CLUB}', '${MARCA}', now() + interval '10 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', true, true, 15) returning id; commit;`)[0] ?? "";
    const [f, s] = sql(`begin; set local session_replication_role = replica;
      insert into public.inscripciones (salida_id, club_id, nombre, telefono, email, talla) values ('${salida}', '${CLUB}', 'Motero de fuera', '611222333', 'motero.fuera@aud.test', 'L') returning id;
      insert into public.inscripciones (salida_id, club_id, usuario_id, nombre, pagada, pagada_en) values ('${salida}', '${CLUB}', '${P.socio.id}', 'El socio', true, now()) returning id;
      commit;`);
    deFuera = f ?? "";
    delSocio = s ?? "";
  });
  test.afterAll(() => {
    sql(`delete from public.inscripciones where salida_id = '${salida}';`);
    if (salida) borrarSalida(salida);
  });

  test("los datos de un inscrito de fuera solo los ve la organización", async () => {
    aguanta("visitante lee las inscripciones", await visitante().from("inscripciones").select("nombre, telefono").eq("salida_id", salida), { bloqueado: true });
    for (const papel of ["socio", "socia", "aspirante", "miembroGrupo", "loLleva"] as const) {
      aguanta(`${papel} lee el teléfono de un inscrito de fuera`, await (await como(papel)).from("inscripciones").select("telefono, email").eq("id", deFuera), { nada: true });
    }
    const { data } = await (await como("jefeRuta")).from("inscripciones").select("telefono").eq("id", deFuera);
    expect((data ?? []).length, "quien organiza salidas debería ver a los inscritos").toBe(1);
  });

  test("nadie se inscribe sin pasar por el servidor, ni cambia una inscripción", async () => {
    aguanta("visitante se inscribe directamente", await visitante().from("inscripciones").insert({ salida_id: salida, club_id: CLUB, nombre: `${MARCA} colado` }).select("id"), { bloqueado: true });
    aguanta("alguien del grupo se inscribe directamente", await (await como("miembroGrupo")).from("inscripciones").insert({ salida_id: salida, club_id: CLUB, nombre: `${MARCA} colado` }).select("id"), { bloqueado: true });
    const socio = await como("socio");
    aguanta("el socio cambia el nombre de un inscrito de fuera", await socio.from("inscripciones").update({ nombre: "cambiado" }).eq("id", deFuera).select("id"), { bloqueado: true });
    aguanta("el socio pasa su inscripción a otra salida", await socio.from("inscripciones").update({ salida_id: salida, club_id: GRUPO }).eq("id", delSocio).select("id"), { bloqueado: true });
    aguanta("el socio pone acompañantes de más", await socio.from("inscripciones").update({ acompanantes: 3 }).eq("id", delSocio).select("id"), { bloqueado: true });
    expect(sql(`select count(*) from public.inscripciones where salida_id = '${salida}';`)[0], "ROTO: se ha colado una inscripción").toBe("2");
  });

  test("nadie borra la inscripción de otro, ni la suya ya pagada", async () => {
    const socio = await como("socio");
    aguanta("el socio borra la inscripción del de fuera", await socio.from("inscripciones").delete().eq("id", deFuera).select("id"), { nada: true });
    aguanta("el socio borra su inscripción ya pagada", await socio.from("inscripciones").delete().eq("id", delSocio).select("id"), { nada: true });
    aguanta("alguien del grupo borra una inscripción del club", await (await como("miembroGrupo")).from("inscripciones").delete().eq("id", deFuera).select("id"), { nada: true });
    expect(sql(`select count(*) from public.inscripciones where id in ('${deFuera}', '${delSocio}');`)[0], "ROTO: alguien ha borrado una inscripción").toBe("2");
  });

  test("la organización de otro club no marca pagos aquí", async () => {
    aguanta("quien lleva el grupo marca pagada una inscripción del club", await (await como("loLleva")).rpc("marcar_inscripcion_pagada", { p_inscripcion: deFuera, p_pagada: true }), { rechazo: true });
    expect(sql(`select pagada from public.inscripciones where id = '${deFuera}';`)[0], "ROTO: alguien de fuera ha marcado pagada una inscripción").toBe("f");
  });
});
