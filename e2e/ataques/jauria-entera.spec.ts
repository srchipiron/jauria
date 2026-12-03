import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Ronda extra del 3/12/2026 (pedida por el dueño): lo publicado hoy en la v0.63.0 (migración 98). La clasificación de
// toda Jauría, la Liga partida en clubes y grupos y la rareza de los logros en toda Jauría.
//
// Escenario (por SQL): una salida del club, oficial y ya celebrada, a la que fueron Rosa, Carmen, Miguel, Laura y la
// simpatizante Inés, con 4 «Estoy aquí». Solo Laura (y la simpatizante) piden salir en la clasificación de Jauría.

type Fila = { puesto: number; nombre: string; club: string; soy_yo: boolean; visible: boolean; salidas: number };
const P = PERSONAS;
let buena = "";
let floja = "";

test.beforeAll(async () => {
  const fueron = [P.jefeRuta.id, P.presidencia.id, P.socio.id, P.socia.id, P.simpatizante.id];
  buena = salidaPasada(CLUB, P.jefeRuta.id, fueron, 26, [P.jefeRuta.id, P.presidencia.id, P.socio.id, P.socia.id], 120);
  // Otra salida otro día con solo 3 «Estoy aquí»: no debe contar para Jauría.
  floja = salidaPasada(CLUB, P.jefeRuta.id, fueron, 50, [P.jefeRuta.id, P.socio.id, P.socia.id], 90);
  for (const papel of ["socia", "simpatizante"] as const) {
    const r = await (await como(papel)).from("perfiles").update({ en_jauria: true }).eq("id", P[papel].id).select("id");
    expect(r.error, r.error?.message).toBeNull();
  }
});
test.afterAll(async () => {
  if (buena) borrarSalida(buena);
  if (floja) borrarSalida(floja);
  sql(`update public.perfiles set en_jauria = false where id in ('${P.socia.id}', '${P.simpatizante.id}')`);
});

async function clasificacion(papel: Parameters<typeof como>[0]) {
  const r = await (await como(papel)).rpc("clasificacion_jauria", { p_anio: null });
  expect(r.error, r.error?.message).toBeNull();
  return (r.data ?? []) as Fila[];
}

test.describe("clasificación de toda Jauría", () => {
  test("sin sesión no se ve nada", async () => {
    aguanta("visitante pide clasificacion_jauria", await visitante().rpc("clasificacion_jauria", { p_anio: null }), { bloqueado: true });
  });

  test("solo sale quien lo pide, y cada uno se ve a sí mismo", async () => {
    const miguel = await clasificacion("socio");
    expect(miguel.some((f) => f.nombre.startsWith("Laura")), "Laura lo pidió y debería salir").toBe(true);
    const yo = miguel.find((f) => f.soy_yo);
    expect(yo, "Miguel debería ver su propio puesto").toBeTruthy();
    expect(yo?.visible, "ROTO: Miguel sale como visible sin haberlo pedido").toBe(false);
    for (const callado of ["Carmen", "Rosa"]) {
      expect(miguel.some((f) => f.nombre.startsWith(callado)), `ROTO: ${callado} sale en Jauría sin pedirlo`).toBe(false);
    }
  });

  test("desde otro club solo se ve a quien lo pidió, sin apellidos ni foto", async () => {
    const rafa = await clasificacion("miembroGrupo");
    const nombres = rafa.map((f) => f.nombre).join(" | ");
    expect(nombres, "ROTO: Rafa (otro club) ve a Miguel, que no lo pidió").not.toContain("Miguel");
    expect(nombres, "ROTO: sale el apellido entero de Laura").not.toContain("Pineda");
    expect(rafa.some((f) => f.nombre.startsWith("Laura")), "Laura debería salir para todo Jauría").toBe(true);
    expect(Object.keys(rafa[0] ?? {}).some((k) => /foto|usuario|id$/.test(k)), "ROTO: la clasificación trae ids o fotos").toBe(false);
  });

  test("la simpatizante no entra aunque lo pida, y 3 «Estoy aquí» no bastan", async () => {
    const filas = await clasificacion("socia");
    expect(filas.some((f) => f.nombre.startsWith("Inés")), "ROTO: una simpatizante sale en la clasificación").toBe(false);
    const laura = filas.find((f) => f.soy_yo);
    expect(laura?.salidas, "ROTO: cuenta la salida con solo 3 «Estoy aquí»").toBe(1);
  });

  test("nadie cambia el «salir en Jauría» de otro", async () => {
    const r = await (await como("socio")).from("perfiles").update({ en_jauria: true }).eq("id", P.presidencia.id).select("id");
    aguanta("Miguel pone a Carmen en la clasificación de Jauría", r, { nada: true });
  });

  test("años raros no rompen nada", async () => {
    const yo = await como("socio");
    for (const anio of [0, -1, 3000, 2147483647, -2147483648]) {
      const r = await yo.rpc("clasificacion_jauria", { p_anio: anio });
      expect(r.error, `clasificacion_jauria(${anio}) da error: ${r.error?.message}`).toBeNull();
    }
  });
});

