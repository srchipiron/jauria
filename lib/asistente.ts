/**
 * El `className` del `Formulario` que lleva un asistente paso a paso (`components/asistente.tsx`): esconde su botón de
 * enviar hasta el último paso. Va aquí, y no en el componente, para que también lo puedan usar las pantallas del servidor.
 */
export const CLASE_FORMULARIO_ASISTENTE = "[&:has([data-asistente-sigue])>button[type=submit]]:hidden";
