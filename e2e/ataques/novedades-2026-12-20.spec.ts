import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 21/12/2026: lo cambiado el 20/12. La página pública de una salida dice para qué motos es (lee `tipos_moto`
// sin sesión). Se comprueba que eso no abre las salidas que no son abiertas.

const P = PERSONAS;

test.describe("para qué motos es, desde fuera", () => {
  let abierta = "";
  let cerrada = "";
  test.beforeAll(() => {
    const nueva = (titulo: string, siAbierta: boolean) => sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta, tipos_moto)
      values ('${CLUB}', '${titulo}', now() + interval '5 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', ${siAbierta}, '{trail}') returning id;
      commit;`)[0] ?? "";
    abierta = nueva("Ataque motos abierta", true);
    cerrada = nueva("Ataque motos de los nuestros", false);
  });
  test.afterAll(() => {
    for (const s of [abierta, cerrada]) if (s) borrarSalida(s);
  });

  test("sin sesión se ve para qué motos es una salida abierta, y nada de una que no lo es", async ({ request }) => {
    const { data, error } = await visitante().from("salidas").select("id, tipos_moto").eq("id", abierta);
    expect(error, `la página pública no podría leer los tipos de moto: ${error?.message}`).toBeNull();
    expect((data ?? []).length, "la salida abierta debería verse").toBe(1);
    aguanta("visitante lee los tipos de moto de una salida que no es abierta", await visitante().from("salidas").select("id, tipos_moto").eq("id", cerrada), { nada: true });
    const r = await request.get(`http://localhost:3002/c/auditoria-club/salida/${cerrada}`);
    expect(await r.text(), "ROTO: la página pública enseña una salida que no es abierta").not.toContain("Ataque motos de los nuestros");
  });
});
