type ErrorDeBase = { message: string; hint?: string | null; code?: string | null };

/**
 * Traduce un error de la base de datos a algo que se pueda enseñar.
 * Las reglas de negocio llegan con HINT `JAUxxx` y su mensaje ya está escrito en español (ver la migración base).
 */
/**
 * Mensajes de la base de datos escritos para un club (hablan de socios, junta o presidente) que también le salen a un
 * grupo de amigos: se dicen de forma que valgan para los dos. La regla la sigue poniendo la base de datos.
 */
const NEUTROS: Record<string, string> = {
  JAU031: "Tiene que quedar alguien al frente: antes nombra a otra persona para que lo lleve.",
  JAU032: "A alguien de la junta (o que organiza el grupo) solo lo cambia o lo da de baja quien lleva el club o el grupo.",
  JAU034: "Para volver hace falta una invitación nueva.",
  JAU036: "Esa persona ya está dentro: no hace falta invitarla.",
  JAU042: "Ya estás dentro.",
  JAU043: "Para entrar hace falta una invitación o el enlace de entrada.",
  JAU044: "Ya has pedido entrar varias veces. Te contestarán pronto.",
  JAU047: "Tienes muchas denuncias abiertas: espera a que las revisen.",
  JAU060: "Solo la gente de dentro marca las noticias como leídas.",
  JAU076: "Solo quien organiza salidas y fue a esta la hace oficial.",
  JAU103: "Solo vota la gente de dentro.",
};

export function mensajeDeError(error: ErrorDeBase): string {
  // «te faltan unos 403245 m» se lee mal: de un kilómetro para arriba, en kilómetros.
  if (error.hint === "JAU082") {
    return error.message.replace(/unos (\d+) m\./, (_todo: string, m: string) =>
      Number(m) >= 1000 ? `unos ${(Number(m) / 1000).toLocaleString("es-ES", { maximumFractionDigits: Number(m) >= 10000 ? 0 : 1 })} km.` : `unos ${m} m.`,
    );
  }
  if (error.hint?.startsWith("JAU")) return NEUTROS[error.hint] ?? error.message;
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
