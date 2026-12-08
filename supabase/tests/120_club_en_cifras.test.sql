-- Pruebas de la migración 136: «El club en cifras» de la web pública. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

set local role anon;
select ok((select salidas from public.club_en_cifras('demo')) >= 3, 'sin cuenta se ven las cifras de un club con salidas');
select ok((select gente from public.club_en_cifras('demo')) > 0, 'y cuánta gente tiene');
select is((select count(*) from public.club_en_cifras('ejemplo-norte'))::int, 0, 'un club con pocas salidas no enseña ceros');
reset role;

update public.clubes set privado = true where slug = 'demo';
set local role anon;
select is((select count(*) from public.club_en_cifras('demo'))::int, 0, 'un club privado no enseña nada');

select * from finish();
rollback;
