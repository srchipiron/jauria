import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Auditoría de seguridad del 8/12/2026 (pedida por el dueño): ids de otro club, cantidades, pagos y papeles. Todo por
// la API con la sesión de cada persona.

const P = PERSONAS;
let salida = "";
let inscripcion = "";
let motoLaura = "";
let cuota = "";

test.beforeAll(async () => {
  salida = sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, inscripcion, inscripcion_precio)
    values ('${CLUB}', 'Ataque: seguridad', now() + interval '6 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', true, 25) returning id; commit;`)[0] ?? "";
  inscripcion = sql(`insert into public.inscripciones (salida_id, club_id, usuario_id, nombre) values ('${salida}', '${CLUB}', '${P.socio.id}', 'Miguel Santos') returning id;`)[0] ?? "";
  cuota = sql(`insert into public.cuotas (club_id, nombre, importe) values ('${CLUB}', 'Ataque: cuota', 40) returning id;`)[0] ?? "";
  const m = await (await como("socia")).from("motos").insert({ usuario_id: P.socia.id, nombre: "Ataque: moto de Laura" }).select("id").single();
  motoLaura = (m.data?.id as string) ?? "";
});
test.afterAll(() => {
  if (salida) borrarSalida(salida);
  sql(`delete from public.inscripciones where id = '${inscripcion}';
       delete from public.cuota_pagos where cuota_id = '${cuota}'; delete from public.cuotas where id = '${cuota}';
       delete from public.motos where id = '${motoLaura}';`);
});

test.describe("ids de otro club o de otra persona (IDOR)", () => {
  test("Rafa, del grupo, no toca nada del club por su id", async () => {
    const rafa = await como("miembroGrupo");
    aguanta("Rafa cambia el título de una salida del club", await rafa.from("salidas").update({ titulo: "Hackeado" }).eq("id", salida).select("id"), { nada: true });
    aguanta("Rafa borra una salida del club", await rafa.from("salidas").delete().eq("id", salida).select("id"), { nada: true });
    aguanta("Rafa lee la inscripción de Miguel", await rafa.from("inscripciones").select("*").eq("id", inscripcion), { nada: true });
    aguanta("Rafa lee las cuotas del club", await rafa.from("cuotas").select("*").eq("club_id", CLUB), { nada: true });
    aguanta("Rafa lee las invitaciones del club", await rafa.from("invitaciones").select("token").eq("club_id", CLUB), { bloqueado: true });
    aguanta("Rafa lee la ficha de Laura", await rafa.rpc("ficha_socio", { p_club: CLUB, p_usuario: P.socia.id }), { bloqueado: true });
    aguanta("Rafa lee las ubicaciones del club", await rafa.from("ubicaciones").select("*").eq("club_id", CLUB), { bloqueado: true });
    aguanta("Rafa lee los documentos del club", await rafa.from("documentos").select("id").eq("club_id", CLUB), { bloqueado: true });
    aguanta("Rafa se apunta a una salida del club", await rafa.from("asistencias").insert({ salida_id: salida }).select("salida_id"), { bloqueado: true });
  });

  test("nadie toca la moto, el perfil ni los datos reservados de otro", async () => {
    const yo = await como("socio");
    aguanta("Miguel renombra la moto de Laura", await yo.from("motos").update({ nombre: "Mía" }).eq("id", motoLaura).select("id"), { nada: true });
    aguanta("Miguel borra la moto de Laura", await yo.from("motos").delete().eq("id", motoLaura).select("id"), { nada: true });
    aguanta("Miguel cambia el perfil de Laura", await yo.from("perfiles").update({ nombre: "Hackeada" }).eq("id", P.socia.id).select("id"), { nada: true });
    aguanta("Miguel lee el teléfono de Laura", await yo.from("perfiles_reservados").select("*").eq("usuario_id", P.socia.id), { nada: true });
    aguanta("Miguel lee la matrícula de Laura", await yo.from("motos_reservado").select("*").eq("moto_id", motoLaura), { nada: true });
    aguanta("Miguel lee las matrículas de la salida", await yo.rpc("matriculas_de_salida", { p_salida: salida }), { bloqueado: true });
    aguanta("visitante lee perfiles", await visitante().from("perfiles").select("id, nombre"), { bloqueado: true });
  });
});

test.describe("cantidades", () => {
  test("plazas, precios, acompañantes, importes y km raros no entran", async () => {
    const rosa = await como("jefeRuta");
    for (const [campo, valor] of [["plazas", -1], ["plazas", 0], ["inscripcion_precio", -5], ["inscripcion_precio", 1e9], ["inscripcion_plazas", -3]] as const) {
      aguanta(`Rosa pone ${campo} = ${valor}`, await rosa.from("salidas").update({ [campo]: valor }).eq("id", salida).select("id"), { rechazo: true });
    }
    const junta = await como("junta");
    for (const importe of [-10, 1e12]) {
      aguanta(`el secretario pone una cuota de ${importe}`, await junta.from("cuotas").insert({ club_id: CLUB, nombre: "Ataque raro", importe }).select("id"), { rechazo: true });
    }
    const yo = await como("socio");
    for (const acompanantes of [-1, 4, 99]) {
      const r = await yo.rpc("inscribirse", {
        p_salida: salida, p_nombre: "Miguel", p_telefono: null, p_email: null, p_moto: null, p_club_de_origen: null,
        p_talla: null, p_comida: false, p_acompanantes: acompanantes, p_nota: null,
      });
      aguanta(`Miguel se inscribe con ${acompanantes} acompañantes`, r, { rechazo: true });
    }
  });
});

test.describe("pagos", () => {
  test("nadie se marca pagado a sí mismo ni cambia el plan del club", async () => {
    const yo = await como("socio");
    aguanta("Miguel se marca la inscripción pagada", await yo.from("inscripciones").update({ pagada: true }).eq("id", inscripcion).select("id"), { bloqueado: true });
    aguanta("Miguel se marca pagado con la función", await yo.rpc("marcar_inscripcion_pagada", { p_inscripcion: inscripcion, p_pagada: true }), { rechazo: true });
    aguanta("Miguel se apunta la cuota pagada", await yo.from("cuota_pagos").insert({ cuota_id: cuota, club_id: CLUB, usuario_id: P.socio.id }).select("cuota_id"), { bloqueado: true });
    const pres = await como("presidencia");
    aguanta("la presidenta se pone el plan pagado", await pres.from("suscripciones").update({ pagado_hasta: "2030-12-31" }).eq("club_id", CLUB).select("club_id"), { bloqueado: true });
    aguanta("la presidenta cambia su plan con la función de la administración", await pres.rpc("admin_guardar_suscripcion", { p_club: CLUB, p_plan: "club", p_fundador: true, p_importe: 0, p_pagado_hasta: "2030-12-31" }), { rechazo: true });
    const [pagada] = sql(`select pagada from public.inscripciones where id = '${inscripcion}'`);
    expect(pagada, "ROTO: la inscripción de Miguel acabó pagada").toBe("f");
  });
});

test.describe("papeles", () => {
  test("nadie se sube de papel ni se da permisos", async () => {
    const yo = await como("socio");
    aguanta("Miguel se da un permiso suelto", await yo.from("permisos_miembro").insert({ club_id: CLUB, usuario_id: P.socio.id, permiso: "socios.gestionar", concedido: true }).select("permiso"), { bloqueado: true });
    aguanta("Miguel cambia el reparto de permisos del club", await yo.from("permisos_rol").insert({ club_id: CLUB, rol: "socio", permiso: "socios.gestionar" }).select("permiso"), { bloqueado: true });
    aguanta("Miguel mete a un amigo en el club", await yo.from("miembros").insert({ club_id: CLUB, usuario_id: P.loLleva.id, rol: "socio" }).select("usuario_id"), { bloqueado: true });
    aguanta("Miguel se cambia de papel", await yo.from("miembros").update({ rol: "junta" }).eq("club_id", CLUB).eq("usuario_id", P.socio.id).select("rol"), { bloqueado: true });
    aguanta("el secretario invita como presidente", await (await como("junta")).from("invitaciones").insert({ club_id: CLUB, nombre: "Colado", rol: "presidente" }).select("id"), { rechazo: true });
    aguanta("la presidenta del club se mete en el grupo", await (await como("presidencia")).from("miembros").insert({ club_id: GRUPO, usuario_id: P.presidencia.id, rol: "presidente" }).select("usuario_id"), { bloqueado: true });
  });
});
