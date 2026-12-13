import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 13/12/2026. Zona nueva: invitaciones personales y enlace de entrada (caducadas, para otro email, usadas a
// la vez por varios, quien se fue y quiere volver por la puerta abierta). Y lo nuevo del 12/12: «Repetir una ruta»
// baja el trazado por `/salidas/<id>/ruta.gpx`, que tiene que seguir sin dar rutas de otros.

const P = PERSONAS;
const FUERA = ["loLleva", "organizaGrupo", "miembroGrupo"] as const; // del grupo, no del club

/**
 * Una invitación del club hecha a mano (la junta la crearía igual). `cambio` se aplica después de crearla y saltando
 * los disparadores (al crearla, la base de datos la deja siempre pendiente y con su caducidad). Devuelve su token.
 */
function invitacion(cambio = ""): string {
  const token = sql(`insert into public.invitaciones (club_id, nombre, rol, creada_por)
              values ('${CLUB}', 'Ataque', 'socio', '${P.junta.id}') returning token;`)[0] ?? "";
  if (cambio) sql(`begin; set local session_replication_role = replica; update public.invitaciones set ${cambio} where token = '${token}'; commit;`);
  return token;
}

function sacarDelClub() {
  sql(`begin; set local session_replication_role = replica;
       delete from public.miembros where club_id = '${CLUB}' and usuario_id in (${FUERA.map((p) => `'${P[p].id}'`).join(",")});
       delete from public.invitaciones where club_id = '${CLUB}' and nombre = 'Ataque';
       commit;`);
}

test.describe("invitaciones personales", () => {
  test.afterEach(sacarDelClub);

  test("caducada, anulada o para otro email no vale", async () => {
    const caducada = invitacion("caduca_en = now() - interval '1 minute'");
    const anulada = invitacion("estado = 'anulada'");
    const deOtro = invitacion("email = 'otra.persona@aud.test'");
    const yo = await como("miembroGrupo");
    aguanta("entrar con una invitación caducada", await yo.rpc("invitacion_aceptar", { p_token: caducada }), { rechazo: true, hint: "JAU040" });
    aguanta("entrar con una invitación anulada", await yo.rpc("invitacion_aceptar", { p_token: anulada }), { rechazo: true, hint: "JAU040" });
    aguanta("entrar con la invitación de otro email", await yo.rpc("invitacion_aceptar", { p_token: deOtro }), { rechazo: true, hint: "JAU041" });
    aguanta("entrar con un token inventado", await yo.rpc("invitacion_aceptar", { p_token: "a".repeat(64) }), { rechazo: true, hint: "JAU040" });
    aguanta("visitante acepta una invitación", await visitante().rpc("invitacion_aceptar", { p_token: caducada }), { rechazo: true });
  });

  test("una invitación, tres personas a la vez: entra una", async () => {
    const token = invitacion();
    const gente = await Promise.all(FUERA.map((p) => como(p)));
    await Promise.all(gente.map((g) => g.rpc("invitacion_aceptar", { p_token: token })));
    const dentro = Number(sql(`select count(*) from public.miembros where club_id = '${CLUB}' and activo and usuario_id in (${FUERA.map((p) => `'${P[p].id}'`).join(",")});`)[0]);
    expect(dentro, `ROTO: con una sola invitación han entrado ${dentro}`).toBe(1);
  });

  test("ni se cambia el papel de una invitación, ni la acepta dos veces el mismo", async () => {
    const token = invitacion();
    aguanta("el socio se cambia la invitación a junta",
      await (await como("socio")).from("invitaciones").update({ rol: "junta" }).eq("token", token).select("id"), { nada: true });
    aguanta("alguien del grupo se cambia la invitación a junta",
      await (await como("miembroGrupo")).from("invitaciones").update({ rol: "junta" }).eq("token", token).select("id"), { nada: true });
    const yo = await como("miembroGrupo");
    const { error } = await yo.rpc("invitacion_aceptar", { p_token: token });
    expect(error, error?.message).toBeNull();
    aguanta("la misma persona usa otra vez la invitación", await yo.rpc("invitacion_aceptar", { p_token: token }), { rechazo: true });
    expect(sql(`select rol from public.miembros where club_id = '${CLUB}' and usuario_id = '${P.miembroGrupo.id}';`)[0]).toBe("socio");
  });
});

test.describe("enlace de entrada", () => {
  let token = "";
  test.beforeAll(async () => {
    const { data, error } = await (await como("junta")).rpc("enlace_entrada_abrir", { p_club: CLUB, p_nuevo: true });
    expect(error, error?.message).toBeNull();
    token = data as string;
  });
  test.afterAll(async () => {
    await (await como("junta")).rpc("enlace_entrada_cerrar", { p_club: CLUB });
    sacarDelClub();
  });

  test("solo lo abre quien lleva la gente, y entra como aspirante", async () => {
    for (const papel of ["socio", "jefeRuta", "aspirante", "miembroGrupo"] as const) {
      aguanta(`${papel} abre el enlace de entrada del club`, await (await como(papel)).rpc("enlace_entrada_abrir", { p_club: CLUB, p_nuevo: true }), { rechazo: true, hint: "JAU049" });
    }
    aguanta("alguien del grupo se pone el enlace en junta",
      await (await como("miembroGrupo")).from("enlaces_entrada").update({ rol: "junta" }).eq("club_id", CLUB).select("club_id"), { bloqueado: true });
    const { error } = await (await como("organizaGrupo")).rpc("enlace_entrada_aceptar", { p_token: token });
    expect(error, error?.message).toBeNull();
    expect(sql(`select rol from public.miembros where club_id = '${CLUB}' and usuario_id = '${P.organizaGrupo.id}';`)[0], "ROTO: por el enlace se entra con otro papel").toBe("aspirante");
  });

  test("quien se fue no vuelve por la puerta abierta, y con el enlace cerrado no entra nadie", async () => {
    sql(`update public.miembros set activo = false where club_id = '${CLUB}' and usuario_id = '${P.organizaGrupo.id}';`);
    aguanta("quien se fue vuelve por el enlace", await (await como("organizaGrupo")).rpc("enlace_entrada_aceptar", { p_token: token }), { rechazo: true, hint: "JAU039" });
    await (await como("junta")).rpc("enlace_entrada_cerrar", { p_club: CLUB });
    aguanta("entrar con el enlace cerrado", await (await como("loLleva")).rpc("enlace_entrada_aceptar", { p_token: token }), { rechazo: true, hint: "JAU040" });
    aguanta("entrar con un enlace inventado", await (await como("loLleva")).rpc("enlace_entrada_aceptar", { p_token: "b".repeat(64) }), { rechazo: true, hint: "JAU040" });
  });
});

test.describe("repetir una ruta: el GPX de otra salida", () => {
  let privada = "";
  test.beforeAll(() => {
    privada = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, ruta)
      values ('${CLUB}', 'Ataque: ruta privada', now() - interval '3 days', 'Plaza', true, now() - interval '5 days', false, '${P.jefeRuta.id}',
              '[[36.80,-2.40],[36.81,-2.40]]'::jsonb) returning id;
      commit;`)[0] ?? "";
  });
  test.afterAll(() => {
    if (privada) borrarSalida(privada);
  });

  test("sin ser del club no se baja la ruta de una salida que no es abierta", async ({ request }) => {
    const slug = sql(`select slug from public.clubes where id = '${CLUB}';`)[0];
    const r = await request.get(`http://localhost:3002/c/${slug}/salidas/${privada}/ruta.gpx`);
    expect(r.status(), "ROTO: un visitante se baja la ruta de una salida del club").toBe(404);
    // Con el id de la salida y el slug de otro grupo, tampoco.
    const otro = await request.get(`http://localhost:3002/c/auditoria-grupo/salidas/${privada}/ruta.gpx`);
    expect(otro.status(), "ROTO: con el slug de otro grupo se baja la ruta").toBe(404);
  });
});