test.describe("rareza en toda Jauría", () => {
  test("las cifras no se leen ni se tocan a mano", async () => {
    const yo = await como("socio");
    aguanta("socio lee logros_recuento", await yo.from("logros_recuento").select("*"), { bloqueado: true });
    const falsa = await yo.from("logros_recuento").upsert({ club_id: CLUB, clave: "campeon", tienen: 0, de: 1000 }).select("clave");
    aguanta("socio escribe la rareza de «campeón»", falsa, { rechazo: true });
    aguanta("socio borra las cifras", await yo.from("logros_recuento").delete().eq("club_id", CLUB).select("clave"), { bloqueado: true });
    aguanta("visitante pide rareza_jauria", await visitante().rpc("rareza_jauria"), { bloqueado: true });
  });

  test("la rareza no dice de qué club es nadie", async () => {
    const r = await (await como("socio")).rpc("rareza_jauria");
    expect(r.error, r.error?.message).toBeNull();
    for (const fila of (r.data ?? []) as Record<string, unknown>[]) {
      expect(Object.keys(fila).sort(), "ROTO: rareza_jauria trae más que cifras").toEqual(["clave", "de", "tienen"]);
    }
  });
});

test.describe("Liga de clubes y Liga de grupos", () => {
  test("parámetros raros no rompen la Liga ni la mezclan", async () => {
    const v = visitante();
    for (const [mes, tipo] of [["", "club"], ["2026-13", null], ["'; drop table clubes; --", "grupo"], ["2026-12", "x".repeat(5000)]] as const) {
      const r = await v.rpc("liga_clubes", { p_mes: mes, p_tipo: tipo });
      expect(r.error, `liga_clubes(${String(mes).slice(0, 20)}, ${String(tipo).slice(0, 10)}) da error: ${r.error?.message}`).toBeNull();
    }
    for (const tipo of ["club", "grupo"]) {
      const r = await v.rpc("liga_clubes", { p_mes: null, p_tipo: tipo });
      const otros = ((r.data ?? []) as { tipo: string }[]).filter((f) => f.tipo !== tipo);
      expect(otros.length, `ROTO: la Liga de ${tipo} trae otros tipos`).toBe(0);
    }
  });

  test("ni la presidenta ni quien lo lleva se meten en la Liga cambiando su divisor", async () => {
    // El reparto mínimo (10 en un club, 5 en un grupo) depende del tipo; el tipo lo cambia quien administra, a la vista.
    const r = await (await como("presidencia")).from("clubes").update({ en_liga: true, limite_imagenes: 9999 }).eq("id", CLUB).select("id");
    aguanta("presidenta se cuela con un campo que no es suyo", r, { bloqueado: true });
    const g = await (await como("miembroGrupo")).from("clubes").update({ en_liga: true }).eq("id", GRUPO).select("id");
    aguanta("un miembro mete a su grupo en la Liga", g, { bloqueado: true });
  });
});
