import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 19/12/2026: lo cambiado el 17 y el 18/12. Los frenos al confirmar con contraseña y la IP de la conexión
// (#310), y el aviso de salida cambiada (migración 165).

const P = PERSONAS;

test.describe("los frenos de la contraseña", () => {
  test("nadie se pone a cero el contador de intentos ni lo mira", async () => {
    const huella = "a".repeat(64);
    for (const [nombre, sesion] of [["visitante", visitante()], ["socio", await como("socio")]] as const) {
      aguanta(`${nombre} se borra los fallos con entrada_correcta`, await sesion.rpc("entrada_correcta", { p_email: huella }), { rechazo: true });
      aguanta(`${nombre} mira si una cuenta está frenada`, await sesion.rpc("entrada_permitida", { p_email: huella, p_ip: null }), { rechazo: true });
      aguanta(`${nombre} frena la cuenta de otro a base de fallos`, await sesion.rpc("entrada_fallida", { p_email: huella, p_ip: null }), { rechazo: true });
    }
  });
});

test.describe("aviso de salida cambiada", () => {
  let salida = "";
  test.beforeAll(() => {
    salida = sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque: salida que cambia', now() + interval '6 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}') returning id;
      commit;`)[0] ?? "";
    sql(`insert into public.asistencias (salida_id, usuario_id, club_id) values ('${salida}', '${P.socia.id}', '${CLUB}') on conflict do nothing;`);
  });
  test.afterAll(() => {
    if (salida) borrarSalida(salida);
  });

  test("la marca de «ha cambiado» la pone la base de datos, no quien edita", async () => {
    const ruta = await como("jefeRuta");
    await ruta.from("salidas").update({ cambiada_en: "2000-01-01T00:00:00Z", cambiada_por: P.socia.id }).eq("id", salida);
    expect(sql(`select coalesce(cambiada_por::text, 'nadie') from public.salidas where id = '${salida}';`)[0],
      "ROTO: quien edita se ha puesto a mano quién cambió la salida").toBe("nadie");
    const { error } = await ruta.from("salidas").update({ punto_encuentro: "Ataque: otra plaza" }).eq("id", salida).select("id");
    expect(error, error?.message).toBeNull();
    expect(sql(`select cambiada_por::text from public.salidas where id = '${salida}';`)[0], "el cambio debería quedar a nombre de quien lo hizo").toBe(P.jefeRuta.id);
  });

  test("quien no lleva la salida no la cambia para avisar a todos", async () => {
    for (const papel of ["socia", "aspirante", "miembroGrupo"] as const) {
      aguanta(`${papel} cambia el punto de encuentro de una salida que no lleva`,
        await (await como(papel)).from("salidas").update({ punto_encuentro: "Ataque: trampa" }).eq("id", salida).select("id"), { nada: true });
    }
    expect(sql(`select punto_encuentro from public.salidas where id = '${salida}';`)[0]).toBe("Ataque: otra plaza");
  });
});

// Zona de la noche: los avisos con la app cerrada (migración 115). Las suscripciones del móvil llevan la dirección de
// avisos de cada aparato, y las claves del servicio de avisos están en la caja fuerte de la base.
test.describe("avisos con la app cerrada", () => {
  let suya = "";
  test.beforeAll(() => {
    suya = sql(`insert into public.suscripciones_avisos (usuario_id, endpoint, p256dh, auth)
                values ('${P.socia.id}', 'https://avisos.ejemplo.test/ataque-socia', 'clave', 'auth') returning id;`)[0] ?? "";
  });
  test.afterAll(() => {
    sql(`delete from public.suscripciones_avisos where endpoint like 'https://avisos.ejemplo.test/ataque%';`);
  });

  test("la dirección de avisos del móvil de la socia no la ve ni la toca nadie más", async () => {
    for (const papel of ["socio", "junta", "presidencia", "miembroGrupo"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} lee la suscripción de avisos de la socia`, await yo.from("suscripciones_avisos").select("endpoint").eq("id", suya), { nada: true });
      aguanta(`${papel} borra la suscripción de la socia`, await yo.from("suscripciones_avisos").delete().eq("id", suya).select("id"), { nada: true });
      aguanta(`${papel} la quita con la función del servidor`, await yo.rpc("quitar_suscripcion_avisos", { p_endpoint: "https://avisos.ejemplo.test/ataque-socia" }), { rechazo: true });
    }
    aguanta("el socio mete una suscripción a nombre de la socia",
      await (await como("socio")).from("suscripciones_avisos").insert({ usuario_id: P.socia.id, endpoint: "https://avisos.ejemplo.test/ataque-trampa", p256dh: "x", auth: "y" }).select("id"), { rechazo: true });
    expect(sql(`select usuario_id from public.suscripciones_avisos where id = '${suya}';`)[0]).toBe(P.socia.id);
  });

  test("las claves del servicio de avisos y la cola, solo para el servidor", async () => {
    for (const [nombre, sesion] of [["visitante", visitante()], ["presidencia", await como("presidencia")]] as const) {
      aguanta(`${nombre} lee las claves de avisos de la caja fuerte`, await sesion.rpc("claves_de_avisos"), { rechazo: true });
      aguanta(`${nombre} cambia las claves de avisos`, await sesion.rpc("guardar_claves_de_avisos", { p_claves: { publica: "x", privada: "y" } }), { rechazo: true });
      aguanta(`${nombre} saca la cola de avisos de todos`, await sesion.rpc("sacar_empujes"), { rechazo: true });
    }
    aguanta("visitante se apunta a avisos", await visitante().rpc("guardar_suscripcion_avisos", { p_endpoint: "https://avisos.ejemplo.test/ataque-anon", p_p256dh: "x", p_auth: "y" }), { rechazo: true });
    aguanta("el socio guarda una dirección de avisos que no es https",
      await (await como("socio")).rpc("guardar_suscripcion_avisos", { p_endpoint: "http://avisos.ejemplo.test/ataque", p_p256dh: "x", p_auth: "y" }), { rechazo: true, hint: "JAU120" });
  });
});
