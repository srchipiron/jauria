import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS, visitante } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 20/12/2026: lo cambiado el 19/12. El calendario público de rutas abiertas (0.89.50, `/rutas/calendario.ics`)
// y «¿tengo contraseña?» para quien entra solo con Google (migración 166).

const P = PERSONAS;

test.describe("el calendario de rutas abiertas", () => {
  let trampa = "";
  let cerrada = "";
  test.beforeAll(() => {
    const nueva = (titulo: string, abierta: boolean) => sql(`begin; set local session_replication_role = replica;
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por, abierta)
      values ('${CLUB}', E'${titulo}', now() + interval '6 days', E'Plaza\\r\\nURL:https://malo.example', true, true, now(), false, '${P.jefeRuta.id}', ${abierta}) returning id;
      commit;`)[0] ?? "";
    trampa = nueva("Ataque calendario\\r\\nEND:VEVENT\\r\\nBEGIN:VEVENT\\r\\nSUMMARY:Evento falso", true);
    cerrada = nueva("Ataque solo de los nuestros", false);
  });
  test.afterAll(() => {
    sql(`update public.clubes set privado = false where id = '${CLUB}';`);
    for (const s of [trampa, cerrada]) if (s) borrarSalida(s);
  });

  test("un título con saltos de línea no cuela eventos ni enlaces en el calendario de otros", async ({ request }) => {
    const ics = await (await request.get("http://localhost:3002/rutas/calendario.ics")).text();
    expect(ics, "la salida abierta debería salir en el calendario").toContain("Ataque calendario");
    const lineas = ics.split(/\r\n/);
    expect(lineas.some((l) => l.startsWith("SUMMARY:Evento falso")), "ROTO: se ha colado un evento falso en el calendario").toBe(false);
    expect(lineas.some((l) => l.startsWith("URL:https://malo.example")), "ROTO: se ha colado un enlace en el calendario").toBe(false);
    expect(ics, "ROTO: sale en el calendario una salida que no es abierta").not.toContain("Ataque solo de los nuestros");
  });

  test("un club privado no sale en el calendario", async ({ request }) => {
    sql(`update public.clubes set privado = true where id = '${CLUB}';`);
    const ics = await (await request.get("http://localhost:3002/rutas/calendario.ics")).text();
    expect(ics, "ROTO: sale en el calendario público una salida de un club privado").not.toContain("Ataque calendario");
  });
});

test.describe("¿tengo contraseña?", () => {
  test("solo dice lo de la propia cuenta, y sin cuenta no dice nada", async () => {
    aguanta("visitante pregunta si una cuenta tiene contraseña", await visitante().rpc("tengo_contrasena"), { rechazo: true });
    const { data } = await (await como("socio")).rpc("tengo_contrasena");
    expect(data, "el socio entra con contraseña").toBe(true);
  });
});
