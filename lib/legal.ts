// Quién está detrás de Jauría, para el aviso legal, la política de privacidad y las cookies.
//
// PENDIENTE (decisión del dueño, 25/11/2026: «aún no lo sé»): a nombre de quién va Jauría (autónomo o empresa).
// Mientras falte el NIF, las páginas legales lo dicen bien claro y en el sitio real no se pueden crear clubes
// (`titularCompleto()`), porque sin responsable identificado no se pueden tratar datos de personas reales.

export type Titular = {
  /** Nombre y apellidos (autónomo) o razón social (empresa). */
  nombre: string | null;
  /** NIF o CIF. */
  nif: string | null;
  /** Domicilio (calle, número, código postal, localidad y provincia). */
  domicilio: string | null;
  /** Email de contacto para la gente y para ejercer los derechos de protección de datos. */
  email: string | null;
  /** Solo empresas: datos del Registro Mercantil (tomo, folio, hoja). */
  registro: string | null;
};

export const TITULAR: Titular = {
  nombre: null,
  nif: null,
  domicilio: null,
  email: null,
  registro: null,
};

/** Fecha de la última revisión de los textos legales (se enseña en cada página). */
export const REVISADO_EL = "25 de noviembre de 2026";

/** ¿Están los datos mínimos del titular? Sin ellos no debe entrar ningún club con datos reales. */
export function titularCompleto(t: Titular = TITULAR) {
  return Boolean(t.nombre && t.nif && t.domicilio && t.email);
}

/** El dato, o el aviso de que falta (para las páginas legales). */
export const dato = (v: string | null) => v ?? "[pendiente de completar]";
