import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Zona de la noche del 3/12/2026: La Manada. Intentos de ponerse puntos sin ganarlos, con una salida que ya fue
// (montada por SQL: Rosa la organizó y fueron Miguel y Laura; la lista sin pasar).

const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
let salida = "";

test.beforeAll(() => {
  salida = salidaPasada(CLUB, PERSONAS.jefeRuta.id, [PERSONAS.jefeRuta.id, PERSONAS.socio.id, PERSONAS.socia.id]);
});
test.afterAll(() => {
  if (salida) borrarSalida(salida);
});

test.describe("moto del día", () => {
  test("nadie se vota a sí mismo", async () => {
    const r = await (await como("socio"))
      .from("votos_moto_del_dia")
      .upsert({ salida_id: salida, votante_id: PERSONAS.socio.id, elegido_id: PERSONAS.socio.id }, { onConflict: "salida_id,votante_id" })
      .select("salida_id");
    aguanta("socio se vota a sí mismo", r, { rechazo: true, hint: "JAU073" });
  });

  test("no se vota en nombre de otro", async () => {
    const r = await (await como("socio"))
      .from("votos_moto_del_dia")
      .insert({ salida_id: salida, votante_id: PERSONAS.socia.id, elegido_id: PERSONAS.socio.id })
      .select("salida_id");
    aguanta("socio vota con el nombre de Laura", r, { bloqueado: true });
  });

  test("quien no fue no vota, ni el simpatizante, ni otro club", async () => {
    for (const papel of ["aspirante", "simpatizante", "miembroGrupo"] as const) {
      const r = await (await como(papel))
        .from("votos_moto_del_dia")
        .insert({ salida_id: salida, votante_id: PERSONAS[papel].id, elegido_id: PERSONAS.socia.id })
        .select("salida_id");
      aguanta(`${papel} vota en una salida a la que no fue`, r, { bloqueado: true });
    }
  });

  test("diez votos a la vez cuentan como uno", async () => {
    const yo = await como("socio");
    await Promise.all(
      Array.from({ length: 10 }, () =>
        yo.from("votos_moto_del_dia").upsert(
          { salida_id: salida, votante_id: PERSONAS.socio.id, elegido_id: PERSONAS.socia.id },
          { onConflict: "salida_id,votante_id" },
        ),
      ),
    );
    const [n] = sql(`select count(*) from public.votos_moto_del_dia where salida_id = '${salida}'`);
    expect(Number(n), "ROTO: un mismo socio deja varios votos en la misma salida").toBeLessThanOrEqual(1);
  });
});

test.describe("lista y llegadas", () => {
  test("un socio no pasa lista ni con su salida delante", async () => {
    const r = await (await como("socio")).rpc("pasar_lista", { p_salida: salida, p_fueron: [PERSONAS.socio.id] });
    aguanta("socio pasa lista", r, { rechazo: true, hint: "JAU074" });
  });

  test("nadie se marca «fue» ni «llegó» a mano", async () => {
    const yo = await como("socio");
    const fue = await yo.from("asistencias").update({ fue: true }).eq("salida_id", salida).eq("usuario_id", PERSONAS.socio.id).select("fue");
    aguanta("socio se pone fue = true", fue, { bloqueado: true });
    const llego = await yo.from("llegadas").insert({ salida_id: salida, usuario_id: PERSONAS.socio.id, club_id: CLUB }).select("salida_id");
    aguanta("socio inserta su llegada sin «Estoy aquí»", llego, { bloqueado: true });
    const otro = await yo.from("asistencias").insert({ salida_id: salida, usuario_id: PERSONAS.aspirante.id }).select("salida_id");
    aguanta("socio apunta a otro a una salida que ya fue", otro, { bloqueado: true });
  });

  test("«Estoy aquí» lejos o fuera de hora no vale", async () => {
    // Desde el otro lado del mundo, y con coordenadas imposibles.
    for (const [lat, lon] of [[0, 0], [91, 0], [-90, 181], [Number.NaN, 0]] as const) {
      const r = await (await como("socio")).rpc("estoy_aqui", { p_salida: salida, p_lat: lat, p_lon: lon });
      aguanta(`socio marca «Estoy aquí» desde ${lat},${lon}`, r, { rechazo: true });
    }
  });

  test("quien organiza no mueve la fecha de una salida que ya fue", async () => {
    const r = await (await como("jefeRuta")).from("salidas").update({ fecha: enDias(2) }).eq("id", salida).select("id");
    aguanta("jefa de ruta mueve al futuro una salida celebrada", r, { rechazo: true, hint: "JAU027" });
  });
});

test.describe("sellos y rangos", () => {
  test("los sellos de puntos de una salida no se tocan a mano", async () => {
    const yo = await como("miembroGrupo");
    const nueva = await yo
      .from("salidas")
      .insert({ club_id: GRUPO, titulo: "Ataque: sellos", fecha: enDias(4), punto_encuentro: "Plaza" })
      .select("id, con_organizador")
      .single();
    expect(nueva.error, nueva.error?.message).toBeNull();
    const id = nueva.data!.id as string;
    try {
      expect(nueva.data!.con_organizador, "ROTO: la propuesta de un miembro nace «con quien organiza»").toBe(false);
      await yo.from("salidas").update({ con_organizador: true, fecha_puesta_en: enDias(-30) }).eq("id", id);
      const [fila] = sql(`select con_organizador || ' ' || (fecha_puesta_en > now() - interval '1 hour') from public.salidas where id = '${id}'`);
      expect(fila, "ROTO: un miembro se pone «con quien organiza» o una fecha puesta antigua").toBe("false true");
    } finally {
      await yo.from("salidas").delete().eq("id", id);
    }
  });

  test("nadie se sube el rango ni se apunta puntos", async () => {
    const yo = await como("socio");
    const rango = await yo.from("miembros").update({ rango_max: 7 }).eq("club_id", CLUB).eq("usuario_id", PERSONAS.socio.id).select("rango_max");
    aguanta("socio se pone rango_max = 7", rango, { bloqueado: true });
    const extra = await yo.from("puntos_extra").insert({ club_id: CLUB, usuario_id: PERSONAS.socio.id, puntos: 5000, motivo: "yo" }).select("id");
    aguanta("socio inserta puntos_extra", extra, { rechazo: true });
    const ajustes = await (await como("presidencia")).rpc("admin_guardar_ajustes_manada", { p_rangos: null, p_puntos: { salida: 100000 } });
    aguanta("presidenta cambia los puntos de La Manada", ajustes, { rechazo: true });
  });

  test("la clasificación y los logros de otro club no se leen", async () => {
    const yo = await como("socia");
    for (const fn of ["manada_con_rango", "logros_del_club", "mis_retos"]) {
      const r = await yo.rpc(fn, { p_club: GRUPO });
      aguanta(`socia del club pide ${fn} del grupo`, r, { bloqueado: true });
    }
  });
});
