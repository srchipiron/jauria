-- Pruebas de la migración 170: la misma petición de alta pedida dos veces no se queda esperando en la administración.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Primera petición, con un correo que no confirma.
insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email, ip_huella)
values ('4a170000-0000-4000-8000-000000000001', 'grupo', 'Los Rodadores', 'Quique', 'quique.uno@ejemplo.test', repeat('a', 32));
-- Un grupo distinto que se llama igual, desde otro sitio y con otro correo: no se toca.
insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email, ip_huella)
values ('4a170000-0000-4000-8000-000000000003', 'grupo', 'Los Rodadores', 'Marta', 'marta@ejemplo.test', repeat('c', 32));
-- Un motoclub (no grupo) con el mismo nombre y la misma conexión: tampoco.
insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email, ip_huella)
values ('4a170000-0000-4000-8000-000000000004', 'club', 'Los Rodadores', 'Quique', 'quique.tres@ejemplo.test', repeat('a', 32));
-- La segunda, con otro correo y el nombre escrito algo distinto, desde la misma conexión: esta sí la confirma.
insert into public.peticiones_alta (id, tipo, nombre_club, contacto_nombre, contacto_email, ip_huella)
values ('4a170000-0000-4000-8000-000000000002', 'grupo', 'los rodadores!', 'Quique', 'quique.dos@ejemplo.test', repeat('a', 32));

create temp table r1 as
  select * from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000002'), 'los-rodadores');
grant select on r1 to public;

select is((select estado from r1), 'creado', 'la segunda crea el grupo al confirmar');
select is((select estado || ' ' || (club_id = (select club_id from r1))::text from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000001'),
  'hecha true', 'la primera, que era la misma, queda hecha con ese grupo');
select is((select estado from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000003'), 'pendiente',
  'otro grupo con el mismo nombre pedido por otra persona sigue pendiente');
select is((select estado from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000004'), 'pendiente',
  'un motoclub con el mismo nombre no es la misma petición');

-- El botón del correo de la primera ya no lleva a la invitación, que es del otro correo.
create temp table r2 as
  select * from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000001'), 'los-rodadores');
grant select on r2 to public;
select is((select estado || ' ' || coalesce(token, 'sin invitación') from r2), 'ya sin invitación',
  'el enlace de la primera dice que ya está creado, sin dar la invitación de otro correo');
select is((select token from public.confirmar_alta((select clave from public.peticiones_alta where id = '4a170000-0000-4000-8000-000000000002'), 'x')),
  (select token from r1), 'el enlace de la buena sigue llevando a su invitación');

-- El registro guarda quién lo pidió.
select is((select detalle ->> 'pedido_por' from private.registro_admin where accion = 'Alta al momento' order by id desc limit 1), 'Quique',
  'el registro sabe quién pidió el alta al momento');
select is(private.nombre_comparable('  Los Ródadores! '), 'losrodadores', 'el nombre se compara sin mayúsculas, tildes ni signos');

select * from finish();
rollback;
