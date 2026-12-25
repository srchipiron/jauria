import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 25/12/2026: lo cambiado el 24/12. Una salida sin punto en el mapa ya no se cancela: quien la creó pone el
// punto al pulsar «Estoy aquí» (migración 174). Que nadie más lo ponga, ni fuera de hora, ni moviéndolo después.

const P = PERSONAS;
const MADRID = { lat: 40.4168, lon: -3.7038 };

const salidaSinPunto = (horasHasta: number) =>
  sql(`begin; set local session_replication_role = replica;
    with s as (
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
      values ('${CLUB}', 'Ataque sin punto', now() + interval '${horasHasta} hours', 'Ya diremos', true, true, now() - interval '3 days', false, '${P.jefeRuta.id}') returning id
    ), a as (
      insert into public.asistencias (salida_id, usuario_id, club_id) select s.id, u.id::uuid, '${CLUB}' from s, (values ('${P.jefeRuta.id}'), ('${P.socio.id}')) as u(id)
    )
    select id from s; commit;`)[0] ?? "";

const punto = (s: string) => sql(`select coalesce(encuentro_lat::text, 'sin punto') from public.salidas where id = '${s}';`)[0];

test.describe("el punto de encuentro al llegar", () => {
  test("solo lo pone quien creó la salida, no otro que va", async () => {
    const s = salidaSinPunto(1);
    try {
      aguanta("el socio pone el punto de una salida que no es suya", await (await como("socio")).rpc("estoy_aqui", { p_salida: s, p_lat: MADRID.lat, p_lon: MADRID.lon }), { rechazo: true });
      expect(punto(s), "ROTO: el socio ha puesto el punto de encuentro de otro").toBe("sin punto");
      aguanta("el socio pone el punto a mano", await (await como("socio")).from("salidas").update({ encuentro_lat: MADRID.lat, encuentro_lon: MADRID.lon }).eq("id", s).select("id"), { bloqueado: true });
      expect(punto(s), "ROTO: el socio ha puesto el punto a mano").toBe("sin punto");
      const { error } = await (await como("jefeRuta")).rpc("estoy_aqui", { p_salida: s, p_lat: MADRID.lat, p_lon: MADRID.lon });
      expect(error, `quien la creó debería poder ponerlo al llegar: ${error?.message}`).toBeNull();
      expect(punto(s)).not.toBe("sin punto");
    } finally {
      borrarSalida(s);
    }
  });

  test("quien la creó no lo pone días antes ni lo mueve cuando ya hay gente", async () => {
    const lejos = salidaSinPunto(48);
    const ya = salidaSinPunto(-0.5);
    try {
      aguanta("quien la creó pone el punto dos días antes con «Estoy aquí»", await (await como("jefeRuta")).rpc("estoy_aqui", { p_salida: lejos, p_lat: MADRID.lat, p_lon: MADRID.lon }), { rechazo: true, hint: "JAU083" });
      expect(punto(lejos)).toBe("sin punto");
      const jefe = await como("jefeRuta");
      await jefe.rpc("estoy_aqui", { p_salida: ya, p_lat: MADRID.lat, p_lon: MADRID.lon });
      await (await como("socio")).rpc("estoy_aqui", { p_salida: ya, p_lat: MADRID.lat, p_lon: MADRID.lon });
      // Ya puesto y con gente llegada: moverlo lejos (para dejar fuera a quien está) no se puede.
      aguanta("quien la creó mueve el punto cuando ya ha llegado gente", await jefe.from("salidas").update({ encuentro_lat: 43.36, encuentro_lon: -5.84 }).eq("id", ya).select("id"), { rechazo: true });
      expect(punto(ya), "ROTO: el punto se ha movido con gente ya llegada").toBe(String(MADRID.lat));
    } finally {
      borrarSalida(lejos);
      borrarSalida(ya);
    }
  });
});
