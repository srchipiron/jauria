// Quién está detrás de Jauría, para el aviso legal, la política de privacidad y las cookies.
//
// El dueño, como persona física (11/12/2026). Son los datos mínimos que pide la LSSI (art. 10) y los publica él a
// propósito en el aviso legal; en la privacidad solo salen el nombre y el correo de Jauría. Sin ellos completos, las
// páginas legales lo avisan y en el sitio real no se pueden crear clubes (`titularCompleto()`).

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
  nombre: "Javier Álvarez Laredo",
  nif: "77158737Q",
  domicilio: null, // Calle Antonio Gaudí 1 · falta el código postal y la localidad
  email: "hola@jauria.club",
  registro: null,
};

/** Fecha de la última revisión de los textos legales (se enseña en cada página). */
export const REVISADO_EL = "11 de diciembre de 2026";

/** ¿Están los datos mínimos del titular? Sin ellos no debe entrar ningún club con datos reales. */
export function titularCompleto(t: Titular = TITULAR) {
  return Boolean(t.nombre && t.nif && t.domicilio && t.email);
}

/** El dato, o el aviso de que falta (para las páginas legales). */
export const dato = (v: string | null) => v ?? "[pendiente de completar]";
