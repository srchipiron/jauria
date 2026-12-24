import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 24/12/2026, zona nueva: el chat del club. Quién escribe en cada canal (general, junta, salida, noticia),
// quién borra, las citas («responder a») y los mensajes de voz. El freno de 10 mensajes ya está en `topes.spec.ts` y
// las reacciones en `novedades-2026-12-05.spec.ts`.

const P = PERSONAS;
const MARCA = "Ataque chat";
const voz = (club: string) => `${club}/v.${randomUUID()}.webm`;

test.describe("el chat del club", () => {
  let salida = "";
  let deLaJunta = "";
  let deLaSocia = "";
  let vozDeLaSocia = "";
  const audioSocia = voz(CLUB);
  test.beforeAll(() => {
    salida = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', '${MARCA}', now() + interval '3 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}') returning id; commit;`)[0] ?? "";
    const [j, s, v] = sql(`begin; set local session_replication_role = replica;
      insert into public.chat_mensajes (club_id, canal, texto, autor_id) values ('${CLUB}', 'junta', '${MARCA}: secreto de la junta', '${P.junta.id}') returning id;
      insert into public.chat_mensajes (club_id, canal, texto, autor_id) values ('${CLUB}', 'general', '${MARCA}: de la socia', '${P.socia.id}') returning id;
      insert into public.chat_mensajes (club_id, canal, salida_id, texto, autor_id, audio_ruta, audio_ms)
        values ('${CLUB}', 'salida', '${salida}', '🎙️', '${P.socia.id}', '${audioSocia}', 2000) returning id;
      commit;`);
    deLaJunta = j ?? "";
    deLaSocia = s ?? "";
    vozDeLaSocia = v ?? "";
  });
  test.afterAll(() => {
    sql(`begin; set local session_replication_role = replica;
      delete from public.chat_mensajes where texto like '${MARCA}%' or id = '${vozDeLaSocia}' or salida_id = '${salida}'; commit;`);
    if (salida) borrarSalida(salida);
  });

  test("cada uno escribe solo en los canales que le tocan y con su nombre", async () => {
    const socio = await como("socio");
    aguanta("el socio escribe en el chat de la junta", await socio.from("chat_mensajes").insert({ club_id: CLUB, canal: "junta", texto: `${MARCA} colado` }).select("id"), { bloqueado: true });
    aguanta("el socio escribe en nombre de la socia", await socio.from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: `${MARCA} falso`, autor_id: P.socia.id }).select("id"), { bloqueado: true });
    aguanta("el socio escribe en el chat del grupo", await socio.from("chat_mensajes").insert({ club_id: GRUPO, canal: "general", texto: `${MARCA} fuera` }).select("id"), { bloqueado: true });
    const grupo = await como("miembroGrupo");
    // Diciendo que es de su grupo, pero colgado de una salida del club: la base de datos lo lleva al club de la salida.
    aguanta("alguien del grupo escribe en una salida del club", await grupo.from("chat_mensajes").insert({ club_id: GRUPO, canal: "salida", salida_id: salida, texto: `${MARCA} fuera` }).select("id"), { bloqueado: true });
    aguanta("el simpatizante escribe en el chat del club", await (await como("simpatizante")).from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: `${MARCA} simpatizante` }).select("id"), { bloqueado: true });
    expect(sql(`select count(*) from public.chat_mensajes where texto like '${MARCA} %';`)[0], "ROTO: se ha colado un mensaje en el chat").toBe("0");
  });

  test("nadie cambia ni borra lo que escribió otro (salvo quien modera)", async () => {
    const socio = await como("socio");
    aguanta("el socio cambia el mensaje de la socia", await socio.from("chat_mensajes").update({ texto: "cambiado" }).eq("id", deLaSocia).select("id"), { bloqueado: true });
    aguanta("el socio borra el mensaje de la socia", await socio.from("chat_mensajes").delete().eq("id", deLaSocia).select("id"), { nada: true });
    // Quien organiza salidas modera el chat de las salidas, no el general.
    aguanta("el jefe de ruta borra un mensaje del chat general", await (await como("jefeRuta")).from("chat_mensajes").delete().eq("id", deLaSocia).select("id"), { nada: true });
    aguanta("alguien del grupo borra un mensaje del club", await (await como("miembroGrupo")).from("chat_mensajes").delete().eq("id", deLaSocia).select("id"), { nada: true });
    aguanta("el socio borra un mensaje de la junta", await socio.from("chat_mensajes").delete().eq("id", deLaJunta).select("id"), { nada: true });
    expect(sql(`select count(*) from public.chat_mensajes where id in ('${deLaSocia}', '${deLaJunta}');`)[0], "ROTO: alguien ha borrado un mensaje de otro").toBe("2");
  });

  test("citar un mensaje de la junta desde el chat general no lo enseña", async () => {
    const socio = await como("socio");
    const { data, error } = await socio.from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: `${MARCA}: respondo`, responde_a: deLaJunta }).select("id, responde_a");
    expect(error, error?.message).toBeNull();
    expect((data ?? [])[0]?.responde_a ?? null, "ROTO: un mensaje del chat general cita uno de la junta").toBeNull();
    const cita = await socio.from("chat_mensajes").select("id, texto").eq("id", deLaJunta);
    aguanta("el socio lee el mensaje de la junta que intentó citar", cita, { nada: true });
  });

  test("un mensaje de voz no puede apuntar al audio de otro ni a otro fichero", async () => {
    const socio = await como("socio");
    const nuevo = (audio_ruta: string, extra: Record<string, unknown> = {}) =>
      socio.from("chat_mensajes").insert({ club_id: CLUB, canal: "salida", salida_id: salida, texto: `${MARCA} voz`, audio_ruta, audio_ms: 1000, ...extra }).select("id");
    aguanta("el socio manda como suyo el audio de la socia", await nuevo(audioSocia), { rechazo: true });
    aguanta("el socio manda un audio guardado en el grupo", await nuevo(voz(GRUPO)), { rechazo: true });
    aguanta("el socio manda como audio una foto del club", await nuevo(`${CLUB}/logo.webp`), { rechazo: true });
    aguanta("el socio manda como audio un fichero de otra carpeta", await nuevo(`${CLUB}/../${GRUPO}/v.${randomUUID()}.webm`), { rechazo: true });
    aguanta("el socio manda un audio en el chat general", await socio.from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: `${MARCA} voz`, audio_ruta: voz(CLUB), audio_ms: 1000 }).select("id"), { rechazo: true });
    expect(sql(`select count(*) from public.chat_mensajes where audio_ruta = '${audioSocia}';`)[0]).toBe("1");
  });
});
