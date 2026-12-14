-- Pruebas de las migraciones 95, 96 y 104: la plantilla del taller (contratar y despedir agentes). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.como(p_usuario uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', p_aal)::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.error_de(p_sql text) returns text language plpgsql as $$
declare
  v_pista text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_pista = pg_exception_hint;
  return case when v_pista like 'JAU%' then v_pista else sqlstate end;
end
$$;
grant execute on function tests.error_de(text) to anon, authenticated;

select is((select count(*)::int from public.taller_agentes where activo), 11, 'empiezan 11 en plantilla: con la de contrataciones, el que intenta romperlo todo, la de publicar y Sole Social');

-- Despedir: sale del taller y ya no apunta; su historial se queda.
select is(tests.error_de($$select public.taller_despedir('metricas', 'no')$$), 'JAU099', 'despedir sin motivo, no');
select lives_ok($$select public.taller_despedir('metricas', 'Dos semanas sin apuntar nada')$$, 'se despide con motivo');
select is(tests.error_de($$select public.taller_apuntar('metricas', 'trabajando')$$), 'JAU098', 'el despedido ya no apunta');
select is(tests.error_de($$select public.taller_despedir('jefe', 'Por probar')$$), 'JAU099', 'al jefe no se le despide');

-- Contratar: entra en el taller; con 12 en plantilla (Sole Social, migración 151) no cabe nadie más.
select lives_ok($$select public.taller_contratar('mapas', 'Rufino Rutas', 'El de los mapas', '#4aa3ff', 'Arregla los mapas.', 'Hay muchos pendientes de mapas')$$,
  'se contrata con motivo');
select lives_ok($$select public.taller_apuntar('mapas', 'trabajando', 'Mirando el mapa de clubes')$$, 'el contratado ya apunta');
select lives_ok($$select public.taller_contratar('pregones', 'Paco Pregones', 'El de captar clubes', '#f4a261', 'Busca clubes.', 'Hace falta traer clubes')$$,
  'cabe uno más: doce en el taller');
select is(tests.error_de($$select public.taller_contratar('otro', 'Otro', 'Otro', null, 'Algo', 'Porque sí, para probar')$$), 'JAU099', 'con el taller lleno, no');
select lives_ok($$select public.taller_despedir('mapas', 'Ya no hacen falta tantos mapas')$$, 'se le despide para hacer sitio');
select lives_ok($$select public.taller_contratar('metricas', 'Esther Estadísticas', 'La analista de métricas', '#6fd49a', 'Mira las cifras.', 'Vuelve: hacen falta las cifras')$$,
  'se puede volver a contratar a quien se fue... cuando hay sitio');

-- Nadie más contrata ni despide.
select tests.como('10000000-0000-4000-8000-000000000099', 'aal2');
select is(tests.error_de($$select public.taller_despedir('dia', 'Desde la app')$$), '42501', 'desde la app no se despide a nadie');
reset role;
select is((select count(*)::int from public.taller_registro where texto like 'Despedido: %' and agente = 'metricas'), 1, 'el despido queda en el parte');

select * from finish();
rollback;
