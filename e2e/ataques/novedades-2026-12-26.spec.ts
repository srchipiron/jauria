import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { aguanta } from "./atacar";
import { CLUB, como, GRUPO, PERSONAS, visitante, type Papel } from "./personas";
import { borrarSalida, sql } from "./sql";

// Noche del 26/12/2026. Lo del 25/12: «Voy» sin cuenta (migración 181), «Sí que la hicimos» (179) y la imagen del año.
// Zona nueva: toda la administración de una vez, sin el segundo paso y sin ser nadie.

const P = PERSONAS;
const servicio = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

/** Una salida del club dentro de `horas`, con lo que se le ponga aparte. */
const salida = (horas: number, mas: Record<string, string> = {}) => {
  const columnas = Object.keys(mas).map((c) => `, ${c}`).join("");
  const valores = Object.values(mas).map((v) => `, ${v}`).join("");
  return sql(`begin; set local session_replication_role = replica;
    insert into public.salidas (club_id, titulo, fecha, punto_encuentro, creado_por, fecha_puesta_en${columnas})
    values ('${CLUB}', 'Ataque del 26', now() + interval '${horas} hours', 'Sitio secreto', '${P.jefeRuta.id}', now() - interval '9 days'${valores}) returning id;
    commit;`)[0]!;
};
const borrar = (id: string) => {
  sql(`delete from public.van_sin_cuenta where salida_id = '${id}';`);
  borrarSalida(id);
};

/** El enlace de entrada del club, y dejarlo como estaba al acabar. */
async function conEnlace(hacer: (token: string) => Promise<void>) {
  const antes = sql(`select token || '|' || activo || '|' || rol || '|' || cambiado_en from public.enlaces_entrada where club_id = '${CLUB}';`)[0]?.split("|");
  const { data: token, error } = await (await como("presidencia")).rpc("enlace_entrada_abrir", { p_club: CLUB, p_nuevo: true });
  if (error) throw new Error(error.message);
  try {
    await hacer(token as string);
  } finally {
    sql(antes
      ? `update public.enlaces_entrada set token = '${antes[0]}', activo = ${antes[1]}, rol = '${antes[2]}', cambiado_en = '${antes[3]}' where club_id = '${CLUB}';`
      : `delete from public.enlaces_entrada where club_id = '${CLUB}';`);
  }
}

