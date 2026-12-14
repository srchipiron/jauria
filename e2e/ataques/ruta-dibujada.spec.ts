import { expect, test } from "@playwright/test";
import { aguanta } from "./atacar";
import { CLUB, como, PERSONAS } from "./personas";
import { borrarSalida, salidaPasada, sql } from "./sql";

// 11/12/2026, encargo de Juanjo: «Dibujar la ruta» (0.89.0). Lo que se dibuja se guarda como siempre (campo «ruta» de
// crear, editar y «Prepara la salida»), y lo que manda la app lo vuelve a mirar la base de datos. Aquí se salta la app y
// se manda a la base, con la sesión de quien lleva la salida, lo peor que alguien podría mandar a mano.

const P = PERSONAS;
let futura = "";
let pasada = "";

/** Una ruta recta de `n` puntos desde (lat, lon), con `paso` grados entre puntos. */
const recta = (n: number, lat = 36.8, lon = -2.4, paso = 0.001) => Array.from({ length: n }, (_, i) => [lat + i * paso, lon]);

test.beforeAll(() => {
  futura = sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, oficial, con_organizador, fecha_puesta_en, abrir_obligatorio, creado_por)
    values ('${CLUB}', 'Ataque: ruta dibujada', now() + interval '5 days', 'Plaza', true, true, now(), false, '${P.jefeRuta.id}') returning id;
    commit;`)[0] ?? "";
  pasada = salidaPasada(CLUB, P.jefeRuta.id, [P.socio.id, P.socia.id], 24, [], 120);
});
test.afterAll(() => {
  for (const s of [futura, pasada]) if (s) borrarSalida(s);
});

test.describe("ruta dibujada mandada a mano", () => {
  test("formas raras, coordenadas imposibles y rutas enormes no entran", async () => {
    const ruta = await como("jefeRuta");
    const raras: [string, unknown][] = [
      ["un solo punto", [[36.8, -2.4]]],
      ["5.001 puntos", recta(5001, 36.8, -2.4, 0.0001)],
      ["latitud de 91", [[91, -2.4], [36.8, -2.4]]],
      ["longitud de -181", [[36.8, -181], [36.8, -2.4]]],
      ["números como texto", [["36.8", "-2.4"], ["36.9", "-2.4"]]],
      ["puntos de tres números", [[36.8, -2.4, 9], [36.9, -2.4, 9]]],
      ["un objeto en vez de lista", { a: 1, b: 2 }],
      ["código dentro", [["<script>", 1], [36.9, -2.4]]],
      ["nulos", [null, null]],
      ["un salto de 500 km", [[36.8, -2.4], [41.4, 2.1]]],
      ["2.000 km en saltos de 25 km", recta(400, 30, -10, 0.2)],
    ];
    for (const [nombre, valor] of raras) {
      aguanta(`quien lleva la salida guarda una ruta con ${nombre}`,
        await ruta.from("salidas").update({ ruta: valor }).eq("id", futura).select("id"), { rechazo: true });
    }
    expect(sql(`select ruta is null from public.salidas where id = '${futura}';`)[0], "ROTO: ha entrado una ruta rara").toBe("t");
  });

  test("los kilómetros los cuenta la base de datos, no quien manda la ruta", async () => {
    const ruta = await como("jefeRuta");
    const { error } = await ruta.from("salidas").update({ ruta: recta(50), ruta_km: 99999 }).eq("id", futura).select("id");
    if (!error) {
      const km = Number(sql(`select ruta_km from public.salidas where id = '${futura}';`)[0]);
      expect(km, `ROTO: los kilómetros los ha puesto quien manda la ruta (${km})`).toBeLessThan(10);
    }
  });

  test("una ruta fuera de España se guarda (hay salidas a Portugal o Francia), pero dentro de lo razonable", async () => {
    const { error } = await (await como("jefeRuta")).from("salidas").update({ ruta: recta(100, 43.3, -1.8, 0.01) }).eq("id", futura).select("id");
    expect(error, error?.message).toBeNull();
  });

  test("nadie que no lleva la salida le cambia la ruta", async () => {
    for (const papel of ["socio", "aspirante", "simpatizante", "miembroGrupo"] as const) {
      aguanta(`${papel} dibuja la ruta de una salida que no lleva`,
        await (await como(papel)).from("salidas").update({ ruta: recta(10) }).eq("id", futura).select("id"), { nada: true });
    }
  });

  test("una salida que ya fue no se infla de kilómetros después", async () => {
    const antes = sql(`select ruta_km from public.salidas where id = '${pasada}';`)[0];
    // Zigzag de casi 1.500 km en saltos de menos de 30 km: lo más que deja la base de datos.
    const zigzag = Array.from({ length: 60 }, (_, i) => [36.8 + (i % 2) * 0.22, -2.4]);
    await (await como("jefeRuta")).from("salidas").update({ ruta: zigzag }).eq("id", pasada);
    const despues = sql(`select ruta_km from public.salidas where id = '${pasada}';`)[0];
    expect(despues, `la ruta de una salida pasada ha cambiado de ${antes} a ${despues} km`).toBe(antes);
  });
});
