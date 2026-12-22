import "server-only";

/** Lo que devuelve como mucho la API de una vez (`max_rows` en supabase/config.toml): de más, corta sin avisar. */
const TANDA = 1000;

/**
 * Todas las filas de una consulta, de tanda en tanda. Para listas donde faltar una fila es un error (la caja del club,
 * quién ha pagado, los Excel): la API corta a 1.000 aunque se pida un `limit` mayor. La consulta necesita un orden sin
 * empates (acabarlo en `id`). Si falla, lanza: mejor la pantalla de error que unas cuentas a medias.
 */
export async function todas<T>(tanda: (desde: number, hasta: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += TANDA) {
    const { data, error } = await tanda(desde, desde + TANDA - 1);
    if (error) throw error;
    const lista = (data ?? []) as T[];
    filas.push(...lista);
    if (lista.length < TANDA) return filas;
  }
}
