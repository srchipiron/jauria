-- Pruebas de la migración 103: toda clave ajena de public y private tiene un índice que empieza por sus columnas.
-- Así, una tabla nueva sin su índice se ve aquí y no en el asesor de Supabase semanas después.
-- Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

select is_empty($$
  select c.conrelid::regclass::text || ' → ' || c.conname
  from pg_constraint c
  join pg_namespace n on n.oid = c.connamespace
  where c.contype = 'f'
    and n.nspname in ('public', 'private')
    and not exists (
      select 1
      from pg_index i
      where i.indrelid = c.conrelid
        and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey
    )
$$, 'todas las claves ajenas tienen su índice');

select * from finish();
rollback;
