import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante, type Papel } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 23/12/2026: lo cambiado el 22/12. El repaso de auditoría (0.89.61, migración 169): permisos reescritos,
// plazas de uno en uno, quien sale del club deja sus permisos y su llave, topes con candado (entre ellos el de los
// descuentos, que el 22/12 se pasaba con muchos a la vez), solicitudes que solo cambian de estado y los teléfonos de
// quien va a una salida en una sola consulta.

const P = PERSONAS;
const MARCA = "Ataque 22/12";

const salidaNueva = (titulo: string, plazas: number | null, club = CLUB, organiza: string = P.jefeRuta.id) =>
  sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, plazas)
    values ('${club}', '${titulo}', now() + interval '5 days', 'Plaza', true, true, now(), false, '${organiza}', ${plazas ?? "null"}) returning id;
    commit;`)[0] ?? "";

test.describe("el repaso de auditoría del 22/12", () => {
  test("con muchos descuentos a la vez no se pasa del tope de 40", async () => {
    try {
      const hay = Number(sql(`select count(*) from public.comercios where club_id = '${CLUB}';`)[0] ?? 0);
      const faltan = Math.max(0, 38 - hay);
      if (faltan > 0) sql(`insert into public.comercios (club_id, nombre) select '${CLUB}', '${MARCA} relleno ' || g from generate_series(1, ${faltan}) g;`);
      const junta = await como("junta");
      await Promise.all(Array.from({ length: 10 }, (_, i) => junta.from("comercios").insert({ club_id: CLUB, nombre: `${MARCA} a la vez ${i}` })));
      const total = Number(sql(`select count(*) from public.comercios where club_id = '${CLUB}';`)[0] ?? 0);
      expect(total, `ROTO: diez descuentos a la vez dejan ${total} en el club (tope 40)`).toBeLessThanOrEqual(Math.max(40, hay));
    } finally {
      sql(`delete from public.comercios where nombre like '${MARCA}%';`);
    }
  });

  test("con una plaza y cinco apuntándose a la vez, entra uno", async () => {
    const salida = salidaNueva(`${MARCA} una plaza`, 1);
    try {
      const papeles: Papel[] = ["presidencia", "junta", "jefeRuta", "socio", "socia"];
      const clientes = await Promise.all(papeles.map((p) => como(p)));
      await Promise.all(clientes.map((c) => c.from("asistencias").insert({ salida_id: salida })));
      const dentro = Number(sql(`select count(*) from public.asistencias where salida_id = '${salida}';`)[0] ?? 0);
      expect(dentro, `ROTO: con una plaza se han apuntado ${dentro} a la vez`).toBeLessThanOrEqual(1);
      expect(dentro, "alguien debería haber cogido la plaza").toBe(1);
    } finally {
      borrarSalida(salida);
    }
  });

  test("quien se va del club no vuelve con sus permisos sueltos de antes", async () => {
    const yo = P.simpatizante.id;
    try {
      sql(`insert into public.permisos_miembro (club_id, usuario_id, permiso, concedido) values ('${CLUB}', '${yo}', 'noticias.publicar', true)
           on conflict do nothing;`);
      sql(`update public.miembros set activo = false where club_id = '${CLUB}' and usuario_id = '${yo}';`);
      sql(`begin; set local session_replication_role = replica;
           update public.miembros set activo = true where club_id = '${CLUB}' and usuario_id = '${yo}'; commit;`);
      const quedan = sql(`select count(*) from public.permisos_miembro where club_id = '${CLUB}' and usuario_id = '${yo}';`)[0];
      expect(quedan, "ROTO: quien se fue vuelve con sus permisos sueltos de antes").toBe("0");
      aguanta("el que volvió publica una noticia con el permiso de antes",
        await (await como("simpatizante")).from("noticias").insert({ club_id: CLUB, titulo: `${MARCA} noticia`, cuerpo: "x" }).select("id"), { bloqueado: true });
    } finally {
      sql(`begin; set local session_replication_role = replica;
           delete from public.permisos_miembro where club_id = '${CLUB}' and usuario_id = '${yo}';
           delete from public.noticias where titulo like '${MARCA}%';
           update public.miembros set activo = true where club_id = '${CLUB}' and usuario_id = '${yo}'; commit;`);
    }
  });

  test("una solicitud solo cambia de estado: ni el email ni el mensaje de quien la mandó", async () => {
    const id = sql(`insert into public.solicitudes (club_id, nombre, email, mensaje) values ('${CLUB}', '${MARCA}', 'ataque.solicitud@aud.test', 'hola') returning id;`)[0] ?? "";
    try {
      const junta = await como("presidencia");
      aguanta("la junta cambia el email de una solicitud", await junta.from("solicitudes").update({ email: "otro@aud.test" }).eq("id", id).select("id"), { rechazo: true });
      aguanta("la junta cambia el mensaje de una solicitud", await junta.from("solicitudes").update({ mensaje: "cambiado" }).eq("id", id).select("id"), { rechazo: true });
      expect(sql(`select email from public.solicitudes where id = '${id}';`)[0]).toBe("ataque.solicitud@aud.test");
    } finally {
      sql(`delete from public.solicitudes where id = '${id}';`);
    }
  });
});

test.describe("los teléfonos de quien va a una salida", () => {
  let salida = "";
  let delGrupo = "";
  test.beforeAll(() => {
    salida = salidaNueva(`${MARCA} teléfonos`, null);
    delGrupo = salidaNueva(`${MARCA} teléfonos grupo`, null, GRUPO, P.organizaGrupo.id);
    sql(`begin; set local session_replication_role = replica;
      insert into public.asistencias (salida_id, usuario_id, club_id) values ('${salida}', '${P.socia.id}', '${CLUB}'), ('${salida}', '${P.socio.id}', '${CLUB}'),
        ('${delGrupo}', '${P.miembroGrupo.id}', '${GRUPO}');
      insert into public.perfiles_reservados (usuario_id, telefono, telefono_visible) values ('${P.socia.id}', '600000555', false), ('${P.miembroGrupo.id}', '600000777', true)
        on conflict (usuario_id) do update set telefono = excluded.telefono, telefono_visible = excluded.telefono_visible;
      commit;`);
  });
  test.afterAll(() => {
    sql(`update public.perfiles_reservados set telefono = null, telefono_visible = false where usuario_id in ('${P.socia.id}', '${P.miembroGrupo.id}');`);
    for (const s of [salida, delGrupo]) if (s) borrarSalida(s);
  });

  test("sin sesión, de otro club o con el teléfono oculto, no se ven", async () => {
    aguanta("visitante pide los teléfonos de una salida", await visitante().rpc("telefonos_de_salida", { p_salida: salida }), { bloqueado: true });
    const socio = await como("socio");
    aguanta("el socio ve el teléfono oculto de la socia", await socio.rpc("telefonos_de_salida", { p_salida: salida }), { nada: true });
    aguanta("el socio del club ve los teléfonos de una salida del grupo", await socio.rpc("telefonos_de_salida", { p_salida: delGrupo }), { nada: true });
    aguanta("alguien del grupo ve los teléfonos de una salida del club", await (await como("miembroGrupo")).rpc("telefonos_de_salida", { p_salida: salida }), { nada: true });
    const { data } = await (await como("jefeRuta")).rpc("telefonos_de_salida", { p_salida: salida });
    expect(JSON.stringify(data), "quien organiza salidas debería ver el teléfono de quien va").toContain("600000555");
  });
});
