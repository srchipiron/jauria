-- Pruebas de la migración 72: el último acceso solo lo pregunta el servidor. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(has_function_privilege('authenticated', 'public.correo_ultimos_accesos(uuid[])', 'execute'), false, 'la app no puede preguntar cuándo entró cada uno');
select is(has_function_privilege('anon', 'public.correo_ultimos_accesos(uuid[])', 'execute'), false, 'ni quien no ha entrado');
select is(has_function_privilege('service_role', 'public.correo_ultimos_accesos(uuid[])', 'execute'), true, 'el servidor sí');

update auth.users set last_sign_in_at = now() - interval '3 days' where id = '10000000-0000-4000-8000-000000000006';
select ok((select ultimo_acceso from public.correo_ultimos_accesos(array['10000000-0000-4000-8000-000000000006']::uuid[])) >= now() - interval '4 days',
  'dice cuándo entró por última vez');

select * from finish();
rollback;
