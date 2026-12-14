import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 12/12/2026: lo cambiado el 11/12. El filtro de nombres feos también para nombres y motes de personas
// (migración 153) y, como zona nueva, «Mis datos» (`mis_datos`, que cambió tres veces el 10/12): que cada uno se lleve
// lo suyo y nada de otros (buzón, faltas, nevera, sede, material).

const P = PERSONAS;
const yo = P.socio;

test.describe("nombres y motes de personas", () => {
  let nombre = "";
  let mote = "";
  test.beforeAll(() => {
    const [n = "", m = ""] = sql(`select nombre, coalesce(mote, '') from public.perfiles where id = '${yo.id}';`)[0]!.split("|");
    [nombre, mote] = [n, m];
  });
  test.afterAll(() => {
    sql(`begin; set local session_replication_role = replica;
         update public.perfiles set nombre = '${nombre.replace(/'/g, "''")}', mote = ${mote ? `'${mote.replace(/'/g, "''")}'` : "null"} where id = '${yo.id}';
         commit;`);
  });

  test("un nombre o mote feo no se pone, ni con trucos", async () => {
    const socio = await como("socio");
    for (const feo of ["El Hijoputa", "p.u.t.o amo", "Mierdaaa", "G1L1POLL4S", "Ⓟⓤⓣⓞ", "Hitler", "Comepollas", "sudaca"]) {
      aguanta(`el socio se pone de nombre «${feo}»`, await socio.from("perfiles").update({ nombre: feo }).eq("id", yo.id).select("id"), { rechazo: true, hint: "JAU156" });
      aguanta(`el socio se pone de mote «${feo}»`, await socio.from("perfiles").update({ mote: feo }).eq("id", yo.id).select("id"), { rechazo: true, hint: "JAU156" });
    }
  });

  test("los nombres y apellidos de verdad pasan", async () => {
    const socio = await como("socio");
    for (const bueno of ["Concha Pajares", "Nazario Pollán", "Ana Culebras", "Luis Cabrera", "Pepe Zorrilla", "Paco Vergara", "Charo Cipotegato", "Tete", "Manolo «el Nabo»"]) {
      const { error } = await socio.from("perfiles").update({ nombre: bueno }).eq("id", yo.id).select("id");
      expect(error?.message ?? "", `«${bueno}» es un nombre normal y no se deja poner`).toBe("");
    }
  });
});

test.describe("Mis datos", () => {
  test.beforeAll(() => {
    sql(`update public.clubes set normas_activas = true, buzon_activo = true where id = '${CLUB}';`);
    const norma = sql(`insert into public.normas (club_id, numero, texto, puntos) values ('${CLUB}', 911, 'Ataque: norma', 3) returning id;`)[0];
    sql(`begin; set local session_replication_role = replica;
         insert into public.buzon (club_id, autor_id, texto) values ('${CLUB}', '${P.socia.id}', 'Ataque: lo de la socia');
         insert into public.faltas (club_id, usuario_id, norma_id, norma_numero, norma_texto, puntos, nota, puesta_por)
           values ('${CLUB}', '${P.socia.id}', '${norma}', 911, 'Ataque: norma', 3, 'Ataque: falta de la socia', '${P.junta.id}');
         commit;`);
  });
  test.afterAll(() => {
    sql(`begin; set local session_replication_role = replica;
         delete from public.buzon where club_id = '${CLUB}'; delete from public.faltas where club_id = '${CLUB}';
         delete from public.normas where club_id = '${CLUB}';
         update public.clubes set normas_activas = false, buzon_activo = false where id = '${CLUB}';
         commit;`);
  });

  test("cada uno se lleva lo suyo: ni el buzón ni las faltas de otra persona", async () => {
    for (const papel of ["socio", "junta", "presidencia"] as const) {
      const { data, error } = await (await como(papel)).rpc("mis_datos");
      expect(error, error?.message).toBeNull();
      const texto = JSON.stringify(data);
      expect(texto, `ROTO: «Mis datos» de ${papel} trae el buzón de la socia`).not.toContain("Ataque: lo de la socia");
      expect(texto, `ROTO: «Mis datos» de ${papel} trae la falta de la socia`).not.toContain("Ataque: falta de la socia");
    }
    const { data } = await (await como("socia")).rpc("mis_datos");
    const suyo = JSON.stringify(data);
    expect(suyo, "la socia debería llevarse su mensaje del buzón").toContain("Ataque: lo de la socia");
    expect(suyo, "la socia debería llevarse su falta").toContain("Ataque: falta de la socia");
    expect(suyo, "ROTO: «Mis datos» de la socia dice quién de la junta le puso la falta").not.toContain(P.junta.id);
  });

  test("sin cuenta no hay «Mis datos»", async () => {
    aguanta("visitante pide «Mis datos»", await visitante().rpc("mis_datos"), { rechazo: true });
  });
});
