-- Pruebas de la migración 182: un nombre que no se ve no vale, ni en el perfil ni en «Voy» sin cuenta.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

select ok(private.nombre_feo(E'\u200b\u200b\u200b', true), 'espacios sin ancho');
select ok(private.nombre_feo(E' \u2060 \ufeff ', true), 'mezclados con espacios');
select ok(private.nombre_feo(E'\u3164\u3164', true), 'el relleno coreano, que parece vacío');
select ok(private.nombre_feo(E'\u2800', true), 'el braille vacío');
select ok(private.nombre_feo(E'\u202eocaP', true), 'y el que da la vuelta al texto');
select ok(private.nombre_feo(E'\U000E0020\U000E0101', true), 'las etiquetas y variantes sueltas');
select ok(not private.nombre_feo(E'\u2068Paco\u2069', true), 'uno copiado de los contactos, sí vale');
select ok(private.nombre_feo(E'\u200b\u200b'), 'tampoco en un club');
select ok(not private.nombre_feo('', true) and not private.nombre_feo(null, true), 'sin mote no es feo');
select ok(not private.nombre_feo('🏍️', true), 'un emoji se ve');
select ok(not private.nombre_feo('👨‍👩‍👧 Los García', true), 'también los compuestos');
select ok(not private.nombre_feo('Íñigo Núñez', true) and not private.nombre_feo('李', true), 'y los nombres de siempre, en cualquier alfabeto');
select ok(private.nombre_feo('p.u.t.a', true), 'lo que ya filtraba, sigue');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.perfiles set nombre = E'\u200b\u200b' where id = '10000000-0000-4000-8000-000000000006'$$, 'P0001', null, 'en «Mi perfil» no deja');
select lives_ok($$update public.perfiles set nombre = 'Paco Ruiz', mote = null where id = '10000000-0000-4000-8000-000000000006'$$, 'uno normal, sí');

select * from finish();
rollback;
