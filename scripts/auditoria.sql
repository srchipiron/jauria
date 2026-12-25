-- Club y grupo de prueba para la auditoría por roles (solo en la base local).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Jauria-local-2026', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}',
  jsonb_build_object('nombre', u.nombre, 'moto', u.moto), now(), now(), '', '', '', ''
from (values
  ('a0000000-0000-4000-8000-000000000001', 'pres.club@aud.test', 'Carmen Ibáñez', 'BMW R 1250 GS'),
  ('a0000000-0000-4000-8000-000000000002', 'junta.club@aud.test', 'Felipe Roca', 'Honda Africa Twin'),
  ('a0000000-0000-4000-8000-000000000003', 'ruta.club@aud.test', 'Rosa Medina', 'Yamaha Tracer 9'),
  ('a0000000-0000-4000-8000-000000000004', 'socio.club@aud.test', 'Miguel Santos', 'Kawasaki Z650'),
  ('a0000000-0000-4000-8000-000000000005', 'socio2.club@aud.test', 'Laura Pineda', 'Triumph Street Twin'),
  ('a0000000-0000-4000-8000-000000000006', 'aspirante.club@aud.test', 'Óscar Vidal', 'Honda CB500X'),
  ('a0000000-0000-4000-8000-000000000007', 'simpatizante.club@aud.test', 'Inés Bravo', null),
  ('a0000000-0000-4000-8000-000000000011', 'lleva.grupo@aud.test', 'Quique Torres', 'Ducati Multistrada'),
  ('a0000000-0000-4000-8000-000000000012', 'organiza.grupo@aud.test', 'Bea Lozano', 'Suzuki V-Strom 650'),
  ('a0000000-0000-4000-8000-000000000013', 'miembro.grupo@aud.test', 'Rafa Ortiz', 'Yamaha MT-07'),
  ('a0000000-0000-4000-8000-000000000014', 'miembro2.grupo@aud.test', 'Noelia Gil', 'Vespa GTS 300'),
  ('a0000000-0000-4000-8000-000000000015', 'miembro3.grupo@aud.test', 'Tomás Rey', 'Harley Sportster')
) as u(id, email, nombre, moto);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email), 'email', now(), now(), now()
from auth.users u where u.email like '%@aud.test';
insert into public.clubes (id, slug, nombre, lema, descripcion, localidad, provincia, fundado_en, color, tipo) values
  ('ca000000-0000-4000-8000-000000000001', 'auditoria-club', 'Motoclub Sierra Alhamilla', 'Rodar sin prisa', 'Club de prueba para la auditoría por roles.', 'Níjar', 'Almería', 2015, '#22c55e', 'club'),
  ('ca000000-0000-4000-8000-000000000002', 'auditoria-grupo', 'Los del Domingo', 'Café y curvas', 'Grupo de amigos de prueba para la auditoría por roles.', 'Roquetas de Mar', 'Almería', 2021, '#38bdf8', 'grupo');
insert into public.miembros (club_id, usuario_id, rol, cargo, alta_en) values
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'presidente', 'Presidenta', now() - interval '400 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'junta', 'Secretario', now() - interval '300 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'jefe_ruta', null, now() - interval '200 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'socio', null, now() - interval '150 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000005', 'socio', null, now() - interval '90 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000006', 'aspirante', null, now() - interval '20 days'),
  ('ca000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000007', 'simpatizante', null, now() - interval '10 days'),
  ('ca000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000011', 'presidente', null, now() - interval '200 days'),
  ('ca000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000012', 'jefe_ruta', null, now() - interval '150 days'),
  ('ca000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000013', 'socio', null, now() - interval '100 days'),
  ('ca000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000014', 'socio', null, now() - interval '60 days'),
  ('ca000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000015', 'socio', null, now() - interval '30 days');

-- Tras un `db reset`, la API puede perderse el aviso de la migración 158 y servir sin «dos pasos» (pasó en GitHub el
-- 25/12/2026). Se le recuerda que relea su configuración antes de los ataques.
notify pgrst, 'reload config';
