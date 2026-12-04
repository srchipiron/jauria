import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// Noche del 4/12/2026: privacidad entre clubes, con lo nuevo del 3/12 (migración 102): el club privado. Se pone el
// club de la auditoría en privado con una noticia pública, una salida abierta y un comercio público, y se intenta
// verlos desde fuera (sin sesión y desde el grupo), por la API y por la pantalla.

const P = PERSONAS;
const MARCA = "ZQX-secreto-del-club-privado"; // aparece en todo lo que no debería verse desde fuera
const SLUG = "auditoria-club";
let noticia = "";
let salida = "";
let comercio = "";
let pasada = "";

test.beforeAll(async () => {
  noticia = sql(`insert into public.noticias (club_id, titulo, cuerpo, visibilidad)
    values ('${CLUB}', '${MARCA} noticia', 'Texto ${MARCA}', 'publica') returning id;`)[0] ?? "";
  salida = sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, abierta, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
    values ('${CLUB}', '${MARCA} salida', now() + interval '5 days', 'Plaza ${MARCA}', true, true, true, now(), false, '${P.jefeRuta.id}')
    returning id; commit;`)[0] ?? "";
  comercio = sql(`insert into public.comercios (club_id, nombre, publico) values ('${CLUB}', 'Taller ${MARCA}', true) returning id;`)[0] ?? "";
  // Laura quiere salir en la clasificación de toda Jauría y tiene una salida que cuenta (4 «Estoy aquí»).
  const fueron = [P.jefeRuta.id, P.presidencia.id, P.socio.id, P.socia.id];
  pasada = salidaPasada(CLUB, P.jefeRuta.id, fueron, 30, fueron, 80);
  sql(`update public.perfiles set en_jauria = true where id = '${P.socia.id}';
       update public.clubes set en_liga = true where id = '${CLUB}';
       update public.clubes set privado = true where id = '${CLUB}';`);
});
test.afterAll(() => {
  sql(`update public.clubes set privado = false where id = '${CLUB}';
       update public.perfiles set en_jauria = false where id = '${P.socia.id}';
       delete from public.noticias where id = '${noticia}';
       delete from public.comercios where id = '${comercio}';`);
  if (salida) borrarSalida(salida);
  if (pasada) borrarSalida(pasada);
});

test.describe("club privado por la API", () => {
  for (const quien of ["visitante", "miembroGrupo"] as const) {
    test(`${quien}: no ve el club ni nada suyo`, async () => {
      const c = quien === "visitante" ? visitante() : await como(quien);
      aguanta(`${quien} lee la fila del club privado`, await c.from("clubes").select("id").eq("id", CLUB), { nada: true });
      aguanta(`${quien} lee la noticia pública del club privado`, await c.from("noticias").select("id").eq("id", noticia), { bloqueado: true });
      aguanta(`${quien} lee la salida abierta del club privado`, await c.from("salidas").select("id").eq("id", salida), { bloqueado: true });
      aguanta(`${quien} lee el comercio público del club privado`, await c.from("comercios").select("id").eq("id", comercio), { bloqueado: true });
      const cuando = await c.rpc("cuando_salimos", { p_slug: SLUG });
      aguanta(`${quien} pide «Cuándo salimos» del club privado`, cuando, { bloqueado: true });
      const liga = await c.rpc("liga_clubes", { p_mes: null, p_tipo: null });
      const enLiga = ((liga.data ?? []) as { slug: string }[]).some((f) => f.slug === SLUG);
      expect(enLiga, `ROTO: ${quien} ve el club privado en la Liga`).toBe(false);
    });
  }

  test("sus miembros sí lo siguen viendo", async () => {
    const r = await (await como("socio")).from("clubes").select("id").eq("id", CLUB);
    expect(r.data?.length, "Miguel ya no ve su propio club privado").toBe(1);
  });

  test("la presidenta no lo mete en la Liga siendo privado", async () => {
    await (await como("presidencia")).from("clubes").update({ en_liga: true }).eq("id", CLUB);
    const [en] = sql(`select en_liga from public.clubes where id = '${CLUB}'`);
    expect(en, "ROTO: un club privado queda en la Liga pública").toBe("f");
  });

  test("lo que entra sin cuenta (solicitud, inscripción) no vale en un club privado", () => {
    // Así lo guarda el servidor (con la clave de servicio): aquí, como sistema, para que salten los disparadores.
    expect(() => sql(`insert into public.solicitudes (club_id, nombre, email) values ('${CLUB}', 'Colado', 'colado@ejemplo.test');`),
      "ROTO: una solicitud sin cuenta entra en un club privado").toThrow();
  });

  test("la clasificación de toda Jauría no destapa el club privado", async () => {
    const r = await (await como("miembroGrupo")).rpc("clasificacion_jauria", { p_anio: null });
    expect(r.error, r.error?.message).toBeNull();
    const filas = (r.data ?? []) as { club_slug: string; club: string; nombre: string }[];
    const fuga = filas.filter((f) => f.club_slug === SLUG);
    expect(fuga.map((f) => `${f.nombre} (${f.club})`), "ROTO: desde otro club se ve quién es del club privado y su nombre").toEqual([]);
  });
});

test.describe("club privado por la pantalla", () => {
  const rutas = [`/c/${SLUG}`, `/c/${SLUG}/salida/SALIDA`, `/c/${SLUG}/noticias/NOTICIA`, `/c/${SLUG}/comercios`, "/rutas", "/clubes", `/c/${SLUG}/rango/3`];
  for (const ruta of rutas) {
    test(`visitante en ${ruta.replace(/SALIDA|NOTICIA/, ":id")} no ve nada del club`, async ({ page }) => {
      const r = await page.goto(ruta.replace("SALIDA", salida).replace("NOTICIA", noticia));
      expect(r?.status() ?? 0, `${ruta} da un error de servidor`).toBeLessThan(500);
      expect(await page.content(), `ROTO: ${ruta} enseña cosas del club privado`).not.toContain(MARCA);
    });
  }

  test("la vista previa de la salida (Facebook, WhatsApp) no dice nada", async ({ request }) => {
    const r = await request.get(`/c/${SLUG}/salida/${salida}/opengraph-image`);
    const cuerpo = (await r.body()).toString("latin1");
    expect(cuerpo, "ROTO: la vista previa lleva el título de la salida del club privado").not.toContain(MARCA);
  });
});
