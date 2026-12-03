-- Pruebas de la migración 100: el carné del QR sabe cómo quiere que la nombren.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

-- Elena (socia del club de ejemplo) elige el femenino.
update public.perfiles set genero = 'f' where id = (select id from auth.users where email = 'socio@demo.test');

create temp table carne_token on commit drop as
  select m.carne_token as t, m.usuario_id
  from public.miembros m join auth.users u on u.id = m.usuario_id
  where u.email = 'socio@demo.test' and m.club_id = (select id from public.clubes where slug = 'demo');
grant select on carne_token to anon;

set local role anon;
select is((select genero from public.ver_carne((select t from carne_token))), 'f', 'quien escanea el carné sabe que es socia');
reset role;

-- Si se va del club, el carné ya no dice nada de ella (como el mote y la foto).
set local session_replication_role = replica;
update public.miembros set activo = false where carne_token = (select t from carne_token);
set local session_replication_role = origin;
set local role anon;
select is((select genero from public.ver_carne((select t from carne_token))), null, 'de quien ya no es del club, nada');
select is((select activo from public.ver_carne((select t from carne_token))), false, 'y el carné dice que ya no es del club');
reset role;

select * from finish();
rollback;
