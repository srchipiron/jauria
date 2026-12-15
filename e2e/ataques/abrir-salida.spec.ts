import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 15/12/2026: «Abrir una salida de un toque» (0.89.9). La acción manda `abierta: true` y deja que la base de
// datos decida. Que solo abra quien lleva la salida, que una ruta libre de un club no se abra nunca y que abrirla no
// la saque de un club privado.

const P = PERSONAS;
let oficial = "";
let libre = "";

test.beforeAll(() => {
  const nueva = (titulo: string, oficialSi: boolean, creador: string) =>
    sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta)
      values ('${CLUB}', '${titulo}', now() + interval '6 days', 'Plaza', ${oficialSi}, true, now(), false, '${creador}', false) returning id;
      commit;`)[0] ?? "";
  oficial = nueva("Ataque: oficial cerrada", true, P.jefeRuta.id);
  libre = nueva("Ataque: ruta libre del socio", false, P.socio.id);
});
test.afterAll(() => {
  sql(`update public.clubes set privado = false where id = '${CLUB}';`);
  for (const s of [oficial, libre]) if (s) borrarSalida(s);
});

test.describe("abrir una salida de un toque", () => {
  test("solo la abre quien la lleva", async () => {
    for (const papel of ["socio", "aspirante", "simpatizante", "miembroGrupo"] as const) {
      aguanta(`${papel} abre una salida oficial que no lleva`,
        await (await como(papel)).from("salidas").update({ abierta: true }).eq("id", oficial).select("id"), { nada: true });
    }
    aguanta("visitante abre una salida", await visitante().from("salidas").update({ abierta: true }).eq("id", oficial).select("id"), { bloqueado: true });
    expect(sql(`select abierta from public.salidas where id = '${oficial}';`)[0], "ROTO: alguien que no la lleva ha abierto la salida").toBe("f");
  });

  test("una ruta libre de un club no se abre, ni la abre su creador", async () => {
    await (await como("socio")).from("salidas").update({ abierta: true }).eq("id", libre);
    expect(sql(`select abierta from public.salidas where id = '${libre}';`)[0], "ROTO: una ruta libre del club se ha abierto").toBe("f");
  });

  test("abrirla no la saca de un club privado", async () => {
    const { error } = await (await como("jefeRuta")).from("salidas").update({ abierta: true }).eq("id", oficial).select("id");
    expect(error, error?.message).toBeNull();
    sql(`update public.clubes set privado = true where id = '${CLUB}';`);
    aguanta("visitante ve una salida abierta de un club privado", await visitante().from("salidas").select("id").eq("id", oficial), { nada: true });
    aguanta("alguien de otro grupo ve una salida abierta de un club privado",
      await (await como("miembroGrupo")).from("salidas").select("id").eq("id", oficial), { nada: true });
  });
});
