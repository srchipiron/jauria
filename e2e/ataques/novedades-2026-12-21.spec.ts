import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS } from "./personas";
import { sql } from "./sql";

// Noche del 22/12/2026: lo cambiado el 21/12. La revisión de seguridad (enlace de entrada que caduca, envíos desde
// otra web) ya trae sus pruebas en `seguridad-2026-12-21.spec.ts`; aquí, lo que se le busca por los lados. Y el tipo de
// moto que se dice desde la propia salida (#333).

const P = PERSONAS;
const APP = "http://localhost:3002";

test.describe("el enlace de entrada que caduca, por los lados", () => {
  let token = "";
  test.beforeAll(async () => {
    const { data, error } = await (await como("loLleva")).rpc("enlace_entrada_abrir", { p_club: GRUPO, p_nuevo: true });
    expect(error, error?.message).toBeNull();
    token = data as string;
  });
  test.afterAll(() => {
    sql(`update public.enlaces_entrada set activo = false, cambiado_en = now() where club_id = '${GRUPO}'`);
  });

  test("nadie se pone un enlace que no caduca nunca tocando la fecha a mano", async () => {
    for (const papel of ["loLleva", "miembroGrupo", "presidencia"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} pone la fecha del enlace en 2100`, await yo.from("enlaces_entrada").update({ cambiado_en: "2100-01-01" }).eq("club_id", GRUPO).select("club_id"), { bloqueado: true });
      aguanta(`${papel} mete un enlace propio`, await yo.from("enlaces_entrada").insert({ club_id: CLUB, token: "b".repeat(64), activo: true }).select("club_id"), { bloqueado: true });
    }
    const fecha = sql(`select extract(year from cambiado_en)::int from public.enlaces_entrada where club_id = '${GRUPO}';`)[0];
    expect(fecha, "ROTO: alguien ha cambiado a mano la fecha del enlace de entrada").not.toBe("2100");
  });

  test("solo quien lleva a la gente ve el enlace", async () => {
    aguanta("un miembro del grupo lee el enlace de entrada", await (await como("miembroGrupo")).from("enlaces_entrada").select("token").eq("club_id", GRUPO), { nada: true });
    aguanta("el socio del club lee el enlace del grupo", await (await como("socio")).from("enlaces_entrada").select("token").eq("club_id", GRUPO), { nada: true });
    expect(token.length).toBe(64);
  });
});

test.describe("envíos desde otra web, con direcciones disfrazadas", () => {
  for (const origen of ["http://localhost:3002@malo.example", "http://localhost", "http://localhost:3002.", "http://localhost:30020", "file://", "http://127.0.0.1:3002"]) {
    test(`Origin «${origen}» no pasa`, async ({ request }) => {
      const r = await request.post(`${APP}/api/metricas`, { headers: { Origin: origen }, data: [] });
      expect(r.status(), `ROTO: /api/metricas acepta un envío de ${origen}`).toBe(403);
    });
  }
});

test("el tipo de moto se dice solo de las motos propias", async () => {
  const motoSocia = sql(`insert into public.motos (usuario_id, nombre) values ('${P.socia.id}', 'Ataque: tipo de moto') returning id;`)[0] ?? "";
  try {
    aguanta("el socio cambia el tipo de la moto de la socia", await (await como("socio")).from("motos").update({ tipo: "scooter" }).eq("id", motoSocia).select("id"), { nada: true });
    expect(sql(`select coalesce(tipo::text, '') from public.motos where id = '${motoSocia}';`)[0], "ROTO: el socio ha cambiado la moto de otra").not.toBe("scooter");
  } finally {
    sql(`delete from public.motos where id = '${motoSocia}';`);
  }
});
