import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 14/12/2026. Zona nueva: las solicitudes de entrada («Quiero unirme» de la web pública y «Quiero ser socio»
// del simpatizante). Llevan nombre, email y teléfono de gente de fuera: que solo las vea y toque quien lleva la gente,
// que no se manden sin pasar por el servidor (el control antirrobots) y que nadie las mande en nombre de otro.

const P = PERSONAS;
let ajena = "";

test.beforeAll(() => {
  // Una solicitud de alguien de fuera, como las que entran por la web del club.
  ajena = sql(`insert into public.solicitudes (club_id, nombre, email, telefono, mensaje)
               values ('${CLUB}', 'Ataque: de fuera', 'ataque.fuera@aud.test', '600000000', 'Ataque') returning id;`)[0] ?? "";
});
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.solicitudes where club_id = '${CLUB}' and (nombre like 'Ataque%' or mensaje like 'Ataque%' or usuario_id = '${P.simpatizante.id}');
       commit;`);
});

test.describe("solicitudes de entrada", () => {
  test("los datos de quien pide entrar solo los ve quien lleva la gente", async () => {
    for (const papel of ["socio", "jefeRuta", "aspirante", "simpatizante", "loLleva", "miembroGrupo"] as const) {
      aguanta(`${papel} lee el email y el teléfono de quien pide entrar`,
        await (await como(papel)).from("solicitudes").select("email, telefono").eq("id", ajena), { nada: true });
    }
    aguanta("visitante lee las solicitudes", await visitante().from("solicitudes").select("email"), { bloqueado: true });
    const { data } = await (await como("junta")).from("solicitudes").select("email").eq("id", ajena);
    expect((data ?? []).length, "la junta debería verla").toBe(1);
  });

  test("ni se resuelve, ni se borra, ni se pasa a otro club sin llevar la gente", async () => {
    for (const papel of ["socio", "jefeRuta", "loLleva"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} la da por aceptada`, await yo.from("solicitudes").update({ estado: "aceptada" }).eq("id", ajena).select("id"), { nada: true });
      aguanta(`${papel} la borra`, await yo.from("solicitudes").delete().eq("id", ajena).select("id"), { nada: true });
    }
    aguanta("quien lleva el grupo se la lleva a su grupo",
      await (await como("loLleva")).from("solicitudes").update({ club_id: P.loLleva.club }).eq("id", ajena).select("id"), { rechazo: true });
    expect(sql(`select estado || '|' || club_id from public.solicitudes where id = '${ajena}';`)[0]).toBe(`pendiente|${CLUB}`);
  });

  test("sin pasar por el servidor no se manda ninguna, y nadie la manda en nombre de otro", async () => {
    aguanta("visitante manda una solicitud saltándose el control antirrobots",
      await visitante().from("solicitudes").insert({ club_id: CLUB, nombre: "Ataque", email: "robot@aud.test" }).select("id"), { bloqueado: true });
    aguanta("alguien con cuenta manda una solicitud sin ser simpatizante",
      await (await como("miembroGrupo")).from("solicitudes").insert({ club_id: CLUB, usuario_id: P.miembroGrupo.id, nombre: "Ataque", email: "x@aud.test" }).select("id"), { rechazo: true });
    aguanta("alguien con cuenta manda una solicitud sin decir quién es",
      await (await como("miembroGrupo")).from("solicitudes").insert({ club_id: CLUB, nombre: "Ataque", email: "x@aud.test" }).select("id"), { rechazo: true });
    aguanta("el simpatizante la manda a nombre del socio",
      await (await como("simpatizante")).from("solicitudes").insert({ club_id: CLUB, usuario_id: P.socio.id, nombre: "Ataque", email: "x@aud.test" }).select("id"), { rechazo: true });
    aguanta("el simpatizante se la manda ya aceptada",
      await (await como("simpatizante")).from("solicitudes").insert({ club_id: CLUB, usuario_id: P.simpatizante.id, nombre: "Ataque", email: "x@aud.test", estado: "aceptada" }).select("id"), { rechazo: true });
  });
  // 15/12: arreglado en la migración 154 (candado por persona y el email de su cuenta).
  test("el simpatizante no llena la bandeja de la junta: diez a la vez dejan una", async () => {
    const yo = await como("simpatizante");
    await Promise.all(Array.from({ length: 10 }, () =>
      yo.from("solicitudes").insert({ club_id: CLUB, usuario_id: P.simpatizante.id, nombre: "Ataque: quiero ser socio", email: "simpatizante.club@aud.test" })));
    const n = Number(sql(`select count(*) from public.solicitudes where club_id = '${CLUB}' and usuario_id = '${P.simpatizante.id}' and estado = 'pendiente';`)[0]);
    expect(n, `ROTO: hay ${n} solicitudes pendientes del mismo simpatizante`).toBeLessThanOrEqual(1);
  });

  test("la solicitud del simpatizante lleva el email de su cuenta, no el que él escriba", async () => {
    sql(`begin; set local session_replication_role = replica; delete from public.solicitudes where usuario_id = '${P.simpatizante.id}'; commit;`);
    await (await como("simpatizante")).from("solicitudes").insert({ club_id: CLUB, usuario_id: P.simpatizante.id, nombre: "Ataque: quiero ser socio", email: "presidencia.falsa@aud.test" });
    const email = sql(`select email from public.solicitudes where usuario_id = '${P.simpatizante.id}' and estado = 'pendiente';`)[0];
    expect(email, "ROTO: la solicitud lleva un email que no es el de su cuenta").toBe(P.simpatizante.email);
  });
});
