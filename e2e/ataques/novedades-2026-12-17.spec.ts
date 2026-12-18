import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 18/12/2026: lo cambiado el 17/12. Los papeles de la moto en Mi taller (migración 163: póliza, permiso de
// circulación…, muy delicados) y «Guardar para hacerla otro día» (migración 164).

const P = PERSONAS;
let motoSocia = "";
let papel = "";

test.beforeAll(() => {
  motoSocia = sql(`insert into public.motos (usuario_id, nombre) values ('${P.socia.id}', 'Ataque: la de la socia') returning id;`)[0] ?? "";
  papel = sql(`begin; set local session_replication_role = replica;
    insert into public.taller_papeles (usuario_id, moto_id, clase, titulo, ruta, nombre_fichero, tipo, bytes)
    values ('${P.socia.id}', '${motoSocia}', 'seguro', 'Ataque: póliza', 'u/${P.socia.id}/p.ataque.pdf', 'poliza.pdf', 'application/pdf', 1000) returning id;
    commit;`)[0] ?? "";
});
test.afterAll(() => {
  sql(`begin; set local session_replication_role = replica;
       delete from public.taller_papeles where moto_id = '${motoSocia}' or titulo like 'Ataque%';
       delete from public.motos where id = '${motoSocia}';
       commit;`);
});

test.describe("los papeles de la moto", () => {
  test("los papeles de la socia no los ve nadie más, ni la junta", async () => {
    for (const papelDe of ["socio", "junta", "presidencia", "miembroGrupo"] as const) {
      aguanta(`${papelDe} ve los papeles de la moto de la socia`,
        await (await como(papelDe)).from("taller_papeles").select("id, titulo").eq("moto_id", motoSocia), { nada: true });
    }
    aguanta("visitante ve papeles", await visitante().from("taller_papeles").select("id"), { bloqueado: true });
    aguanta("la propia socia lee dónde está guardado el fichero",
      await (await como("socia")).from("taller_papeles").select("ruta").eq("id", papel), { rechazo: true });
    aguanta("el socio pide «Mis datos» esperando los papeles de la socia",
      { data: JSON.stringify((await (await como("socio")).rpc("mis_datos")).data ?? "").includes("Ataque: póliza") ? ["fuga"] : [], error: null }, { nada: true });
  });

  test("nadie sube papeles a la moto de otro ni apunta a ficheros de otro", async () => {
    const socio = await como("socio");
    aguanta("el socio sube un papel a la moto de la socia",
      await socio.from("taller_papeles").insert({ moto_id: motoSocia, clase: "seguro", ruta: `u/${P.socio.id}/p.ataque.pdf`, nombre_fichero: "x.pdf", tipo: "application/pdf", bytes: 10 }).select("id"), { rechazo: true, hint: "JAU038" });
    const { data: suya } = await socio.from("motos").insert({ nombre: "Ataque: la del socio" }).select("id").single();
    aguanta("el socio apunta su papel al fichero de la socia",
      await socio.from("taller_papeles").insert({ moto_id: (suya as { id: string }).id, clase: "seguro", ruta: `u/${P.socia.id}/p.ataque.pdf`, nombre_fichero: "x.pdf", tipo: "application/pdf", bytes: 10 }).select("id"), { rechazo: true, hint: "JAU038" });
    aguanta("el socio sube un papel que no es PDF ni foto",
      await socio.from("taller_papeles").insert({ moto_id: (suya as { id: string }).id, clase: "seguro", ruta: `u/${P.socio.id}/p.x.html`, nombre_fichero: "x.html", tipo: "text/html", bytes: 10 }).select("id"), { rechazo: true });
    aguanta("el socio cambia de moto el papel de la socia",
      await socio.from("taller_papeles").update({ titulo: "Ataque: mío" }).eq("id", papel).select("id"), { nada: true });
    aguanta("el socio borra el papel de la socia", await socio.rpc("quitar_papel", { p_papel: papel }), { nada: true });
    expect(sql(`select count(*) from public.taller_papeles where id = '${papel}';`)[0], "ROTO: el papel de la socia ha desaparecido").toBe("1");
    sql(`begin; set local session_replication_role = replica; delete from public.motos where id = '${(suya as { id: string }).id}'; commit;`);
  });

  test("sin cuenta no se abre ningún papel por su dirección", async ({ request }) => {
    const slug = sql(`select slug from public.clubes where id = '${CLUB}';`)[0];
    const r = await request.get(`http://localhost:3002/c/${slug}/taller/${motoSocia}/papel/${papel}`, { maxRedirects: 0 });
    expect(r.status(), "ROTO: sin cuenta se abre un papel de la moto").not.toBe(200);
  });
});

test.describe("guardar una ruta para otro día", () => {
  let cerrada = "";
  let abierta = "";
  test.beforeAll(() => {
    const nueva = (abiertaSi: boolean) => sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta, ruta)
      values ('${CLUB}', 'Ataque: guardar', now() + interval '6 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}', ${abiertaSi},
              '[[36.80,-2.40],[36.81,-2.40]]'::jsonb) returning id;
      commit;`)[0] ?? "";
    cerrada = nueva(false);
    abierta = nueva(true);
  });
  test.afterAll(() => {
    sql(`delete from public.rutas_guardadas where salida_id in ('${cerrada}', '${abierta}');`);
    for (const s of [cerrada, abierta]) if (s) borrarSalida(s);
  });

  test("solo se guardan rutas abiertas, cada uno las suyas", async () => {
    const fuera = await como("miembroGrupo");
    aguanta("guardar la ruta de una salida que no es abierta",
      await fuera.from("rutas_guardadas").insert({ salida_id: cerrada }).select("salida_id"), { rechazo: true, hint: "JAU159" });
    aguanta("visitante guarda una ruta", await visitante().from("rutas_guardadas").insert({ salida_id: abierta }).select("salida_id"), { bloqueado: true });
    aguanta("guardar una ruta a nombre de otra persona",
      await fuera.from("rutas_guardadas").insert({ salida_id: abierta, usuario_id: P.socia.id }).select("salida_id"), { rechazo: true });
    const { error } = await fuera.from("rutas_guardadas").insert({ salida_id: abierta });
    expect(error, error?.message).toBeNull();
    aguanta("la socia ve las rutas que ha guardado otro", await (await como("socia")).from("rutas_guardadas").select("salida_id").eq("salida_id", abierta), { nada: true });
    aguanta("la socia borra la ruta que ha guardado otro", await (await como("socia")).from("rutas_guardadas").delete().eq("salida_id", abierta).select("salida_id"), { nada: true });
    expect(sql(`select usuario_id from public.rutas_guardadas where salida_id = '${abierta}';`)[0]).toBe(P.miembroGrupo.id);
  });
});
