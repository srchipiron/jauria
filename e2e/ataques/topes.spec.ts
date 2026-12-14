import { expect, test } from "@playwright/test";
import { CLUB, como, GRUPO, PERSONAS } from "./personas";
import { sql } from "./sql";

// Noche del 5/12/2026: topes y frenos, a lo bruto y a la vez (como un doble clic o un guion que dispara muchas
// peticiones juntas). Cada tope se pide con muchas más peticiones de las que admite, todas a la vez, y se cuenta en la
// base cuántas entraron. Todo lo que se crea se borra al final.

const P = PERSONAS;
const aLaVez = <T>(n: number, f: (i: number) => PromiseLike<T>) => Promise.all(Array.from({ length: n }, (_, i) => f(i)));
const cuantos = (consulta: string) => Number(sql(consulta)[0] ?? "0");

test.describe("topes con muchas peticiones a la vez", () => {
  test("chat: 30 mensajes de golpe no pasan del freno de 10", async () => {
    const yo = await como("socia");
    const antes = new Date().toISOString();
    await aLaVez(30, (i) => yo.from("chat_mensajes").insert({ club_id: CLUB, canal: "general", texto: `Ataque ${i}` }));
    const n = cuantos(`select count(*) from public.chat_mensajes where autor_id = '${P.socia.id}' and creado_en >= '${antes}'`);
    sql(`delete from public.chat_mensajes where autor_id = '${P.socia.id}' and creado_en >= '${antes}'`);
    expect(n, `ROTO: entraron ${n} mensajes a la vez (el freno es de 10 cada 30 s)`).toBeLessThanOrEqual(10);
  });

  test("el simpatizante no llena la bandeja de la junta: diez a la vez dejan una", async () => {
    const yo = await como("simpatizante");
    const limpiar = () => sql(`begin; set local session_replication_role = replica;
      delete from public.solicitudes where club_id = '${CLUB}' and usuario_id = '${P.simpatizante.id}'; commit;`);
    limpiar();
    await aLaVez(10, () => yo.from("solicitudes").insert({ club_id: CLUB, usuario_id: P.simpatizante.id, nombre: "Ataque: quiero ser socio", email: "simpatizante.club@aud.test" }));
    const n = cuantos(`select count(*) from public.solicitudes where club_id = '${CLUB}' and usuario_id = '${P.simpatizante.id}' and estado = 'pendiente'`);
    limpiar();
    expect(n, `ROTO: hay ${n} solicitudes pendientes del mismo simpatizante`).toBeLessThanOrEqual(1);
  });

  test("motos: 15 de golpe no pasan de 6 por persona", async () => {
    const yo = await como("miembroGrupo");
    await aLaVez(15, (i) => yo.from("motos").insert({ usuario_id: P.miembroGrupo.id, nombre: `Ataque ${i}` }));
    const n = cuantos(`select count(*) from public.motos where usuario_id = '${P.miembroGrupo.id}'`);
    sql(`delete from public.motos where usuario_id = '${P.miembroGrupo.id}' and nombre like 'Ataque %'`);
    expect(n, `ROTO: Rafa tiene ${n} motos (el tope es 6)`).toBeLessThanOrEqual(6);
  });

  test("avisos a la administración: 15 de golpe no pasan de 10 abiertos", async () => {
    const yo = await como("aspirante");
    await aLaVez(15, (i) => yo.from("incidencias").insert({ club_id: CLUB, texto: `Ataque ${i}` }));
    const n = cuantos(`select count(*) from public.incidencias where texto like 'Ataque %' and club_id = '${CLUB}'`);
    sql(`delete from public.incidencias where texto like 'Ataque %' and club_id = '${CLUB}'`);
    expect(n, `ROTO: entraron ${n} avisos abiertos (el tope es 10)`).toBeLessThanOrEqual(10);
  });

  test("denuncias: 30 de golpe no pasan de 20 abiertas", async () => {
    const yo = await como("socio");
    await aLaVez(30, (i) =>
      yo.from("denuncias").insert({ club_id: CLUB, tipo: "perfil", ref: P.socia.id, denunciado: P.socia.id, motivo: `Ataque ${i}` }),
    );
    const n = cuantos(`select count(*) from public.denuncias where denunciante = '${P.socio.id}' and estado = 'abierta'`);
    sql(`delete from public.denuncias where denunciante = '${P.socio.id}' and motivo like 'Ataque %'`);
    expect(n, `ROTO: Miguel tiene ${n} denuncias abiertas (el tope es 20)`).toBeLessThanOrEqual(20);
  });

  test("encuestas: 15 opciones añadidas a la vez no pasan de 12 ni se repiten", async () => {
    const yo = await como("organizaGrupo");
    const nueva = await yo.from("encuestas").insert({ club_id: GRUPO, pregunta: "Ataque: ¿dónde paramos?", opciones: ["A", "B"] }).select("id").single();
    expect(nueva.error, nueva.error?.message).toBeNull();
    const id = nueva.data!.id as string;
    try {
      await aLaVez(15, (i) => yo.rpc("anadir_opcion_encuesta", { p_encuesta: id, p_texto: `Opción ${i % 12}` }));
      const opciones = sql(`select jsonb_array_length(to_jsonb(opciones)) from public.encuestas where id = '${id}'`)[0];
      const distintas = sql(`select count(distinct o) from public.encuestas e, unnest(e.opciones) o where e.id = '${id}'`)[0];
      expect(Number(opciones), `ROTO: la encuesta tiene ${opciones} opciones (el tope es 12)`).toBeLessThanOrEqual(12);
      expect(Number(distintas), "ROTO: hay opciones repetidas en la encuesta").toBe(Number(opciones));
    } finally {
      sql(`delete from public.encuestas where id = '${id}'`);
    }
  });
});
