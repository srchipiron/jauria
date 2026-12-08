import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 8/12/2026: lo cambiado el 7/12. Libros del club (migración 119), el justificante bien formado (120), salidas
// entre clubes (121) y avisos de peligro en la carretera (122).

const P = PERSONAS;
let salida = "";
let borrador = "";
let aprobada = "";

test.beforeAll(() => {
  // Una salida oficial del club dentro de 4 días, con 3 plazas, que lleva Rosa.
  salida = sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, plazas)
    values ('${CLUB}', 'Ataque: entre clubes', now() + interval '4 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', 3) returning id; commit;`)[0] ?? "";
  borrador = sql(`insert into public.actas (club_id, numero, organo, fecha, acuerdos) values ('${CLUB}', 9001, 'junta_directiva', current_date, 'Ataque: borrador') returning id;`)[0] ?? "";
  aprobada = sql(`insert into public.actas (club_id, numero, organo, fecha, acuerdos, aprobada, aprobada_en) values ('${CLUB}', 9002, 'asamblea_ordinaria', current_date, 'Ataque: aprobada', true, now()) returning id;`)[0] ?? "";
});
test.afterAll(() => {
  if (salida) borrarSalida(salida);
  sql(`begin; set local session_replication_role = replica; delete from public.actas where id in ('${borrador}', '${aprobada}'); commit;
       delete from public.peligros where nota like 'Ataque%';
       delete from public.movimientos where concepto like 'Ataque%';`);
});

test.describe("libros del club", () => {
  test("el libro de socios solo lo ve quien lleva la gente", async () => {
    for (const papel of ["socio", "jefeRuta", "aspirante", "simpatizante", "miembroGrupo"] as const) {
      aguanta(`${papel} lee el libro de socios`, await (await como(papel)).from("libro_socios").select("*").eq("club_id", CLUB), { nada: true });
    }
    aguanta("visitante lee el libro de socios", await visitante().from("libro_socios").select("*"), { bloqueado: true });
    aguanta("el secretario escribe en el libro de socios a mano", await (await como("junta")).from("libro_socios").insert({ club_id: CLUB, numero: 999, nombre: "Ataque", rol: "socio", alta: "2026-01-01" }).select("id"), { rechazo: true });
  });

  test("actas: los borradores, solo la junta; las aprobadas, solo socios; y no se tocan", async () => {
    aguanta("socio lee un acta en borrador", await (await como("socio")).from("actas").select("id").eq("id", borrador), { nada: true });
    const vista = await (await como("socio")).from("actas").select("id").eq("id", aprobada);
    expect(vista.data?.length, "Miguel debería ver el acta aprobada").toBe(1);
    for (const papel of ["simpatizante", "miembroGrupo"] as const) {
      aguanta(`${papel} lee un acta aprobada`, await (await como(papel)).from("actas").select("id").eq("id", aprobada), { nada: true });
    }
    const junta = await como("junta");
    aguanta("el secretario cambia un acta aprobada", await junta.from("actas").update({ acuerdos: "Ataque: cambiado" }).eq("id", aprobada).select("id"), { rechazo: true, hint: "JAU127" });
    aguanta("el secretario borra un acta aprobada", await junta.from("actas").delete().eq("id", aprobada).select("id"), { rechazo: true, hint: "JAU127" });
    aguanta("un socio escribe un acta", await (await como("socio")).from("actas").insert({ club_id: CLUB, numero: 9003, organo: "junta_directiva", fecha: "2026-12-01", acuerdos: "Ataque" }).select("id"), { bloqueado: true });
  });
});

test.describe("justificante bien formado", () => {
  test("ninguna ruta que salga de la carpeta del club, ni con trucos", async () => {
    const junta = await como("junta");
    for (const ruta of [`${CLUB}/j.x/../../${GRUPO}/d.x.pdf`, `${CLUB}/j.${"0".repeat(36)}.exe`, `${CLUB}/j..pdf`, `${CLUB}//j.x.pdf`]) {
      const r = await junta.from("movimientos")
        .insert({ club_id: CLUB, tipo: "gasto", concepto: "Ataque ruta", importe: 1, justificante_ruta: ruta, justificante_tipo: "application/pdf" })
        .select("id");
      aguanta(`el secretario pone de justificante «${ruta.slice(-30)}»`, r, { rechazo: true });
    }
  });
});

