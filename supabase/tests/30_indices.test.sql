-- Pruebas de la migración 40: ninguna clave ajena sin índice (salvo las tablas pequeñas a propósito). Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

select is_empty(
  $$
    select c.conrelid::regclass::text || '.' || a.attname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and c.conrelid::regclass::text not in ('permisos_rol', 'permisos_miembro', 'ajustes_manada')
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
  $$,
  'Todas las claves ajenas tienen índice (salvo permisos_rol, permisos_miembro y ajustes_manada)'
);

select * from finish();
rollback;
