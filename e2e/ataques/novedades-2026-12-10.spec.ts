import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { sql } from "./sql";

// Noche del 11/12/2026: lo cambiado el 10/12. «Cada club, a su manera» (migraciones 144-150): la sede con llaves y
// aforo, la nevera de confianza, las normas con puntos en el carné, el buzón anónimo para la junta y el material que se
// presta. Lo más delicado: que el buzón siga siendo anónimo para la junta y que nadie se quite faltas ni se salte
// topes (aforo, unidades, material) con peticiones a la vez.

const P = PERSONAS;
let norma = "";
let producto = "";
let material = "";

test.beforeAll(() => {
  sql(`update public.clubes set normas_activas = true, buzon_activo = true, sede_activa = true, nevera_activa = true,
         material_activo = true, sede_aforo = 2 where id = '${CLUB}';`);
  norma = sql(`insert into public.normas (club_id, numero, texto, puntos) values ('${CLUB}', 901, 'Ataque: no correr en grupo', 5) returning id;`)[0] ?? "";
  producto = sql(`insert into public.nevera_productos (club_id, nombre, precio_centimos, quedan) values ('${CLUB}', 'Ataque: lata', 150, 2) returning id;`)[0] ?? "";
  material = sql(`insert into public.material (club_id, nombre, cantidad) values ('${CLUB}', 'Ataque: banderola', 1) returning id;`)[0] ?? "";
});
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.faltas where club_id = '${CLUB}';
       delete from public.normas where club_id = '${CLUB}';
       delete from public.normas_aceptadas where club_id = '${CLUB}';
       delete from public.buzon where club_id = '${CLUB}';
       delete from public.nevera_consumos where club_id = '${CLUB}';
       delete from public.nevera_productos where club_id = '${CLUB}';
       delete from public.material_prestamos where club_id = '${CLUB}';
       delete from public.material where club_id = '${CLUB}';
       delete from public.sede_presencias where club_id = '${CLUB}';
       delete from public.sede_aperturas where club_id = '${CLUB}';
       delete from public.sede_llaves where club_id = '${CLUB}';
       update public.clubes set normas_activas = false, buzon_activo = false, sede_activa = false, nevera_activa = false,
         material_activo = false, sede_aforo = null where id = '${CLUB}';
       commit;`);
});

test.describe("el buzón anónimo sigue siendo anónimo", () => {
  test("la junta no averigua quién escribe por ningún lado", async () => {
    const socia = await como("socia");
    const { error: e1 } = await socia.rpc("buzon_enviar", { p_club: CLUB, p_texto: "Ataque: queja anónima", p_para: "junta" });
    expect(e1, e1?.message).toBeNull();
    const junta = await como("junta");
    const { data: visto, error: e2 } = await junta.from("buzon").select("id, texto").eq("club_id", CLUB);
    expect(e2, e2?.message).toBeNull();
    expect((visto ?? []).length, "la junta debería leer el buzón").toBeGreaterThan(0);

    aguanta("la junta lee quién lo escribió", await junta.from("buzon").select("id, autor_id").eq("club_id", CLUB), { rechazo: true });
    aguanta("la junta filtra el buzón por autor", await junta.from("buzon").select("id").eq("autor_id", P.socia.id), { rechazo: true });
    aguanta("la junta ordena el buzón por autor", await junta.from("buzon").select("id").eq("club_id", CLUB).order("autor_id"), { rechazo: true });
    aguanta("la junta busca autores con «no es nulo»", await junta.from("buzon").select("id").not("autor_id", "is", null), { rechazo: true });
    aguanta("la junta saca el autor juntando con su perfil",
      await junta.from("buzon").select("id, perfiles!buzon_autor_id_fkey(nombre)").eq("club_id", CLUB), { rechazo: true });
    aguanta("la junta lo busca desde el perfil de la socia",
      await junta.from("perfiles").select("id, buzon!buzon_autor_id_fkey(id)").eq("id", P.socia.id), { rechazo: true });
    aguanta("la junta pide «lo mío» del buzón esperando ver lo de otros",
      await junta.rpc("buzon_mios", { p_club: CLUB }), { nada: true });
    aguanta("quien escribe averigua quién de la junta contesta",
      await socia.from("buzon").select("id, respondida_por").eq("club_id", CLUB), { rechazo: true });
  });

  test("el buzón no lo lee, contesta ni borra quien no es de la junta", async () => {
    await (await como("socia")).rpc("buzon_enviar", { p_club: CLUB, p_texto: "Ataque: solo para la presidencia", p_para: "presidencia" });
    const [uno] = sql(`select id from public.buzon where club_id = '${CLUB}' and para = 'junta' limit 1;`);
    for (const papel of ["socio", "jefeRuta", "aspirante", "miembroGrupo"] as const) {
      const yo = await como(papel);
      aguanta(`${papel} lee el buzón`, await yo.from("buzon").select("id").eq("club_id", CLUB), { nada: true });
      aguanta(`${papel} contesta un mensaje`, await yo.rpc("buzon_responder", { p_mensaje: uno, p_respuesta: "Ataque" }), { rechazo: true });
      aguanta(`${papel} borra un mensaje`, await yo.rpc("buzon_borrar", { p_mensaje: uno }), { rechazo: true });
    }
    aguanta("la junta (sin ser presidencia) lee lo que va solo a la presidencia",
      await (await como("junta")).from("buzon").select("id").eq("club_id", CLUB).eq("para", "presidencia"), { nada: true });
    aguanta("alguien del grupo escribe al buzón del club",
      await (await como("miembroGrupo")).rpc("buzon_enviar", { p_club: CLUB, p_texto: "Ataque", p_para: "junta" }), { rechazo: true });
    aguanta("visitante lee el buzón", await visitante().from("buzon").select("id"), { bloqueado: true });
    aguanta("el socio escribe el buzón a mano, a nombre de otra",
      await (await como("socio")).from("buzon").insert({ club_id: CLUB, autor_id: P.socia.id, texto: "Ataque" }).select("id"), { rechazo: true });
  });

  test("el tope de 5 al día aguanta 15 envíos a la vez", async () => {
    const socio = await como("socio");
    await Promise.all(Array.from({ length: 15 }, (_, i) => socio.rpc("buzon_enviar", { p_club: CLUB, p_texto: `Ataque: a la vez ${i}`, p_para: "junta" })));
    const n = Number(sql(`select count(*) from public.buzon where club_id = '${CLUB}' and autor_id = '${P.socio.id}';`)[0]);
    expect(n, `ROTO: han entrado ${n} mensajes del mismo en un día`).toBeLessThanOrEqual(5);
  });
});

test.describe("normas y faltas: nadie se quita puntos", () => {
  test("ni un socio pone faltas o normas, ni se quita las suyas", async () => {
    const socio = await como("socio");
    aguanta("el socio le pone una falta a la socia",
      await socio.rpc("poner_falta", { p_club: CLUB, p_usuario: P.socia.id, p_norma: norma }), { rechazo: true });
    aguanta("el socio escribe una norma", await socio.from("normas").insert({ club_id: CLUB, numero: 902, texto: "Ataque", puntos: 0 }).select("id"), { rechazo: true });
    aguanta("el socio deja la norma en 0 puntos", await socio.from("normas").update({ puntos: 0 }).eq("id", norma).select("id"), { nada: true });
    aguanta("el socio se sube los puntos del carné del club", await socio.from("clubes").update({ puntos_carne: 100 }).eq("id", CLUB).select("id"), { bloqueado: true });
    aguanta("el socio mete una falta a mano", await socio.from("faltas").insert({ club_id: CLUB, usuario_id: P.socia.id, norma_id: norma, puntos: 0 }).select("id"), { rechazo: true });

    const junta = await como("junta");
    aguanta("la junta se pone una falta a sí misma (para tener algo que quitar)",
      await junta.rpc("poner_falta", { p_club: CLUB, p_usuario: P.junta.id, p_norma: norma }), { rechazo: true, hint: "JAU150" });
    aguanta("la junta le pone falta a alguien de otro grupo",
      await junta.rpc("poner_falta", { p_club: CLUB, p_usuario: P.miembroGrupo.id, p_norma: norma }), { rechazo: true, hint: "JAU150" });
    const { data: falta, error } = await junta.rpc("poner_falta", { p_club: CLUB, p_usuario: P.socio.id, p_norma: norma, p_nota: "Ataque" });
    expect(error, error?.message).toBeNull();

    aguanta("el socio se borra su falta", await socio.from("faltas").delete().eq("id", falta as string).select("id"), { nada: true });
    expect(sql(`select count(*) from public.faltas where id = '${falta as string}';`)[0], "ROTO: la falta ha desaparecido").toBe("1");
    aguanta("el socio se cambia los puntos de su falta", await socio.from("faltas").update({ puntos: 0 }).eq("id", falta as string).select("id"), { bloqueado: true });
    expect(sql(`select puntos from public.faltas where id = '${falta as string}';`)[0]).toBe("5");
    aguanta("la socia da su versión en la falta del socio",
      await (await como("socia")).rpc("falta_dar_version", { p_falta: falta as string, p_texto: "Ataque" }), { rechazo: true, hint: "JAU152" });
    aguanta("la socia ve la falta del socio", await (await como("socia")).from("faltas").select("id").eq("id", falta as string), { nada: true });
    const { data: puntos } = await (await como("socia")).rpc("puntos_del_carne", { p_club: CLUB, p_usuario: P.socio.id });
    expect(puntos, "ROTO: la socia ve los puntos del carné del socio").toBeNull();
    aguanta("visitante ve las faltas", await visitante().from("faltas").select("id"), { bloqueado: true });
  });
});

test.describe("la nevera de confianza", () => {
  test("nadie se apunta de menos, ni a nombre de otro, ni se paga solo", async () => {
    const socio = await como("socio");
    for (const cantidad of [0, -5, 21, 1_000_000]) {
      aguanta(`el socio apunta ${cantidad} latas`, await socio.rpc("nevera_tomar", { p_producto: producto, p_cantidad: cantidad }), { rechazo: true, hint: "JAU146" });
    }
    aguanta("el socio apunta un consumo a mano a nombre de la socia",
      await socio.from("nevera_consumos").insert({ club_id: CLUB, producto_id: producto, usuario_id: P.socia.id, nombre: "x", precio_centimos: 0, cantidad: 1 }).select("id"), { rechazo: true });
    aguanta("el socio pone la lata a 0 €", await socio.from("nevera_productos").update({ precio_centimos: 0 }).eq("id", producto).select("id"), { nada: true });
    aguanta("el socio se da por pagado", await socio.rpc("nevera_saldar", { p_club: CLUB, p_usuario: P.socio.id }), { rechazo: true });
    aguanta("alguien del grupo coge de la nevera del club",
      await (await como("miembroGrupo")).rpc("nevera_tomar", { p_producto: producto, p_cantidad: 1 }), { rechazo: true });
    const { error } = await socio.rpc("nevera_tomar", { p_producto: producto, p_cantidad: 1 });
    expect(error, error?.message).toBeNull();
    const [consumo] = sql(`select id from public.nevera_consumos where producto_id = '${producto}' and usuario_id = '${P.socio.id}' limit 1;`);
    aguanta("la socia deshace el consumo del socio", await (await como("socia")).rpc("nevera_deshacer", { p_consumo: consumo }), { rechazo: true, hint: "JAU148" });
    aguanta("el socio se marca pagado a mano", await socio.from("nevera_consumos").update({ pagado_en: new Date().toISOString() }).eq("id", consumo).select("id"), { bloqueado: true });
    aguanta("la socia ve lo que debe el socio", await (await como("socia")).from("nevera_consumos").select("id").eq("id", consumo), { nada: true });
  });

  test("con una lata y diez manos a la vez, solo una se la lleva", async () => {
    sql(`update public.nevera_productos set quedan = 1 where id = '${producto}';`);
    sql(`delete from public.nevera_consumos where producto_id = '${producto}';`);
    const manos = await Promise.all((["socio", "socia", "jefeRuta", "junta", "aspirante"] as const).map((p) => como(p)));
    await Promise.all(manos.flatMap((m) => [m.rpc("nevera_tomar", { p_producto: producto, p_cantidad: 1 }), m.rpc("nevera_tomar", { p_producto: producto, p_cantidad: 1 })]));
    const [quedan, cogidas] = sql(`select quedan from public.nevera_productos where id = '${producto}'; select coalesce(sum(cantidad), 0) from public.nevera_consumos where producto_id = '${producto}';`);
    expect(Number(quedan), "ROTO: quedan latas en negativo").toBeGreaterThanOrEqual(0);
    expect(Number(cogidas), `ROTO: se han apuntado ${cogidas} latas de 1`).toBe(1);
  });
});

test.describe("la sede", () => {
  test("sin llave no se abre, nadie mete a otros y otro club no la mira", async () => {
    aguanta("el socio sin llave abre la sede", await (await como("socio")).rpc("sede_abrir", { p_club: CLUB }), { rechazo: true, hint: "JAU145" });
    aguanta("el socio se da llave", await (await como("socio")).from("sede_llaves").insert({ club_id: CLUB, usuario_id: P.socio.id }).select("club_id"), { rechazo: true });
    const { error } = await (await como("junta")).rpc("sede_abrir", { p_club: CLUB });
    expect(error, error?.message).toBeNull();
    aguanta("el socio apunta a la socia en la sede", await (await como("socio")).rpc("sede_entrar", { p_club: CLUB, p_usuario: P.socia.id }), { rechazo: true });
    aguanta("el socio pone el aforo", await (await como("socio")).rpc("sede_poner_aforo", { p_club: CLUB, p_aforo: 1000 }), { rechazo: true });
    aguanta("el socio vacía la sede", await (await como("socio")).rpc("sede_vaciar", { p_club: CLUB }), { rechazo: true });
    aguanta("alguien del grupo mira la sede del club", await (await como("miembroGrupo")).rpc("sede_estado", { p_club: CLUB }), { rechazo: true });
    aguanta("alguien del grupo entra en la sede del club", await (await como("miembroGrupo")).rpc("sede_entrar", { p_club: CLUB }), { rechazo: true });
    aguanta("alguien del grupo ve quién está en la sede", await (await como("miembroGrupo")).from("sede_presencias").select("id").eq("club_id", CLUB), { nada: true });
    sql(`update public.clubes set privado = true, sede_en_la_web = true where id = '${CLUB}';`);
    const { data: hasta } = await visitante().rpc("sede_abierta_hasta", { p_club: CLUB });
    sql(`update public.clubes set privado = false, sede_en_la_web = false where id = '${CLUB}';`);
    expect(hasta, "ROTO: un visitante ve si está abierta la sede de un club privado").toBeNull();
  });

  test("con aforo de 2, seis a la vez no pasan de 2", async () => {
    await (await como("junta")).rpc("sede_vaciar", { p_club: CLUB });
    const gente = await Promise.all((["socio", "socia", "jefeRuta", "junta", "aspirante", "simpatizante"] as const).map((p) => como(p)));
    await Promise.all(gente.map((g) => g.rpc("sede_entrar", { p_club: CLUB })));
    const dentro = Number(sql(`select count(*) from public.sede_presencias where club_id = '${CLUB}' and salio_en is null;`)[0]);
    expect(dentro, `ROTO: hay ${dentro} dentro con aforo de 2`).toBeLessThanOrEqual(2);
  });
});

test.describe("el material del club", () => {
  test("ni de menos, ni a nombre de otro, ni devuelve lo de otro", async () => {
    const socio = await como("socio");
    for (const cuantos of [0, -1, -1000]) {
      aguanta(`el socio se lleva ${cuantos}`, await socio.rpc("material_llevar", { p_material: material, p_cuantos: cuantos }), { rechazo: true, hint: "JAU155" });
    }
    aguanta("el socio se lleva más de los que hay", await socio.rpc("material_llevar", { p_material: material, p_cuantos: 2 }), { rechazo: true, hint: "JAU154" });
    aguanta("el socio apunta la banderola a la socia", await socio.rpc("material_llevar", { p_material: material, p_cuantos: 1, p_usuario: P.socia.id }), { rechazo: true });
    aguanta("el socio se sube la cantidad de banderolas", await socio.from("material").update({ cantidad: 100 }).eq("id", material).select("id"), { nada: true });
    aguanta("alguien del grupo se lleva la banderola del club",
      await (await como("miembroGrupo")).rpc("material_llevar", { p_material: material, p_cuantos: 1 }), { rechazo: true });
    const { error } = await (await como("socia")).rpc("material_llevar", { p_material: material, p_cuantos: 1 });
    expect(error, error?.message).toBeNull();
    const [prestamo] = sql(`select id from public.material_prestamos where material_id = '${material}' and devuelto_en is null limit 1;`);
    aguanta("el socio devuelve lo que tiene la socia", await socio.rpc("material_devolver", { p_prestamo: prestamo }), { rechazo: true });
    sql(`delete from public.material_prestamos where material_id = '${material}';`);
  });

  test("una sola banderola y cinco a la vez: un solo préstamo", async () => {
    const gente = await Promise.all((["socio", "socia", "jefeRuta", "junta", "aspirante"] as const).map((p) => como(p)));
    await Promise.all(gente.map((g) => g.rpc("material_llevar", { p_material: material, p_cuantos: 1 })));
    const n = Number(sql(`select coalesce(sum(cuantos), 0) from public.material_prestamos where material_id = '${material}' and devuelto_en is null;`)[0]);
    expect(n, `ROTO: hay ${n} banderolas prestadas de 1`).toBe(1);
  });
});
