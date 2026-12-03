import { execFileSync } from "node:child_process";

/**
 * SQL como sistema contra la base LOCAL (contenedor `supabase_db_jauria`), solo para montar escenarios que la app no
 * deja crear de frente: el paso del tiempo (una salida que ya fue), apuntados de antes… Nunca para atacar: los ataques
 * van siempre con la sesión de una persona. Devuelve la primera columna de cada fila.
 */
export function sql(consulta: string): string[] {
  const salida = execFileSync(
    "docker",
    ["exec", "-i", "supabase_db_jauria", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-v", "ON_ERROR_STOP=1"],
    { input: consulta, encoding: "utf8" },
  );
  return salida
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^(SET|INSERT|UPDATE|DELETE|BEGIN|COMMIT)\b/.test(l));
}

/** Una salida que ya pasó (hace `horas`), oficial y creada por quien organiza, con esa gente apuntada. Devuelve su id. */
export function salidaPasada(club: string, organiza: string, apuntados: string[], horas = 3, llegaron: string[] = [], km = 0): string {
  const lista = apuntados.map((u) => `('${u}')`).join(",");
  const llegadas = llegaron.length
    ? `, l as (insert into public.llegadas (salida_id, usuario_id, club_id, llegado_en)
         select s.id, u.id::uuid, '${club}', now() - interval '${horas} hours' from s, (values ${llegaron.map((u) => `('${u}')`).join(",")}) as u(id))`
    : "";
  const [id] = sql(`
    begin;
    set local session_replication_role = replica;
    with s as (
      insert into public.salidas (club_id, titulo, fecha, punto_encuentro, creado_por, oficial, con_organizador,
                                  fecha_puesta_en, abrir_obligatorio, apuntados, ruta_km)
      values ('${club}', 'Ataque: salida que ya fue', now() - interval '${horas} hours', 'Gasolinera de prueba',
              '${organiza}', true, true, now() - interval '5 days', false, ${apuntados.length}, ${km})
      returning id
    ), a as (
      insert into public.asistencias (salida_id, usuario_id, club_id)
      select s.id, u.id::uuid, '${club}' from s, (values ${lista}) as u(id)
    )${llegadas}
    select id from s;
    commit;`);
  if (!id) throw new Error("No se pudo montar la salida pasada");
  return id;
}

export function borrarSalida(id: string) {
  // En modo réplica no saltan las cascadas: se borra a mano lo que cuelga de la salida.
  const hijas = ["asistencias", "votos_moto_del_dia", "llegadas", "salida_fotos", "salida_interesados", "vueltas", "ubicaciones"];
  sql(`begin; set local session_replication_role = replica;
    ${hijas.map((t) => `delete from public.${t} where salida_id = '${id}';`).join("\n")}
    delete from public.salidas where id = '${id}'; commit;`);
}
