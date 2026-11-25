// Comercios amigos del club (migración 43): lo que comparten la pantalla, la web pública y las acciones.

export const CATEGORIAS_COMERCIO = [
  { valor: "taller", nombre: "Taller", emoji: "🔧" },
  { valor: "tienda", nombre: "Tienda de motos y equipo", emoji: "🪖" },
  { valor: "comer", nombre: "Bar o restaurante", emoji: "🍽️" },
  { valor: "gasolinera", nombre: "Gasolinera", emoji: "⛽" },
  { valor: "seguro", nombre: "Seguros", emoji: "🛡️" },
  { valor: "alojamiento", nombre: "Alojamiento", emoji: "🛏️" },
  { valor: "otro", nombre: "Otro", emoji: "🤝" },
] as const;

export type CategoriaComercio = (typeof CATEGORIAS_COMERCIO)[number]["valor"];

export type Comercio = {
  id: string;
  nombre: string;
  categoria: CategoriaComercio;
  descuento: string | null;
  descripcion: string | null;
  direccion: string | null;
  telefono: string | null;
  enlace: string | null;
  logo_ruta: string | null;
  publico: boolean;
};

export const COLUMNAS_COMERCIO = "id, nombre, categoria, descuento, descripcion, direccion, telefono, enlace, logo_ruta, publico";

export const categoriaDe = (valor: string) => CATEGORIAS_COMERCIO.find((c) => c.valor === valor) ?? CATEGORIAS_COMERCIO[6];
