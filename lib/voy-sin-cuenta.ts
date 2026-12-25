import { ES_UUID } from "@/lib/tipos";

/**
 * En el móvil de quien ha dicho «Voy» sin cuenta, una por salida: su clave. Con ella ve que va, se borra y, si se crea la
 * cuenta, pasa a apuntado.
 */
export const cookieDeVoy = (salida: string) => `jauria_voy_${salida}`;

/** La clave guardada, si lo parece. */
export const claveDeVoy = (valor: string | undefined) => (valor && ES_UUID.test(valor) ? valor : null);
