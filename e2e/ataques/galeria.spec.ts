import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Noche del 23/12/2026, zona nueva: la galería de fotos de una salida. Las suben quienes fueron (o quien organiza), en
// las dos semanas siguientes; las ve la gente del club y las borra su autor o quien organiza.

const P = PERSONAS;
const ruta = (club: string, usuario: string) => `${club}/g.${usuario}.${randomUUID()}.webp`;
/** Apunta la imagen como subida (lo que hace el servidor tras mandarla al almacén). */
const subida = (r: string, usuario: string) => sql(`insert into public.imagenes (ruta, creada_por) values ('${r}', '${usuario}');`);

test.describe("la galería de una salida", () => {
  let salida = "";
  let fotoSocia = "";
  test.beforeAll(() => {
    salida = salidaPasada(CLUB, P.jefeRuta.id, [P.socio.id, P.socia.id]);
    const r = ruta(CLUB, P.socia.id);
    subida(r, P.socia.id);
    fotoSocia = sql(`begin; set local session_replication_role = replica;
      insert into public.salida_fotos (club_id, salida_id, autor_id, ruta) values ('${CLUB}', '${salida}', '${P.socia.id}', '${r}') returning id; commit;`)[0] ?? "";
  });
  test.afterAll(() => {
    borrarSalida(salida);
    sql(`delete from public.imagenes where ruta like '%/g.${P.socio.id}.%' or ruta like '%/g.${P.socia.id}.%' or ruta like '%/g.${P.miembroGrupo.id}.%' or ruta like '%/g.${P.aspirante.id}.%';`);
  });

  test("solo suben fotos quienes fueron, con una foto suya y de este club", async () => {
    // La aspirante no fue a la salida (ni organiza salidas).
    const rAsp = ruta(CLUB, P.aspirante.id);
    subida(rAsp, P.aspirante.id);
    aguanta("la aspirante, que no fue, sube una foto",
      await (await como("aspirante")).from("salida_fotos").insert({ salida_id: salida, ruta: rAsp }).select("id"), { bloqueado: true });
    const socio = await como("socio");
    aguanta("el socio sube como suya una foto de la socia",
      await socio.from("salida_fotos").insert({ salida_id: salida, ruta: ruta(CLUB, P.socia.id) }).select("id"), { bloqueado: true });
    aguanta("el socio sube una foto guardada en el grupo",
      await socio.from("salida_fotos").insert({ salida_id: salida, ruta: ruta(GRUPO, P.socio.id) }).select("id"), { rechazo: true });
    aguanta("el socio sube una foto que no ha subido de verdad",
      await socio.from("salida_fotos").insert({ salida_id: salida, ruta: ruta(CLUB, P.socio.id) }).select("id"), { rechazo: true });
    aguanta("el socio sube una foto en nombre de la socia",
      await socio.from("salida_fotos").insert({ salida_id: salida, ruta: ruta(CLUB, P.socia.id), autor_id: P.socia.id }).select("id"), { bloqueado: true });
    const rGrupo = ruta(CLUB, P.miembroGrupo.id);
    subida(rGrupo, P.miembroGrupo.id);
    aguanta("alguien del grupo sube una foto a la salida del club",
      await (await como("miembroGrupo")).from("salida_fotos").insert({ salida_id: salida, ruta: rGrupo }).select("id"), { bloqueado: true });
  });

  test("la gente de fuera no ve la galería, y nadie cambia ni borra la foto de otro", async () => {
    aguanta("visitante ve las fotos de la salida", await visitante().from("salida_fotos").select("id, ruta").eq("salida_id", salida), { bloqueado: true });
    aguanta("alguien del grupo ve las fotos de la salida del club", await (await como("miembroGrupo")).from("salida_fotos").select("id").eq("salida_id", salida), { nada: true });
    const socio = await como("socio");
    aguanta("el socio cambia la foto de la socia por otra", await socio.from("salida_fotos").update({ ruta: ruta(CLUB, P.socio.id) }).eq("id", fotoSocia).select("id"), { bloqueado: true });
    aguanta("el socio borra la foto de la socia", await socio.from("salida_fotos").delete().eq("id", fotoSocia).select("id"), { nada: true });
    aguanta("alguien del grupo borra la foto de la socia", await (await como("miembroGrupo")).from("salida_fotos").delete().eq("id", fotoSocia).select("id"), { nada: true });
    expect(sql(`select count(*) from public.salida_fotos where id = '${fotoSocia}';`)[0], "ROTO: alguien ha borrado la foto de otra").toBe("1");
  });

  test("una salida de hace un mes ya no admite fotos", async () => {
    const vieja = salidaPasada(CLUB, P.jefeRuta.id, [P.socio.id], 24 * 30);
    try {
      const r = ruta(CLUB, P.socio.id);
      subida(r, P.socio.id);
      aguanta("el socio sube fotos de una salida de hace un mes",
        await (await como("socio")).from("salida_fotos").insert({ salida_id: vieja, ruta: r }).select("id"), { rechazo: true, hint: "JAU078" });
    } finally {
      borrarSalida(vieja);
    }
  });
});
