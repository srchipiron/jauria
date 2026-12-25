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

  // Encontrado el 23/12/2026 y arreglado en la migración 176: veinte subidas a la vez dejaban 18.
  test("veinte fotos a la vez no pasan de las 12 por persona y salida", async () => {
    const socio = await como("socio");
    const rutas = Array.from({ length: 20 }, () => ruta(CLUB, P.socio.id));
    for (const r of rutas) subida(r, P.socio.id);
    await Promise.all(rutas.map((r) => socio.from("salida_fotos").insert({ salida_id: salida, ruta: r })));
    const n = Number(sql(`select count(*) from public.salida_fotos where salida_id = '${salida}' and autor_id = '${P.socio.id}';`)[0]);
    sql(`delete from public.salida_fotos where salida_id = '${salida}' and autor_id = '${P.socio.id}';`);
    expect(n, `ROTO: el socio tiene ${n} fotos en la salida (el tope es 12)`).toBe(12);
  });

  test("sesenta fotos guardadas a la vez no pasan de las 40 por persona, ni veinticinco de perfil de las 14", async () => {
    const socio = await como("socio");
    const cuantas = (como_es: string) => Number(sql(`select count(*) from public.imagenes where ruta like '${como_es}';`)[0]);
    const galeria = `${CLUB}/g.${P.socio.id}.%`;
    const perfil = `u/${P.socio.id}/ataque-%`;
    sql(`delete from public.imagenes where ruta like '${galeria}' or ruta like '${perfil}';`);
    const antes = cuantas(`u/${P.socio.id}/%`);
    await Promise.all(Array.from({ length: 60 }, () => socio.from("imagenes").insert({ ruta: ruta(CLUB, P.socio.id) })));
    await Promise.all(Array.from({ length: 25 }, () => socio.from("imagenes").insert({ ruta: `u/${P.socio.id}/ataque-${randomUUID()}.webp` })));
    const [g, p] = [cuantas(galeria), cuantas(perfil)];
    sql(`delete from public.imagenes where ruta like '${galeria}' or ruta like '${perfil}';`);
    expect(g, `ROTO: el socio tiene ${g} fotos de galería guardadas (el tope es 40)`).toBe(40);
    expect(p + antes, `ROTO: el socio tiene ${p + antes} fotos de perfil guardadas (el tope es 14)`).toBe(14);
  });

  test("el tope de imágenes del club aguanta con dos personas subiendo a la vez", async () => {
    const limite = Number(sql(`select limite_imagenes from public.clubes where id = '${CLUB}';`)[0]);
    const usadas = () => Number(sql(`select private.imagenes_de_club('${CLUB}');`)[0]);
    const quedan = 5;
    sql(`update public.clubes set limite_imagenes = ${usadas() + quedan} where id = '${CLUB}';`);
    const antes = usadas();
    try {
      const [uno, otra] = [await como("junta"), await como("presidencia")];
      await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? uno : otra).from("imagenes").insert({ ruta: `${CLUB}/ataque-${randomUUID()}.webp` })));
      const entraron = usadas() - antes;
      expect(entraron, `ROTO: entraron ${entraron} imágenes y solo quedaba sitio para ${quedan}`).toBe(quedan);
    } finally {
      sql(`delete from public.imagenes where ruta like '${CLUB}/ataque-%'; update public.clubes set limite_imagenes = ${limite} where id = '${CLUB}';`);
    }
  });
});
