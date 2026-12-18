// Lo que necesitan los buscadores: la dirección pública del sitio, las provincias como direcciones («/clubes/almeria»)
// y qué rutas no deben mirar (lo privado de cada club, la administración, entrar, invitaciones…).
import { normalizar, PROVINCIAS, type Provincia } from "@/lib/provincias";

/** La dirección del sitio («https://…», sin barra final). La misma que usa el marco para las vistas previas. */
export function sitioPublico() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3002")
  ).replace(/\/$/, "");
}

/** «Almería» → «almeria»; «A Coruña» → «a-coruna». */
export const slugDeProvincia = (p: Provincia) => normalizar(p.nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function provinciaPorSlug(slug: string): Provincia | null {
  return PROVINCIAS.find((p) => slugDeProvincia(p) === slug) ?? null;
}

/**
 * Lo que no se deja mirar a los buscadores. Las pantallas de dentro de un club ya piden entrar, pero así ni lo
 * intentan (y no gastan visitas en ellas). La web de cada club (`/c/<club>`), sus salidas abiertas y sus noticias
 * públicas sí.
 */
export const NO_MIRAR = [
  "/admin",
  "/api/",
  "/auth/",
  "/entrar",
  "/recuperar",
  "/nueva-contrasena",
  "/mis-datos",
  "/borrar-cuenta",
  "/hasta-pronto",
  "/mi-cuenta",
  "/correo/",
  "/carne/",
  "/ir/",
  "/compartir-ruta",
  "/robada/",
  "/sin-conexion",
  "/mantenimiento",
  "/muy-pronto",
  "/c/*/unirse/",
  "/c/*/entra/",
  "/c/*/inicio",
  "/c/*/salidas",
  "/c/*/junta",
  "/c/*/perfil",
  "/c/*/chat",
  "/c/*/socios",
  "/c/*/avisos",
  "/c/*/ranking",
  "/c/*/logros",
  "/c/*/taller",
  "/c/*/ayuda",
  "/c/*/guias",
  "/c/*/calendario",
  "/c/*/cuotas",
  "/c/*/cuentas",
  "/c/*/actas",
  "/c/*/documentos",
  "/c/*/encuestas",
  "/c/*/comercios",
  "/c/*/carne",
  "/c/*/resumen",
  "/c/*/peligros",
  "/c/*/avisar",
  "/c/*/con-otros-clubes",
  "/c/*/rango",
];
