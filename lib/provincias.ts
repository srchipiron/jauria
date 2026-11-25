// Las provincias de España (y Ceuta y Melilla), con un punto aproximado en su centro para el mapa de clubes. Los clubes
// escriben su provincia a mano: `provinciaDe` la reconoce sin tildes ni mayúsculas y con los nombres en otra lengua.

export type Provincia = { nombre: string; lat: number; lon: number; otros?: string[] };

export const PROVINCIAS: Provincia[] = [
  { nombre: "A Coruña", lat: 43.17, lon: -8.4, otros: ["la coruna", "coruna"] },
  { nombre: "Álava", lat: 42.85, lon: -2.7, otros: ["araba"] },
  { nombre: "Albacete", lat: 38.83, lon: -1.98 },
  { nombre: "Alicante", lat: 38.48, lon: -0.57, otros: ["alacant"] },
  { nombre: "Almería", lat: 37.19, lon: -2.34 },
  { nombre: "Asturias", lat: 43.29, lon: -5.99 },
  { nombre: "Ávila", lat: 40.57, lon: -4.95 },
  { nombre: "Badajoz", lat: 38.69, lon: -6.15 },
  { nombre: "Barcelona", lat: 41.73, lon: 1.98 },
  { nombre: "Burgos", lat: 42.37, lon: -3.59 },
  { nombre: "Cáceres", lat: 39.71, lon: -6.16 },
  { nombre: "Cádiz", lat: 36.55, lon: -5.75 },
  { nombre: "Cantabria", lat: 43.2, lon: -4.03 },
  { nombre: "Castellón", lat: 40.24, lon: -0.15, otros: ["castello"] },
  { nombre: "Ciudad Real", lat: 38.92, lon: -3.83 },
  { nombre: "Córdoba", lat: 37.99, lon: -4.79 },
  { nombre: "Cuenca", lat: 39.89, lon: -2.19 },
  { nombre: "Girona", lat: 42.13, lon: 2.67, otros: ["gerona"] },
  { nombre: "Granada", lat: 37.31, lon: -3.27 },
  { nombre: "Guadalajara", lat: 40.81, lon: -2.62 },
  { nombre: "Gipuzkoa", lat: 43.14, lon: -2.17, otros: ["guipuzcoa"] },
  { nombre: "Huelva", lat: 37.59, lon: -6.86 },
  { nombre: "Huesca", lat: 42.17, lon: -0.13 },
  { nombre: "Illes Balears", lat: 39.57, lon: 2.91, otros: ["baleares", "islas baleares", "mallorca"] },
  { nombre: "Jaén", lat: 37.96, lon: -3.47 },
  { nombre: "La Rioja", lat: 42.28, lon: -2.52, otros: ["rioja"] },
  { nombre: "Las Palmas", lat: 28.3, lon: -15.4, otros: ["gran canaria"] },
  { nombre: "León", lat: 42.62, lon: -5.84 },
  { nombre: "Lleida", lat: 41.94, lon: 1.05, otros: ["lerida"] },
  { nombre: "Lugo", lat: 43.0, lon: -7.53 },
  { nombre: "Madrid", lat: 40.49, lon: -3.72 },
  { nombre: "Málaga", lat: 36.82, lon: -4.71 },
  { nombre: "Murcia", lat: 38.0, lon: -1.47, otros: ["region de murcia"] },
  { nombre: "Navarra", lat: 42.67, lon: -1.65, otros: ["nafarroa"] },
  { nombre: "Ourense", lat: 42.19, lon: -7.6, otros: ["orense"] },
  { nombre: "Palencia", lat: 42.37, lon: -4.53 },
  { nombre: "Pontevedra", lat: 42.43, lon: -8.48 },
  { nombre: "Salamanca", lat: 40.8, lon: -6.06 },
  { nombre: "Santa Cruz de Tenerife", lat: 28.29, lon: -16.6, otros: ["tenerife"] },
  { nombre: "Segovia", lat: 41.17, lon: -4.05 },
  { nombre: "Sevilla", lat: 37.43, lon: -5.68 },
  { nombre: "Soria", lat: 41.62, lon: -2.59 },
  { nombre: "Tarragona", lat: 41.09, lon: 0.83 },
  { nombre: "Teruel", lat: 40.63, lon: -0.88 },
  { nombre: "Toledo", lat: 39.79, lon: -4.15 },
  { nombre: "Valencia", lat: 39.37, lon: -0.8 },
  { nombre: "Valladolid", lat: 41.63, lon: -4.85 },
  { nombre: "Bizkaia", lat: 43.24, lon: -2.86, otros: ["vizcaya"] },
  { nombre: "Zamora", lat: 41.72, lon: -5.97 },
  { nombre: "Zaragoza", lat: 41.62, lon: -1.06 },
  { nombre: "Ceuta", lat: 35.89, lon: -5.32 },
  { nombre: "Melilla", lat: 35.29, lon: -2.94 },
];

/** Sin tildes, sin mayúsculas y sin espacios de más, para comparar lo que escribe cada uno. */
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** La provincia que se escribió («almeria», «Vizcaya»…), o nada si no se reconoce. */
export function provinciaDe(texto: string | null | undefined): Provincia | null {
  if (!texto) return null;
  const buscado = normalizar(texto);
  return PROVINCIAS.find((p) => normalizar(p.nombre) === buscado || p.otros?.some((o) => normalizar(o) === buscado)) ?? null;
}
