-- Jauría · datos prácticos de la salida: dónde se come, qué cuesta, dónde se reposta, vuelta prevista, qué llevar y dificultad.
-- Todos opcionales y de texto libre (menos la dificultad), para que quien organiza escriba lo que haga falta.

alter table public.salidas
  add column comida text check (char_length(comida) <= 300),
  add column precio text check (char_length(precio) <= 200),
  add column repostaje text check (char_length(repostaje) <= 300),
  add column vuelta text check (char_length(vuelta) <= 200),
  add column llevar text check (char_length(llevar) <= 500),
  add column dificultad text check (dificultad in ('facil', 'media', 'exigente'));

comment on column public.salidas.comida is 'Dónde se come (sitio, hora, si hay que reservar).';
comment on column public.salidas.precio is 'Qué cuesta (menú, entrada, peajes…).';
comment on column public.salidas.repostaje is 'Dónde se reposta.';
comment on column public.salidas.vuelta is 'A qué hora se calcula estar de vuelta.';
comment on column public.salidas.llevar is 'Qué conviene llevar.';
comment on column public.salidas.dificultad is 'Dificultad de la ruta: facil, media o exigente.';
