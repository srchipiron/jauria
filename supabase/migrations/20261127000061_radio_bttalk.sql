-- Jauría · la radio del grupo también con BT Talk (27/11/2026, pedido por el dueño: su grupo quiere usar BT Talk de Midland).
--
-- BT Talk es una app de intercomunicador por internet (con el móvil bloqueado y por el casco), pero no da un enlace
-- para entrar en un grupo como WhatsApp. Así que, con BT Talk, lo que se guarda es el nombre (o código) del grupo de
-- BT Talk y una nota de cómo entrar; en la salida sale un botón que abre la app (o la tienda, si no la tiene).
--
-- `app`: 'enlace' (lo de siempre: WhatsApp, Zello, Telegram, Discord o Meet, con su enlace) o 'bttalk' (grupo y nota).
-- Errores nuevos (HINT): ninguno (lo que no cuadra falla con el error de comprobación 23514).

alter table public.radio_del_club
  alter column enlace drop not null,
  add column app text not null default 'enlace' check (app in ('enlace', 'bttalk')),
  add column grupo text check (grupo is null or (length(btrim(grupo)) between 1 and 80)),
  add column nota text check (nota is null or length(nota) <= 300),
  add constraint radio_del_club_segun_app check (
    (app = 'enlace' and enlace is not null)
    or (app = 'bttalk' and enlace is null and grupo is not null)
  );

comment on table public.radio_del_club is 'La radio del club en otra app: un enlace de llamada (WhatsApp, Zello, Telegram, Discord, Meet) o un grupo de BT Talk. Se abre en las salidas. Solo lo ven los del club.';
comment on column public.radio_del_club.grupo is 'Con BT Talk: nombre o código del grupo, para encontrarlo en la app.';
comment on column public.radio_del_club.nota is 'Con BT Talk: cómo entrar en el grupo (quién te añade, código…).';
