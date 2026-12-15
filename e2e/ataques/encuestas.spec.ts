import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 15/12/2026. Zona nueva: las encuestas. Votar en una cerrada, con opciones que no existen, varias en una de
// una sola, ver lo que votó otro, y cambiarle las opciones a una encuesta ya votada.

const P = PERSONAS;
let una = "";
let cerrada = "";

test.beforeAll(() => {
  una = sql(`insert into public.encuestas (club_id, pregunta, opciones, varias, creada_por)
             values ('${CLUB}', 'Ataque: ¿a dónde vamos?', array['Sierra','Costa','Pueblo','Embalse'], false, '${P.junta.id}') returning id;`)[0] ?? "";
  cerrada = sql(`begin; set local session_replication_role = replica;
             insert into public.encuestas (club_id, pregunta, opciones, varias, creada_por, cierra_en)
             values ('${CLUB}', 'Ataque: cerrada', array['Sí','No'], false, '${P.junta.id}', now() - interval '1 hour') returning id;
             commit;`)[0] ?? "";
});
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica; delete from public.encuestas where club_id = '${CLUB}' and pregunta like 'Ataque%'; commit;`);
});

test.describe("encuestas", () => {
  test("votos que no valen", async () => {
    const socio = await como("socio");
    aguanta("votar en una encuesta cerrada", await socio.rpc("votar_encuesta", { p_encuesta: cerrada, p_opciones: [1] }), { rechazo: true, hint: "JAU100" });
    for (const opciones of [[0], [5], [-1], [99999]]) {
      aguanta(`votar la opción ${opciones}`, await socio.rpc("votar_encuesta", { p_encuesta: una, p_opciones: opciones }), { rechazo: true, hint: "JAU101" });
    }
    aguanta("votar dos opciones en una de una sola", await socio.rpc("votar_encuesta", { p_encuesta: una, p_opciones: [1, 2] }), { rechazo: true, hint: "JAU102" });
    aguanta("alguien de otro grupo vota", await (await como("miembroGrupo")).rpc("votar_encuesta", { p_encuesta: una, p_opciones: [1] }), { rechazo: true, hint: "JAU103" });
    aguanta("visitante vota", await visitante().rpc("votar_encuesta", { p_encuesta: una, p_opciones: [1] }), { rechazo: true });
    aguanta("el socio mete votos a mano", await socio.from("encuesta_votos").insert({ encuesta_id: una, usuario_id: P.socio.id, opcion: 1 }).select("opcion"), { rechazo: true });
    aguanta("alguien de otro grupo ve los resultados", await (await como("miembroGrupo")).rpc("resultados_encuesta", { p_encuesta: una }), { nada: true });
  });

  test("lo que vota cada uno no lo ve nadie más", async () => {
    await (await como("socia")).rpc("votar_encuesta", { p_encuesta: una, p_opciones: [3] });
    for (const papel of ["socio", "junta", "presidencia"] as const) {
      aguanta(`${papel} ve qué votó la socia`,
        await (await como(papel)).from("encuesta_votos").select("opcion").eq("encuesta_id", una).eq("usuario_id", P.socia.id), { nada: true });
    }
  });

  test("a una encuesta votada no se le cambian ni quitan opciones", async () => {
    const junta = await como("junta");
    aguanta("la junta cambia el orden de las opciones",
      await junta.from("encuestas").update({ opciones: ["Costa", "Sierra", "Pueblo", "Embalse"] }).eq("id", una).select("id"), { rechazo: true, hint: "JAU105" });
    aguanta("la junta quita una opción",
      await junta.from("encuestas").update({ opciones: ["Sierra", "Costa", "Pueblo"] }).eq("id", una).select("id"), { rechazo: true, hint: "JAU105" });
    aguanta("el socio cierra la encuesta de la junta",
      await (await como("socio")).from("encuestas").update({ cierra_en: new Date().toISOString() }).eq("id", una).select("id"), { nada: true });
    aguanta("el socio reabre una cerrada para votar",
      await (await como("socio")).from("encuestas").update({ cierra_en: null }).eq("id", cerrada).select("id"), { nada: true });
  });
});
