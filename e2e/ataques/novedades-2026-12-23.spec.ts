import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 24/12/2026: lo cambiado el 22 y 23/12. «Qué te espera» al abrir un enlace (migración 172), cuántas veces se
// ha abierto el enlace, los clubes sin nadie al mando y las altas repetidas (170, solo administración), y «Llévate tus
// datos» completo (171).

const P = PERSONAS;

test.describe("qué te espera al abrir un enlace", () => {
  let token = "";
  test.beforeAll(async () => {
    const { data, error } = await (await como("loLleva")).rpc("enlace_entrada_abrir", { p_club: GRUPO, p_nuevo: true });
    expect(error, error?.message).toBeNull();
    token = data as string;
  });
  test.afterAll(() => {
    sql(`update public.enlaces_entrada set activo = false, cambiado_en = now() where club_id = '${GRUPO}'`);
  });

  test("solo con un enlace que vale, y sin nombres de nadie", async () => {
    const { data } = await visitante().rpc("que_te_espera", { p_token: token });
    const fila = ((data ?? []) as Record<string, unknown>[])[0];
    expect(fila, "con el enlace bueno debería contar qué hay dentro").toBeTruthy();
    expect(Object.keys(fila ?? {}).sort(), "ROTO: «qué te espera» enseña más de lo que debe").toEqual(["gente", "logo_ruta", "salida", "salida_fecha"]);
    for (const otro of [token.toUpperCase() === token ? "f".repeat(64) : token.toUpperCase(), token.slice(0, 63), "%".repeat(64), "0".repeat(64)]) {
      aguanta(`visitante pregunta qué hay dentro con «${otro.slice(0, 12)}…»`, await visitante().rpc("que_te_espera", { p_token: otro }), { nada: true });
    }
    sql(`update public.enlaces_entrada set activo = false where club_id = '${GRUPO}'`);
    aguanta("visitante pregunta qué hay dentro con un enlace cerrado", await visitante().rpc("que_te_espera", { p_token: token }), { nada: true });
    sql(`update public.enlaces_entrada set activo = true, cambiado_en = now() - interval '91 days' where club_id = '${GRUPO}'`);
    aguanta("visitante pregunta qué hay dentro con un enlace caducado", await visitante().rpc("que_te_espera", { p_token: token }), { nada: true });
  });

  test("cuántas veces se ha abierto el enlace solo lo ve quien lleva a la gente", async () => {
    aguanta("un miembro del grupo mira cuántas veces se abrió", await (await como("miembroGrupo")).rpc("enlace_entrada_aperturas", { p_club: GRUPO }), { rechazo: true, hint: "JAU049" });
    aguanta("el socio del club mira las del grupo", await (await como("socio")).rpc("enlace_entrada_aperturas", { p_club: GRUPO }), { rechazo: true, hint: "JAU049" });
    aguanta("visitante mira cuántas veces se abrió", await visitante().rpc("enlace_entrada_aperturas", { p_club: GRUPO }), { rechazo: true });
  });
});

test.describe("lo de la administración, solo para la administración", () => {
  for (const papel of ["presidencia", "loLleva", "socio", "adminSinCodigo"] as const) {
    test(`${papel} no ve los clubes sin nadie ni cierra altas repetidas`, async () => {
      const yo = await como(papel);
      aguanta(`${papel} lee admin_clubes_sin_nadie`, await yo.rpc("admin_clubes_sin_nadie"), { bloqueado: true });
      aguanta(`${papel} cierra altas repetidas`, await yo.rpc("admin_cerrar_repetidas", { p_peticion: CLUB, p_club: CLUB }), { bloqueado: true });
    });
  }
  test("sin sesión tampoco", async () => {
    aguanta("visitante lee admin_clubes_sin_nadie", await visitante().rpc("admin_clubes_sin_nadie"), { bloqueado: true });
  });
});

test("«Llévate tus datos» solo lleva lo tuyo", async () => {
  sql(`begin; set local session_replication_role = replica;
    insert into public.solicitudes (club_id, nombre, email, mensaje, usuario_id) values ('${CLUB}', 'Ataque datos', 'ataque.datos.socia@aud.test', 'de la socia', '${P.socia.id}');
    commit;`);
  try {
    const { data, error } = await (await como("socio")).rpc("mis_datos");
    expect(error, error?.message).toBeNull();
    const todo = JSON.stringify(data);
    expect(todo, "ROTO: los datos del socio llevan la solicitud de la socia").not.toContain("ataque.datos.socia@aud.test");
    expect(todo, "ROTO: los datos del socio llevan el email de la socia").not.toContain(P.socia.email);
    aguanta("visitante se lleva datos", await visitante().rpc("mis_datos"), { bloqueado: true });
  } finally {
    sql(`delete from public.solicitudes where email = 'ataque.datos.socia@aud.test';`);
  }
});
