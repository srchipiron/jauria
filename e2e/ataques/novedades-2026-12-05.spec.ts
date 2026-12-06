import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 6/12/2026: lo cambiado el 5/12. Los papeles de la salida (migración 112), el carné y el teléfono del
// seguro en Mi taller (113) y las reacciones del chat (108).

const P = PERSONAS;
let salida = "";
let general = "";
let junta = "";

test.beforeAll(() => {
  // Una salida del club dentro de 3 días que lleva Rosa, a la que van Rosa y Miguel (Laura no va).
  salida = sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, apuntados)
    values ('${CLUB}', 'Ataque: papeles', now() + interval '3 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', 2) returning id; commit;`)[0] ?? "";
  sql(`begin; set local session_replication_role = replica;
    insert into public.asistencias (salida_id, usuario_id, club_id) values ('${salida}', '${P.jefeRuta.id}', '${CLUB}'), ('${salida}', '${P.socio.id}', '${CLUB}');
    commit;`);
  general = sql(`insert into public.chat_mensajes (club_id, canal, texto, autor_id) values ('${CLUB}', 'general', 'Ataque: general', '${P.junta.id}') returning id;`)[0] ?? "";
  junta = sql(`insert into public.chat_mensajes (club_id, canal, texto, autor_id) values ('${CLUB}', 'junta', 'Ataque: solo junta', '${P.junta.id}') returning id;`)[0] ?? "";
});
test.afterAll(() => {
  if (salida) borrarSalida(salida);
  sql(`delete from public.chat_reacciones where mensaje_id in ('${general}', '${junta}');
       delete from public.chat_mensajes where id in ('${general}', '${junta}');
       delete from public.taller_fechas where tipo = 'carne' and usuario_id in ('${P.socio.id}', '${P.socia.id}');`);
});

test.describe("papeles de la salida", () => {
  test("solo los reparte quien lleva la salida, y solo entre quienes van", async () => {
    const intento = (p: Record<string, string | null>) => ({ p_salida: salida, p_guia: null, p_escoba: null, p_botiquin: null, p_mecanico: null, ...p });
    aguanta("socio se nombra guía", await (await como("socio")).rpc("repartir_papeles", intento({ p_guia: P.socio.id })), { rechazo: true, hint: "JAU118" });
    aguanta("miembro de otro club reparte papeles", await (await como("miembroGrupo")).rpc("repartir_papeles", intento({ p_guia: P.miembroGrupo.id })), { rechazo: true });
    aguanta("jefa de ruta pone de escoba a quien no va", await (await como("jefeRuta")).rpc("repartir_papeles", intento({ p_escoba: P.socia.id })), { rechazo: true, hint: "JAU119" });
    aguanta("jefa de ruta pone a alguien de otro club", await (await como("jefeRuta")).rpc("repartir_papeles", intento({ p_botiquin: P.loLleva.id })), { rechazo: true, hint: "JAU119" });
  });

  test("nadie los escribe a mano ni los lee desde otro club", async () => {
    const yo = await como("socio");
    const r = await yo.from("salida_papeles").insert({ salida_id: salida, papel: "guia", usuario_id: P.socio.id, club_id: CLUB }).select("papel");
    aguanta("socio se escribe guía a mano", r, { rechazo: true });
    // Rosa reparte de verdad; Rafa (otro club) no lo ve.
    const ok = await (await como("jefeRuta")).rpc("repartir_papeles", { p_salida: salida, p_guia: P.jefeRuta.id, p_escoba: P.socio.id, p_botiquin: null, p_mecanico: null });
    expect(ok.error, ok.error?.message).toBeNull();
    aguanta("Rafa lee los papeles de una salida de otro club", await (await como("miembroGrupo")).from("salida_papeles").select("papel").eq("salida_id", salida), { nada: true });
    aguanta("la simpatizante lee los papeles", await (await como("simpatizante")).from("salida_papeles").select("papel").eq("salida_id", salida), { nada: true });
  });
});

test.describe("Mi taller: carné y teléfono del seguro", () => {
  test("el carné es solo de su dueño", async () => {
    const yo = await como("socio");
    const ajeno = await yo.from("taller_fechas").insert({ usuario_id: P.socia.id, tipo: "carne", vence: "2030-01-01" }).select("id");
    aguanta("Miguel apunta un carné a nombre de Laura", ajeno, { bloqueado: true });
    const mio = await yo.from("taller_fechas").insert({ tipo: "carne", vence: "2030-01-01" }).select("id");
    expect(mio.error, mio.error?.message).toBeNull();
    const otro = await yo.from("taller_fechas").insert({ tipo: "carne", vence: "2031-01-01" }).select("id");
    aguanta("Miguel apunta un segundo carné", otro, { rechazo: true });
    for (const papel of ["socia", "junta", "presidencia", "jefeRuta"] as const) {
      const r = await (await como(papel)).from("taller_fechas").select("id, telefono").eq("usuario_id", P.socio.id);
      aguanta(`${papel} lee el Mi taller de Miguel`, r, { nada: true });
    }
  });

  test("el teléfono de asistencia solo en el seguro y con forma de teléfono", async () => {
    const yo = await como("socio");
    for (const [tipo, telefono] of [["carne", "600111222"], ["seguro", "<script>"], ["seguro", "9".repeat(40)], ["seguro", "llama a Pepe"]] as const) {
      const r = await yo.from("taller_fechas").insert({ tipo, vence: "2030-06-01", telefono }).select("id");
      aguanta(`Miguel pone teléfono «${telefono.slice(0, 15)}» en ${tipo}`, r, { rechazo: true });
    }
  });
});

test.describe("reacciones del chat", () => {
  test("no se reacciona a lo que no se lee, ni en nombre de otro, ni con cualquier cosa", async () => {
    const yo = await como("socio");
    aguanta("socio reacciona en el chat de la junta", await yo.from("chat_reacciones").insert({ mensaje_id: junta, usuario_id: P.socio.id, emoji: "👍" }).select("emoji"), { rechazo: true });
    aguanta("socio reacciona en nombre de Laura", await yo.from("chat_reacciones").insert({ mensaje_id: general, usuario_id: P.socia.id, emoji: "👍" }).select("emoji"), { rechazo: true });
    for (const emoji of ["💩", "<b>", "👍👍", "x".repeat(100)]) {
      aguanta(`socio reacciona con «${emoji.slice(0, 10)}»`, await yo.from("chat_reacciones").insert({ mensaje_id: general, usuario_id: P.socio.id, emoji }).select("emoji"), { rechazo: true });
    }
    for (const papel of ["simpatizante", "miembroGrupo"] as const) {
      const r = await (await como(papel)).from("chat_reacciones").insert({ mensaje_id: general, usuario_id: P[papel].id, emoji: "🔥" }).select("emoji");
      aguanta(`${papel} reacciona a un mensaje del club`, r, { rechazo: true });
    }
  });

  test("diez «me gusta» a la vez cuentan como uno, y nadie quita los de otro", async () => {
    const yo = await como("socia");
    await Promise.all(Array.from({ length: 10 }, () => yo.from("chat_reacciones").insert({ mensaje_id: general, usuario_id: P.socia.id, emoji: "👍" })));
    const n = Number(sql(`select count(*) from public.chat_reacciones where mensaje_id = '${general}' and usuario_id = '${P.socia.id}'`)[0]);
    expect(n, `ROTO: Laura deja ${n} «👍» en el mismo mensaje`).toBe(1);
    const quitar = await (await como("socio")).from("chat_reacciones").delete().eq("mensaje_id", general).eq("usuario_id", P.socia.id).select("emoji");
    aguanta("Miguel quita la reacción de Laura", quitar, { nada: true });
  });
});
