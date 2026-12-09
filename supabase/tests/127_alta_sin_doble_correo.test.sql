-- Pruebas de la migración 143: la invitación del que crea su club desde «Crea tu club» lleva su correo (ya confirmado).
begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email)
values ('4a143000-0000-4000-8000-000000000001', 'grupo', 'Los del Cabo', 'Quique', 'Quique@Ejemplo.test');
create temp table r1 as
  select * from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a143000-0000-4000-8000-000000000001'), 'los-del-cabo');
grant select on r1 to public;

select is((select estado from r1), 'creado', 'se crea al confirmar');
select is((select i.email from public.invitaciones i where i.token = (select token from r1)), 'quique@ejemplo.test',
  'la invitación de presidente lleva su correo: la cuenta nace confirmada y no le llega otro correo');

select * from finish();
rollback;