test.describe("«Voy» sin cuenta", () => {
  test("nadie se apunta, se borra ni lee claves sin pasar por el servidor", async () => {
    await conEnlace(async (token) => {
      const s = salida(48);
      try {
        const { data: clave } = await servicio().rpc("voy_sin_cuenta", { p_token: token, p_salida: s, p_nombre: "Paco" });
        expect(clave).toBeTruthy();
        for (const [quien, c] of [["un visitante", visitante()], ["un socio", await como("socio")], ["la presidencia", await como("presidencia")]] as const) {
          aguanta(`${quien} apunta a alguien sin antirrobots`, await c.rpc("voy_sin_cuenta", { p_token: token, p_salida: s, p_nombre: "Falso" }), { rechazo: true });
          aguanta(`${quien} borra a alguien con su clave`, await c.rpc("ya_no_voy_sin_cuenta", { p_salida: s, p_clave: clave }), { rechazo: true });
          aguanta(`${quien} lee las claves`, await c.from("van_sin_cuenta").select("clave").eq("salida_id", s), { rechazo: true });
          aguanta(`${quien} mete una fila a mano`, await c.from("van_sin_cuenta").insert({ club_id: CLUB, salida_id: s, nombre: "Falso" }), { rechazo: true });
          aguanta(`${quien} cambia el nombre de otro`, await c.from("van_sin_cuenta").update({ nombre: "Otro" }).eq("salida_id", s), { rechazo: true });
        }
        aguanta("un socio raso quita a alguien de una salida que no lleva", await (await como("socio")).from("van_sin_cuenta").delete().eq("salida_id", s).select("id"), { nada: true });
        for (const quien of ["simpatizante", "loLleva"] as Papel[]) {
          aguanta(`${quien} ve quién va sin cuenta`, await (await como(quien)).from("van_sin_cuenta").select("id, nombre").eq("salida_id", s), { nada: true });
        }
        const { data } = await visitante().rpc("salida_del_enlace", { p_token: token, p_salida: s });
        expect(JSON.stringify(data), "ROTO: el enlace enseña el sitio o los nombres").not.toMatch(/secreto|Paco/);
      } finally {
        borrar(s);
      }
    });
  });

  test("el enlace de un club no abre las salidas de otro", async () => {
    await conEnlace(async (token) => {
      const [ajena] = sql(`begin; set local session_replication_role = replica;
        insert into public.salidas (club_id, titulo, fecha, punto_encuentro) values ('${GRUPO}', 'Ataque ajena', now() + interval '2 days', 'Sitio') returning id; commit;`);
      try {
        aguanta("ver una salida de otro club con mi enlace", await visitante().rpc("salida_del_enlace", { p_token: token, p_salida: ajena }), { nada: true });
        aguanta("apuntarse a una salida de otro club con mi enlace", await servicio().rpc("voy_sin_cuenta", { p_token: token, p_salida: ajena, p_nombre: "Paco" }), { rechazo: true, hint: "JAU161" });
      } finally {
        borrar(ajena!);
      }
    });
  });

  test("cuarenta a la vez: entran veinte; y ni en una pasada, ni con plazas, ni con inscripción", async () => {
    await conEnlace(async (token) => {
      const s = salida(48);
      const malas = [salida(-1), salida(48, { plazas: "3" }), salida(48, { inscripcion: "true" }), salida(48, { tipos_moto: "'{trail}'" }), salida(48, { estado: "'cancelada'" })];
      try {
        await Promise.all(Array.from({ length: 40 }, (_, i) => servicio().rpc("voy_sin_cuenta", { p_token: token, p_salida: s, p_nombre: `Amigo ${i}` })));
        expect(sql(`select count(*) from public.van_sin_cuenta where salida_id = '${s}';`)[0], "ROTO: el tope de 20 se salta con peticiones a la vez").toBe("20");
        for (const m of malas) aguanta("apuntarse a una que no admite", await servicio().rpc("voy_sin_cuenta", { p_token: token, p_salida: m, p_nombre: "Paco" }), { rechazo: true, hint: "JAU161" });
      } finally {
        for (const x of [s, ...malas]) borrar(x);
      }
    });
  });

  test("un nombre que no se ve no vale", async () => {
    await conEnlace(async (token) => {
      const s = salida(48);
      try {
        for (const nombre of ["\u200b\u200b\u200b", "\u2060\u2060", "\u00a0\u00a0\u00a0", "\u3164\u3164", "\u202e\u202e", "x".repeat(61)]) {
          aguanta(`«Voy» con el nombre ${JSON.stringify(nombre)}`, await servicio().rpc("voy_sin_cuenta", { p_token: token, p_salida: s, p_nombre: nombre }), { rechazo: true });
        }
      } finally {
        borrar(s);
      }
    });
  });
});

