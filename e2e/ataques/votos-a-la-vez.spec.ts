import { expect, test } from "@playwright/test";
import { CLUB, como, PERSONAS } from "./personas";
import { sql } from "./sql";

// Lo encontró Toni la noche del 15/12/2026; arreglado en la migración 157: varios votos mandados a la vez en una encuesta
// de una sola opción dejaban dos o tres votos de la misma persona. Falla solo a veces: se repite.

const P = PERSONAS;
let una = "";

test.beforeAll(() => {
  una = sql(`insert into public.encuestas (club_id, pregunta, opciones, varias, creada_por)
             values ('${CLUB}', 'Ataque: votos a la vez', array['Sierra','Costa','Pueblo','Embalse'], false, '${P.junta.id}') returning id;`)[0] ?? "";
});
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica; delete from public.encuestas where id = '${una}'; commit;`);
});

test("con muchos votos a la vez, una sola opción por persona", async () => {
  const socio = await como("socio");
  for (let vez = 1; vez <= 5; vez++) {
    sql(`delete from public.encuesta_votos where encuesta_id = '${una}';`);
    await Promise.all([1, 2, 3, 4, 1, 2, 3, 4].map((o) => socio.rpc("votar_encuesta", { p_encuesta: una, p_opciones: [o] })));
    const n = Number(sql(`select count(*) from public.encuesta_votos where encuesta_id = '${una}' and usuario_id = '${P.socio.id}';`)[0]);
    expect(n, `ROTO (vez ${vez}): el socio tiene ${n} votos en una encuesta de una sola opción`).toBe(1);
  }
});