test.describe("salidas entre clubes", () => {
  test("solo invita quien organiza, a otro club y a una salida que no ha pasado", async () => {
    aguanta("socio invita al grupo", await (await como("socio")).rpc("invitar_club", { p_salida: salida, p_club: GRUPO }), { rechazo: true, hint: "JAU129" });
    aguanta("Rafa (otro club) invita a su grupo", await (await como("miembroGrupo")).rpc("invitar_club", { p_salida: salida, p_club: GRUPO }), { rechazo: true, hint: "JAU129" });
    aguanta("Rosa invita a su propio club", await (await como("jefeRuta")).rpc("invitar_club", { p_salida: salida, p_club: CLUB }), { rechazo: true, hint: "JAU130" });
    aguanta("Rosa invita a un club que no existe", await (await como("jefeRuta")).rpc("invitar_club", { p_salida: salida, p_club: "00000000-0000-4000-8000-000000000000" }), { rechazo: true });
  });

  test("solo contesta quien organiza en el club invitado, y solo va gente del invitado", async () => {
    const ok = await (await como("jefeRuta")).rpc("invitar_club", { p_salida: salida, p_club: GRUPO });
    expect(ok.error, ok.error?.message).toBeNull();
    aguanta("Rafa se va de visita sin que su grupo haya aceptado", await (await como("miembroGrupo")).rpc("ir_de_visita", { p_club: GRUPO, p_salida: salida, p_voy: true }), { rechazo: true, hint: "JAU131" });
    aguanta("Rafa (miembro) acepta la invitación", await (await como("miembroGrupo")).rpc("responder_invitacion", { p_club: GRUPO, p_salida: salida, p_vamos: true }), { rechazo: true, hint: "JAU132" });
    aguanta("Rosa acepta por el grupo", await (await como("jefeRuta")).rpc("responder_invitacion", { p_club: GRUPO, p_salida: salida, p_vamos: true }), { rechazo: true, hint: "JAU132" });
    const si = await (await como("loLleva")).rpc("responder_invitacion", { p_club: GRUPO, p_salida: salida, p_vamos: true });
    expect(si.error, si.error?.message).toBeNull();
    aguanta("Miguel se apunta como si fuera del grupo", await (await como("socio")).rpc("ir_de_visita", { p_club: GRUPO, p_salida: salida, p_voy: true }), { rechazo: true, hint: "JAU131" });
    aguanta("Miguel mira las salidas conjuntas del grupo", await (await como("socio")).rpc("salidas_conjuntas", { p_club: GRUPO }), { nada: true });
    aguanta("Rafa mira quién viene de cada club invitado", await (await como("miembroGrupo")).rpc("invitados_de_salida", { p_salida: salida }), { nada: true });
  });

  test("las plazas no se desbordan aunque el grupo entero entre a la vez", async () => {
    const grupo = ["loLleva", "organizaGrupo", "miembroGrupo", "miembro2Grupo", "miembro3Grupo"] as const;
    const clientes = await Promise.all(grupo.map((g) => como(g)));
    await Promise.all(clientes.map((c) => c.rpc("ir_de_visita", { p_club: GRUPO, p_salida: salida, p_voy: true })));
    const n = Number(sql(`select private.plazas_ocupadas('${salida}')`)[0]);
    expect(n, `ROTO: la salida de 3 plazas tiene ${n} ocupadas`).toBeLessThanOrEqual(3);
  });
});

test.describe("avisos de peligro en la carretera", () => {
  test("los pone y los ve la gente del club, y nada más", async () => {
    const ok = await (await como("socia")).from("peligros").insert({ club_id: CLUB, tipo: "gravilla", nota: "Ataque: gravilla", lat: 36.9, lon: -2.1 }).select("id").single();
    expect(ok.error, ok.error?.message).toBeNull();
    const id = ok.data!.id as string;
    for (const papel of ["miembroGrupo", "simpatizante"] as const) {
      aguanta(`${papel} lee los peligros del club`, await (await como(papel)).from("peligros").select("id").eq("id", id), { nada: true });
      aguanta(`${papel} vota «ya no está» en un peligro del club`, await (await como(papel)).rpc("peligro_votar", { p_peligro: id, p_sigue: false }), { rechazo: true });
    }
    aguanta("Rafa pone un peligro en el club", await (await como("miembroGrupo")).from("peligros").insert({ club_id: CLUB, tipo: "obras", nota: "Ataque", lat: 36.9, lon: -2.1 }).select("id"), { bloqueado: true });
    aguanta("visitante lee peligros", await visitante().from("peligros").select("id"), { bloqueado: true });
    aguanta("Miguel quita el peligro de Laura", await (await como("socio")).from("peligros").delete().eq("id", id).select("id"), { nada: true });
    for (const [lat, lon, nota] of [[91, 0, "Ataque"], [0, 181, "Ataque"], [36.9, -2.1, "Ataque " + "x".repeat(200)]] as const) {
      aguanta(`Laura pone un peligro en ${lat},${lon} (${nota.length} letras)`, await (await como("socia")).from("peligros").insert({ club_id: CLUB, tipo: "bache", nota, lat, lon }).select("id"), { rechazo: true });
    }
    aguanta("Laura se pone otro usuario en el aviso", await (await como("socia")).from("peligros").insert({ club_id: CLUB, tipo: "bache", nota: "Ataque", lat: 36.9, lon: -2.1, usuario_id: P.socio.id }).select("id"), { rechazo: true });
  });

  test("no más de 10 avisos al día aunque se manden a la vez", async () => {
    const yo = await como("socio");
    await Promise.all(Array.from({ length: 15 }, (_, i) => yo.from("peligros").insert({ club_id: CLUB, tipo: "otro", nota: `Ataque ${i}`, lat: 36.9, lon: -2.1 })));
    const n = Number(sql(`select count(*) from public.peligros where usuario_id = '${P.socio.id}' and creado_en > now() - interval '1 hour'`)[0]);
    expect(n, `ROTO: Miguel ha puesto ${n} avisos de peligro (el tope es 10 al día)`).toBeLessThanOrEqual(10);
  });
});