test.describe("«Sí que la hicimos»", () => {
  const sola = { estado: "'cancelada'", abrir_obligatorio: "true" };

  test("solo quien la lleva, solo si se canceló sola y sin puntos", async () => {
    const buena = salida(-24, { ...sola, cancelada_en: "now() - interval '23 hours'" });
    const aMano = salida(-24, { ...sola, cancelada_en: "now() - interval '30 hours'" });
    const vieja = salida(-24 * 15, { ...sola, cancelada_en: "now() - interval '14 days'" });
    try {
      for (const quien of ["socio", "aspirante", "simpatizante", "loLleva"] as Papel[]) {
        aguanta(`${quien} recupera una salida que no lleva`, await (await como(quien)).rpc("recuperar_salida", { p_salida: buena }), { rechazo: true, hint: "JAU160" });
      }
      aguanta("un visitante recupera una salida", await visitante().rpc("recuperar_salida", { p_salida: buena }), { rechazo: true });
      const jefa = await como("jefeRuta");
      aguanta("recuperar una que canceló una persona", await jefa.rpc("recuperar_salida", { p_salida: aMano }), { rechazo: true, hint: "JAU160" });
      aguanta("recuperar una de hace 15 días", await jefa.rpc("recuperar_salida", { p_salida: vieja }), { rechazo: true, hint: "JAU160" });

      const { error } = await jefa.rpc("recuperar_salida", { p_salida: buena });
      expect(error, error?.message).toBeNull();
      aguanta("recuperarla otra vez", await jefa.rpc("recuperar_salida", { p_salida: buena }), { rechazo: true, hint: "JAU160" });
      // Que cuente: quitarle la marca o moverla al futuro para celebrarla «otra vez».
      await jefa.from("salidas").update({ recuperada_en: null }).eq("id", buena);
      expect(sql(`select recuperada_en is not null from public.salidas where id = '${buena}';`)[0], "ROTO: se le quita la marca de recuperada").toBe("t");
      aguanta("mover al futuro una recuperada", await jefa.from("salidas").update({ fecha: new Date(Date.now() + 86_400_000).toISOString() }).eq("id", buena).select("id"), { rechazo: true });
      await jefa.rpc("oficializar_salida", { p_salida: buena });
      expect(sql(`select private.salida_cuenta('${buena}');`)[0], "ROTO: una salida recuperada da puntos").toBe("f");
    } finally {
      for (const x of [buena, aMano, vieja]) borrar(x);
    }
  });
});

test("la imagen del año no sale sin ser del club", async ({ request }) => {
  const r = await request.get("/c/auditoria-club/tarjeta-del-anio/2026", { maxRedirects: 0 });
  expect(r.headers()["content-type"] ?? "", "ROTO: un visitante baja la imagen del año").not.toContain("image/");
});

test.describe("la administración, entera", () => {
  // Se saca de la base: una función de administración nueva entra sola en la prueba.
  const deAdmin = () =>
    sql(`select p.proname || '|' || coalesce((select string_agg(n || '=' || format_type(t, null), ',' order by i)
           from unnest(p.proargnames[1:p.pronargs], p.proargtypes::oid[]) with ordinality as a(n, t, i)), '')
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\\_%' order by 1;`);
  const valor = (tipo: string) =>
    tipo === "uuid" ? CLUB : tipo.startsWith("timestamp") ? "2027-01-01T10:00:00Z" : tipo === "date" ? "2027-01-01" : tipo === "boolean" ? true
      : /int|numeric/.test(tipo) ? 1 : tipo === "jsonb" ? {} : tipo === "rol_club" ? "socio" : tipo.endsWith("[]") ? [] : "ataque";

  test("ninguna función responde a quien no es la administración con su segundo paso", async () => {
    const funciones = deAdmin();
    expect(funciones.length).toBeGreaterThan(40);
    const quienes = [["un visitante", visitante()], ["la presidencia de un club", await como("presidencia")], ["la administración sin el código del móvil", await como("adminSinCodigo")]] as const;
    for (const f of funciones) {
      const [nombre, args] = f.split("|") as [string, string];
      const datos = Object.fromEntries(args ? args.split(",").map((a) => a.split("=") as [string, string]).map(([n, t]) => [n, valor(t)]) : []);
      for (const [quien, c] of quienes) {
        const r = await c.rpc(nombre, datos);
        aguanta(`${quien} llama a ${nombre}`, r, { rechazo: true });
        // Que la pare el permiso y no un dato mal puesto por la prueba.
        expect(["42501", "P0001"], `${nombre} con ${quien}: la para otra cosa (${r.error?.code} ${r.error?.message})`).toContain(r.error?.code);
      }
    }
  });
});
