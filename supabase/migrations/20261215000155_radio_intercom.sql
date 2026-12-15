-- Jauría · «Usamos intercomunicadores» en Hablar en ruta (15/12/2026, pedido por el dueño: «Permite ignorar el "hablar
-- en ruta". Que puedas poner "usamos intercoms" y así no configurar nada»).
--
-- Muchos grupos hablan en ruta con sus intercomunicadores (Cardo, Sena…) emparejados entre sí, sin el móvil. Para ellos,
-- `app = 'intercom'`: sin enlace, sin grupo y sin nota. Cuenta como hecho en «Pon en marcha tu club» y en las salidas no
-- se pide configurar nada ni sale la radio de Jauría.
-- Errores nuevos (HINT): ninguno (lo que no cuadra falla con el error de comprobación 23514).

alter table public.radio_del_club
  drop constraint radio_del_club_app_check,
  add constraint radio_del_club_app_check check (app in ('enlace', 'bttalk', 'intercom')),
  drop constraint radio_del_club_segun_app,
  add constraint radio_del_club_segun_app check (
    (app = 'enlace' and enlace is not null)
    or (app = 'bttalk' and enlace is null and grupo is not null)
    or (app = 'intercom' and enlace is null and grupo is null and nota is null)
  );

comment on column public.radio_del_club.app is 'enlace (llamada de WhatsApp, Zello, Telegram, Discord o Meet), bttalk (grupo de BT Talk) o intercom (hablan con sus intercomunicadores: no hace falta nada).';
