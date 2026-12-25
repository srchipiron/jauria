-- Pruebas de la migración 176: el tope de 12 fotos por persona y salida coge un candado antes de contar. La carrera de verdad
-- (veinte a la vez) está en e2e/ataques/galeria.spec.ts; aquí, que el candado va antes de contar y el tope sigue igual.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select ok(position('pg_advisory_xact_lock' in prosrc) between 1 and position('count(*)' in prosrc), 'el candado va antes de contar')
  from pg_proc where oid = 'private.salida_fotos_reglas()'::regprocedure;

-- Elena (…06) y Javi (…07) fueron a la salida …021. Sin sesión, para no depender de que haga menos de dos semanas.
delete from public.salida_fotos;
select lives_ok($$insert into public.salida_fotos (salida_id, autor_id, ruta)
  select s.id, '10000000-0000-4000-8000-000000000006', s.club_id || '/g.10000000-0000-4000-8000-000000000006.' || gen_random_uuid() || '.webp'
  from public.salidas s, generate_series(1, 12) where s.id = '30000000-0000-4000-8000-000000000021'$$, 'doce entran');
select throws_ok($$insert into public.salida_fotos (salida_id, autor_id, ruta)
  select s.id, '10000000-0000-4000-8000-000000000006', s.club_id || '/g.10000000-0000-4000-8000-000000000006.' || gen_random_uuid() || '.webp'
  from public.salidas s where s.id = '30000000-0000-4000-8000-000000000021'$$, 'P0001',
  'Ya has subido 12 fotos de esta salida. Borra alguna para subir otra.', 'la trece, no');
select lives_ok($$insert into public.salida_fotos (salida_id, autor_id, ruta)
  select s.id, '10000000-0000-4000-8000-000000000007', s.club_id || '/g.10000000-0000-4000-8000-000000000007.' || gen_random_uuid() || '.webp'
  from public.salidas s where s.id = '30000000-0000-4000-8000-000000000021'$$, 'otra persona sí puede');

-- Las fotos guardadas: candado antes de las reglas y cuentas que ven lo que se guardó mientras se esperaba.
select has_trigger('public', 'imagenes', 'a0_candado', 'imágenes: candado por carpeta');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.provolatile = 'v' and p.proname in
             ('imagenes_de_club', 'club_tiene_hueco', 'galeria_tiene_hueco', 'me_caben_fotos_de_galeria', 'me_cabe_otra_foto')),
          5, 'las cuentas de los topes no se quedan con la foto de antes');

-- La junta (…02) tiene en la galería el mismo tope de 40, y para lo demás del club sigue pudiendo.
delete from public.imagenes where ruta like 'c0000000-0000-4000-8000-000000000001/%';
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.imagenes (ruta) select 'c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000002.' || gen_random_uuid() || '.webp'
  from generate_series(1, 40)$$, 'la junta guarda cuarenta fotos de galería');
select throws_ok($$insert into public.imagenes (ruta) values ('c0000000-0000-4000-8000-000000000001/g.10000000-0000-4000-8000-000000000002.' || gen_random_uuid() || '.webp')$$,
  '42501', null, 'la cuarenta y una, no');
select lives_ok($$insert into public.imagenes (ruta) values ('c0000000-0000-4000-8000-000000000001/noticia-' || gen_random_uuid() || '.webp')$$, 'y una foto de noticia, sí');
reset role;

select * from finish();
rollback;
