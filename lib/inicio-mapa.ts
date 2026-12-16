import type { Punto } from "@/lib/gpx";
import { provinciaDe } from "@/lib/provincias";
import { crearCliente } from "@/lib/supabase/server";
import type { TipoDeParada } from "@/lib/tiempo-ruta";

/** Un sitio donde el club suele quedar: su nombre y su punto en el mapa. */
export type PuntoHabitual = { nombre: string; punto: Punto };

/** Un sitio donde el club ya ha parado (desayuno, café, repostaje o comida), apuntado solo al guardar una salida. */
export type ParadaDeSiempre = { tipo: TipoDeParada; sitio: string };

/** Una ruta que el club ya hizo: para repetirla sin buscar otra vez el GPX. El trazado se pide al elegirla. */
/** `titulo` es el de la salida (como la recuerda la gente); `nombre`, el que tendrá la ruta (el del GPX o ese título). */
export type RutaDeAntes = { id: string; titulo: string; nombre: string; km: number; fecha: string };

/**
 * Lo que necesita el mapa al crear o editar una salida:
 * - `inicio`: dónde empieza si la salida aún no tiene punto. La zona del club, no media España: su sede, si no el
 *   punto de su última salida y, si tampoco, el centro de su provincia.
 * - `habituales`: los sitios donde más ha quedado el club (hasta 4), para elegirlos con un toque. Casi siempre se
 *   queda en los mismos dos o tres sitios, y escribir el nombre y buscarlo en el mapa cada vez era lo más pesado.
 * - `rutas`: las últimas rutas distintas del club (hasta 6), para repetir una con un toque. Sin el trazado, que
 *   pesa: se descarga solo la que se elige.
 * - `paradas`: los sitios donde el club ya ha parado (`paradas_del_club`), los más usados primero, para ponerlos en
 *   las paradas de la salida con un toque.
 */
export async function mapaDelClub(
  clubId: string,
  sinSalida?: string,
): Promise<{ inicio: { punto: Punto; zoom: number } | null; habituales: PuntoHabitual[]; rutas: RutaDeAntes[]; paradas: ParadaDeSiempre[] }> {
  const supabase = await crearCliente();
  const [{ data: zona }, { data: anteriores }, { data: conRuta }, { data: deSiempre }] = await Promise.all([
    supabase.from("clubes").select("sede_lat, sede_lon, provincia").eq("id", clubId).maybeSingle(),
    supabase
      .from("salidas")
      .select("punto_encuentro, encuentro_lat, encuentro_lon")
      .eq("club_id", clubId)
      .not("encuentro_lat", "is", null)
      .order("fecha", { ascending: false })
      .limit(60),
    supabase
      .from("salidas")
      .select("id, titulo, ruta_nombre, ruta_km, fecha")
      .eq("club_id", clubId)
      .not("ruta_km", "is", null)
      .neq("id", sinSalida ?? "00000000-0000-0000-0000-000000000000")
      .order("fecha", { ascending: false })
      .limit(40),
    supabase
      .from("paradas_del_club")
      .select("tipo, sitio")
      .eq("club_id", clubId)
      .order("veces", { ascending: false })
      .order("ultima", { ascending: false })
      .limit(40),
  ]);
  const filas = (anteriores ?? []) as { punto_encuentro: string; encuentro_lat: number; encuentro_lon: number }[];

  // Agrupados por nombre (sin mayúsculas ni espacios de más); de cada uno, el punto de la vez más reciente.
  const porNombre = new Map<string, PuntoHabitual & { veces: number }>();
  for (const f of filas) {
    const clave = f.punto_encuentro.trim().toLowerCase().replace(/\s+/g, " ");
    if (!clave) continue;
    const ya = porNombre.get(clave);
    if (ya) ya.veces++;
    else porNombre.set(clave, { nombre: f.punto_encuentro.trim(), punto: [f.encuentro_lat, f.encuentro_lon], veces: 1 });
  }
  const habituales = [...porNombre.values()]
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 4)
    .map(({ nombre, punto }) => ({ nombre, punto }));

  const z = zona as { sede_lat: number | null; sede_lon: number | null; provincia: string | null } | null;
  const u = filas[0];
  const provincia = provinciaDe(z?.provincia);
  let inicio: { punto: Punto; zoom: number } | null = null;
  if (z?.sede_lat != null && z.sede_lon != null) inicio = { punto: [z.sede_lat, z.sede_lon], zoom: 12 };
  else if (u) inicio = { punto: [u.encuentro_lat, u.encuentro_lon], zoom: 11 };
  else if (provincia) inicio = { punto: [provincia.lat, provincia.lon], zoom: 9 };

  // La misma ruta repetida (mismo nombre y casi los mismos km) sale una vez: la de la última salida que la hizo.
  const vistas = new Set<string>();
  const rutas: RutaDeAntes[] = [];
  for (const r of (conRuta ?? []) as { id: string; titulo: string; ruta_nombre: string | null; ruta_km: number; fecha: string }[]) {
    const nombre = (r.ruta_nombre?.trim() && r.ruta_nombre !== "Ruta dibujada en Jauría" ? r.ruta_nombre.trim() : r.titulo).slice(0, 120);
    const clave = `${nombre.toLowerCase()}|${Math.round(Number(r.ruta_km))}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    rutas.push({ id: r.id, titulo: r.titulo, nombre, km: Number(r.ruta_km), fecha: r.fecha });
    if (rutas.length === 6) break;
  }
  return { inicio, habituales, rutas, paradas: (deSiempre ?? []) as ParadaDeSiempre[] };
}
