-- Pruebas de la migración 60: lo que la administración cambia dentro de un club queda anotado.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.sistema() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end
$$;
create function tests.anotaciones(p_accion text) returns int language sql security definer as $$
  select count(*)::int from private.registro_admin where accion = p_accion
$$;
grant execute on function tests.anotaciones(text) to authenticated;

-- 99 administra Jauría y no es de ningún club · 01 preside Viento Sur (c…01).
select tests.como('10000000-0000-4000-8000-000000000001');
insert into public.noticias (club_id, titulo, cuerpo) values ('c0000000-0000-4000-8000-000000000001', 'Del presidente', 'Texto');
select is(tests.anotaciones('Dentro del club: Añadir noticia'), 0, 'lo que hace el presidente en su club no se anota');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
insert into public.noticias (club_id, titulo, cuerpo) values ('c0000000-0000-4000-8000-000000000001', 'Arreglo de la administración', 'Texto');
select is(tests.anotaciones('Dentro del club: Añadir noticia'), 1, 'la noticia que publica la administración en un club ajeno se anota');

select tests.sistema();
select is((select detalle ->> 'club' from private.registro_admin where accion = 'Dentro del club: Añadir noticia'),
          (select nombre from public.clubes where id = 'c0000000-0000-4000-8000-000000000001'), 'con el nombre del club');
select is((select detalle ->> 'titulo' from private.registro_admin where accion = 'Dentro del club: Añadir noticia'),
          'Arreglo de la administración', 'y el título de lo que tocó');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
update public.noticias set titulo = 'Del presidente (corregida)' where titulo = 'Del presidente';
select is(tests.anotaciones('Dentro del club: Cambiar noticia'), 1, 'corregir la noticia de otro se anota');

select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
delete from public.noticias where titulo = 'Del presidente (corregida)';
select is(tests.anotaciones('Dentro del club: Borrar noticia'), 1, 'borrarla, también');

-- Las funciones admin_* ya anotan lo suyo: no se repite.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select public.admin_cambiar_club('c0000000-0000-4000-8000-000000000001', 'demo', 'Motoclub Viento Sur', true, 300);
select is(tests.anotaciones('Dentro del club: Cambiar datos del club'), 0, 'lo que pasa por admin_* no se anota dos veces');

-- Donde la administración es además de la junta, lo que hace como junta no se anota.
select tests.sistema();
insert into public.miembros (club_id, usuario_id, rol) values ('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000099', 'presidente');
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
insert into public.noticias (club_id, titulo, cuerpo) values ('c0000000-0000-4000-8000-000000000002', 'Como presidente', 'Texto');
select is(tests.anotaciones('Dentro del club: Añadir noticia'), 1, 'lo que hace como presidente de su propio club no se anota');

select * from finish();
rollback;
