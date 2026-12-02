-- Cómo te nombramos (pedido por el dueño el 2/12/2026: «Mejora el hombre/mujer, nombre masculino/femenino»). Hasta ahora
-- los papeles salían siempre en masculino («Socio», «Jefe de ruta», «Presidente») porque la app no sabía si eras hombre
-- o mujer. Cada uno elige, si quiere, cómo le nombramos: en masculino (`m`) o en femenino (`f`); sin elegir, como hasta
-- ahora. Lo ven los compañeros, como el resto del perfil.
alter table public.perfiles add column genero text check (genero in ('m', 'f'));
