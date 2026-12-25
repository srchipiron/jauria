// El último club que se abrió en este móvil (components/club-de-arranque.tsx). Solo dice a dónde ir al abrir la app: quién
// entra y qué ve lo sigue decidiendo la sesión, en la pantalla y en la base de datos.
export const COOKIE_CLUB = "jauria_club";
/** Con esto en la cabecera del adelanto, `public/sw.js` dice que él ya sabe a qué club ir: no hace falta contestarle. */
export const ADELANTO_SIN_FALTA = "jauria-directo";

/** El inicio de ese club, o `null` si no hay ninguno apuntado (o no tiene pinta de dirección de club). */
export function inicioDeArranque(valor: string | undefined) {
  return valor && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(valor) && valor.length <= 80 ? `/c/${valor}/inicio` : null;
}
