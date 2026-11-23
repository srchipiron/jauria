type ErrorDeBase = { message: string; hint?: string | null; code?: string | null };

/**
 * Traduce un error de la base de datos a algo que se pueda enseñar.
 * Las reglas de negocio llegan con HINT `JAUxxx` y su mensaje ya está escrito en español (ver la migración base).
 */
export function mensajeDeError(error: ErrorDeBase): string {
  if (error.hint?.startsWith("JAU")) return error.message;
  switch (error.code) {
    case "42501":
      return "No tienes permiso para hacer esto.";
    case "23505":
      return "Eso ya estaba hecho.";
    case "23514":
    case "23502":
      return "Revisa los datos: falta algo o hay algo que no cuadra.";
    default:
      return "No se ha podido guardar. Inténtalo de nuevo.";
  }
}
