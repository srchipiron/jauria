-- Datos de ejemplo FICTICIOS para desarrollo local. Ningún nombre, club ni moto corresponde a nadie real.
-- Las fechas son relativas a hoy para que siempre haya salidas próximas.
--
-- Contraseña común (solo local): Jauria-local-2026
--
-- Motoclub Viento Sur (/c/demo)
--   presidente@demo.test    Ramón Cortés      presidente
--   junta@demo.test         Lucía Martín       junta (secretaria)
--   tesorero@demo.test      Andrés Rubio    junta (tesorero)
--   ruta@demo.test          Marta Salinas    jefe de ruta
--   ruta2@demo.test         Paco Ortega      jefe de ruta
--   socio@demo.test         Elena Vargas      socio
--   socio2@demo.test        Javi Molina      socio
--   socio3@demo.test        Nuria Campos     socio
--   socio4@demo.test        Toni Herrera        socio (lo usa la prueba de recorrido)
--   aspirante@demo.test     Carla Rivas     aspirante
--   aspirante2@demo.test    Dani Luque        aspirante
--   simpatizante@demo.test  Pepe Navarro      simpatizante
--
-- Moto Club Cabo Mayor (/c/ejemplo-norte): para comprobar que los clubes no se mezclan
--   presidente@norte.test   Olga Sainz        presidente
--   socio@norte.test        Iván Cobo        socio
--   socio2@norte.test       Sara Lastra     socio
--
-- Administración de Jauría (no es de ningún club)
--   admin@jauria.test       Administración de Jauría

-- ---------------------------------------------------------------------------
-- Usuarios (el perfil se crea solo con el disparador de auth.users)
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Jauria-local-2026', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', jsonb_build_object('nombre', u.nombre, 'moto', u.moto), now(), now(),
  '', '', '', ''
from (values
  ('10000000-0000-4000-8000-000000000001', 'presidente@demo.test', 'Ramón Cortés', 'BMW R 1250 GS'),
  ('10000000-0000-4000-8000-000000000002', 'junta@demo.test', 'Lucía Martín', 'Kawasaki Z900'),
  ('10000000-0000-4000-8000-000000000003', 'tesorero@demo.test', 'Andrés Rubio', 'Kawasaki Vulcan 900'),
  ('10000000-0000-4000-8000-000000000004', 'ruta@demo.test', 'Marta Salinas', 'Triumph Tiger 900'),
  ('10000000-0000-4000-8000-000000000005', 'ruta2@demo.test', 'Paco Ortega', 'BMW R 1250 RT'),
  ('10000000-0000-4000-8000-000000000006', 'socio@demo.test', 'Elena Vargas', 'Yamaha MT-07'),
  ('10000000-0000-4000-8000-000000000007', 'socio2@demo.test', 'Javi Molina', 'Honda CBR650R'),
  ('10000000-0000-4000-8000-000000000008', 'socio3@demo.test', 'Nuria Campos', 'Ducati Scrambler 800'),
  ('10000000-0000-4000-8000-000000000009', 'socio4@demo.test', 'Toni Herrera', 'Honda Rebel 1100'),
  ('10000000-0000-4000-8000-000000000010', 'aspirante@demo.test', 'Carla Rivas', 'Honda CB500 Hornet'),
  ('10000000-0000-4000-8000-000000000011', 'aspirante2@demo.test', 'Dani Luque', 'Yamaha Ténéré 700'),
  ('10000000-0000-4000-8000-000000000012', 'simpatizante@demo.test', 'Pepe Navarro', null),
  ('10000000-0000-4000-8000-000000000021', 'presidente@norte.test', 'Olga Sainz', 'Yamaha Tracer 9 GT'),
  ('10000000-0000-4000-8000-000000000022', 'socio@norte.test', 'Iván Cobo', 'Suzuki V-Strom 800DE'),
  ('10000000-0000-4000-8000-000000000023', 'socio2@norte.test', 'Sara Lastra', 'Honda CB750 Hornet'),
  ('10000000-0000-4000-8000-000000000099', 'admin@jauria.test', 'Administración de Jauría', null)
) as u (id, email, nombre, moto);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email),
       'email', now(), now(), now()
from auth.users u where u.email like '%@demo.test' or u.email like '%@norte.test' or u.email like '%@jauria.test';

-- Quien administra Jauría entera (en local, el usuario de ejemplo; en pruebas y en real, el dueño).
insert into private.administradores (usuario_id) values ('10000000-0000-4000-8000-000000000099');

-- ---------------------------------------------------------------------------
-- Clubes (los permisos por rol se rellenan solos al crear el club)
-- ---------------------------------------------------------------------------
insert into public.clubes (id, slug, nombre, lema, descripcion, localidad, provincia, fundado_en, color) values
  ('c0000000-0000-4000-8000-000000000001', 'demo', 'Motoclub Viento Sur', 'Curvas, café y buena gente',
   'Salimos casi todos los domingos por la Alpujarra y la costa, organizamos una concentración al año y nos juntamos los jueves en el local. Cualquier moto es bienvenida.',
   'Berja', 'Almería', 2009, '#f97316'),
  ('c0000000-0000-4000-8000-000000000002', 'ejemplo-norte', 'Moto Club Cabo Mayor', 'Del puerto a la montaña',
   'Club de amigos de la moto de Santoña. Rutas de costa y montaña todo el año, llueva o no.',
   'Santoña', 'Cantabria', 2015, '#38bdf8');

insert into public.miembros (club_id, usuario_id, rol, cargo, alta_en) values
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'presidente', 'Presidente', now() - interval '6 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'junta', 'Secretaria', now() - interval '5 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'junta', 'Tesorero', now() - interval '5 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'jefe_ruta', 'Jefa de ruta', now() - interval '4 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 'jefe_ruta', 'Jefe de ruta', now() - interval '3 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000006', 'socio', null, now() - interval '3 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 'socio', null, now() - interval '2 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 'socio', null, now() - interval '2 years'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000009', 'socio', null, now() - interval '1 year'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000010', 'aspirante', null, now() - interval '2 months'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000011', 'aspirante', null, now() - interval '1 month'),
  ('c0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000012', 'simpatizante', null, now() - interval '3 months'),
  ('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000021', 'presidente', 'Presidenta', now() - interval '4 years'),
  ('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000022', 'socio', null, now() - interval '2 years'),
  ('c0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000023', 'socio', null, now() - interval '1 year');

-- ---------------------------------------------------------------------------
-- Noticias: 4 en Motoclub Viento Sur (2 públicas, 2 solo socios) y 2 en el otro club
-- ---------------------------------------------------------------------------
insert into public.noticias (id, club_id, titulo, cuerpo, visibilidad, autor_id, publicada_en) values
  ('20000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Ya hay fecha para la concentración de primavera',
   'La concentración del club será el segundo fin de semana de abril. Habrá ruta el sábado por la mañana, comida en el recinto y música por la noche. Las inscripciones se abren en febrero: avisaremos por aquí.',
   'publica', '10000000-0000-4000-8000-000000000002', now() - interval '2 days'),
  ('20000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001',
   'Crónica: desayuno motero en la sierra',
   'Veintidós motos, ni una gota de lluvia y unas tostadas que todavía recordamos. Gracias a todos los que vinisteis y a los que os acercasteis a conocernos. Repetimos el mes que viene.',
   'publica', '10000000-0000-4000-8000-000000000004', now() - interval '9 days'),
  ('20000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001',
   'Cuota de 2027: se pasa en enero',
   'La asamblea aprobó mantener la cuota en 40 €. Se pasará la primera quincena de enero. Quien prefiera pagar en mano, que hable con Andrés (tesorero) antes del día 10.',
   'socios', '10000000-0000-4000-8000-000000000003', now() - interval '4 days'),
  ('20000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001',
   'Chalecos nuevos: tallas hasta el viernes',
   'Vamos a encargar la segunda tanda de chalecos con el parche del club. Decidle vuestra talla a Lucía antes del viernes; después ya no entra en el pedido.',
   'socios', '10000000-0000-4000-8000-000000000002', now() - interval '1 day'),
  ('20000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000002',
   'Abrimos la temporada de rutas de costa',
   'Este año empezamos antes. Primera salida abierta a quien quiera conocernos.',
   'publica', '10000000-0000-4000-8000-000000000021', now() - interval '3 days'),
  ('20000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000002',
   'Acta de la asamblea del Norte',
   'Resumen de acuerdos de la última asamblea. Solo para socios del club.',
   'socios', '10000000-0000-4000-8000-000000000021', now() - interval '5 days');

-- ---------------------------------------------------------------------------
-- Salidas: 3 en Motoclub Viento Sur (2 abiertas, 1 solo socios con pocas plazas) y 2 en el otro club
-- ---------------------------------------------------------------------------
insert into public.salidas (id, club_id, titulo, descripcion, fecha, punto_encuentro, plazas, abierta, creado_por) values
  ('30000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Ruta de los pueblos blancos',
   'Unos 180 km por carreteras de sierra, con parada a desayunar a mitad de camino. Ritmo tranquilo: nadie se queda atrás. Depósito lleno al llegar.',
   ((current_date + 6) + time '09:00') at time zone 'Europe/Madrid',
   'Gasolinera de la rotonda de entrada a Berja', 20, true, '10000000-0000-4000-8000-000000000004'),
  ('30000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001',
   'Cena de socios en el local',
   'Cena de invierno en el local del club. Cada uno trae algo de picar; la bebida la pone el club. Plazas justas por el tamaño del local.',
   ((current_date + 12) + time '21:00') at time zone 'Europe/Madrid',
   'Local del club, calle Real 14', 5, false, '10000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001',
   'Vuelta al cabo con paella',
   'Salida larga de día completo: costa por la mañana y paella al llegar. Pueden venir acompañantes y amigos del club.',
   ((current_date + 20) + time '08:30') at time zone 'Europe/Madrid',
   'Aparcamiento del polideportivo de Berja', null, true, '10000000-0000-4000-8000-000000000005'),
  ('30000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000002',
   'Ruta de la costa norte',
   'Primera salida abierta de la temporada.',
   ((current_date + 8) + time '10:00') at time zone 'Europe/Madrid',
   'Puerto de Santoña', 15, true, '10000000-0000-4000-8000-000000000021'),
  ('30000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000002',
   'Subida al puerto, solo socios',
   'Salida interna del club.',
   ((current_date + 15) + time '09:30') at time zone 'Europe/Madrid',
   'Local del club, muelle de Santoña', null, false, '10000000-0000-4000-8000-000000000021');

-- ---------------------------------------------------------------------------
-- Asistencias (el contador de apuntados lo lleva la base de datos)
-- ---------------------------------------------------------------------------
insert into public.asistencias (salida_id, usuario_id, apuntado_en)
select a.salida::uuid, a.usuario::uuid, now() - (a.hace || ' hours')::interval
from (values
  -- Ruta de los pueblos blancos: 6 de 20
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 70),
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 60),
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000007', 48),
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000008', 30),
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000010', 20),
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000005', 5),
  -- Cena de socios: 4 de 5 (queda una plaza)
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 40),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 35),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 22),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000008', 3),
  -- Vuelta al cabo: 2, sin límite
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000005', 12),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000006', 8),
  -- Otro club
  ('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000021', 10),
  ('30000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000022', 6)
) as a (salida, usuario, hace);

-- ---------------------------------------------------------------------------
-- Una solicitud de la web, para que el panel de la junta no salga vacío
-- ---------------------------------------------------------------------------
insert into public.solicitudes (club_id, nombre, email, telefono, moto, mensaje, creado_en) values
  ('c0000000-0000-4000-8000-000000000001', 'Rosa Aguilar', 'rosa.candidata@correo.test', '600 000 000', 'Suzuki V-Strom 650',
   'Os vi en el desayuno de la sierra y me gustaría salir con vosotros algún domingo.', now() - interval '20 hours');

-- ---------------------------------------------------------------------------
-- Fichas: algunos socios con su perfil relleno (teléfonos inventados, 600 000 0xx)
-- ---------------------------------------------------------------------------
update public.perfiles set localidad = 'Berja', sobre_mi = 'En el club desde el primer día. Si hay curvas, me apunto.'
  where id = '10000000-0000-4000-8000-000000000001';
update public.perfiles set localidad = 'Berja', sobre_mi = 'Llevo la secretaría y casi siempre la cámara de fotos.'
  where id = '10000000-0000-4000-8000-000000000002';
update public.perfiles set localidad = 'Dalías', sobre_mi = 'Me gusta abrir ruta por carreteras que no salen en el mapa.'
  where id = '10000000-0000-4000-8000-000000000004';
update public.perfiles set localidad = 'Berja'
  where id = '10000000-0000-4000-8000-000000000006';

insert into public.perfiles_reservados (usuario_id, telefono, telefono_visible, emergencia_nombre, emergencia_telefono) values
  ('10000000-0000-4000-8000-000000000001', '600 000 001', true, 'Pilar Cortés (hermana)', '600 000 011'),
  ('10000000-0000-4000-8000-000000000002', '600 000 002', true, 'Marcos Peña (pareja)', '600 000 012'),
  ('10000000-0000-4000-8000-000000000004', '600 000 004', true, 'Julia Salinas (madre)', '600 000 014'),
  ('10000000-0000-4000-8000-000000000006', '600 000 006', false, 'Óscar Vargas (pareja)', '600 000 016');

-- ---------------------------------------------------------------------------
-- Punto de encuentro y ruta de ejemplo (trazado inventado, dibujado a mano) para la primera salida
-- ---------------------------------------------------------------------------
update public.salidas
set encuentro_lat = 36.8520, encuentro_lon = -2.4480,
    ruta_nombre = 'pueblos-blancos-demo.gpx',
    ruta = '[[36.8520,-2.4480],[36.8650,-2.4700],[36.8830,-2.4980],[36.9050,-2.5210],[36.9300,-2.5400],[36.9540,-2.5690],
             [36.9710,-2.6050],[36.9890,-2.6420],[37.0080,-2.6810],[37.0310,-2.7150],[37.0590,-2.7390],[37.0880,-2.7480],
             [37.1150,-2.7310],[37.1340,-2.6980],[37.1420,-2.6560],[37.1380,-2.6120],[37.1220,-2.5730],[37.0980,-2.5420],
             [37.0700,-2.5180],[37.0410,-2.4990],[37.0120,-2.4830],[36.9820,-2.4700],[36.9510,-2.4610],[36.9200,-2.4550],
             [36.8890,-2.4510],[36.8520,-2.4480]]'::jsonb
where id = '30000000-0000-4000-8000-000000000001';

-- ---------------------------------------------------------------------------
-- Tipo de moto de cada socio de ejemplo
-- ---------------------------------------------------------------------------
update public.perfiles p
set moto_tipo = t.tipo::public.tipo_moto
from (values
  ('01', 'trail'), ('02', 'naked'), ('03', 'custom'), ('04', 'trail'), ('05', 'turismo'), ('06', 'naked'),
  ('07', 'deportiva'), ('08', 'clasica'), ('09', 'custom'), ('10', 'naked'), ('11', 'trail'),
  ('21', 'turismo'), ('22', 'trail'), ('23', 'naked')
) as t (usuario, tipo)
where p.id = ('10000000-0000-4000-8000-0000000000' || t.usuario)::uuid;

-- ---------------------------------------------------------------------------
-- Motes de ejemplo y tres salidas ya celebradas, para que el ranking tenga contenido.
-- Se crean con fecha futura (para poder apuntar a la gente) y luego se pasan al pasado.
-- ---------------------------------------------------------------------------
update public.perfiles set mote = 'El Presi' where id = '10000000-0000-4000-8000-000000000001';
update public.perfiles set mote = 'Martuki' where id = '10000000-0000-4000-8000-000000000004';
update public.perfiles set mote = 'Javi' where id = '10000000-0000-4000-8000-000000000007';

insert into public.salidas (id, club_id, titulo, descripcion, fecha, punto_encuentro, abierta, creado_por, ruta) values
  ('30000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000001', 'Desayuno motero en la sierra',
   'Subida tranquila y tostadas arriba.', now() + interval '1 day', 'Gasolinera de la rotonda de entrada a Berja', false,
   '10000000-0000-4000-8000-000000000004',
   '[[36.8520,-2.4480],[36.9300,-2.5400],[37.0080,-2.6810],[36.9300,-2.5400],[36.8520,-2.4480]]'),
  ('30000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000001', 'Ruta de otoño por la costa',
   'Costa de ida y carretera interior de vuelta.', now() + interval '1 day', 'Aparcamiento del polideportivo de Berja', false,
   '10000000-0000-4000-8000-000000000005',
   '[[36.8520,-2.4480],[36.7800,-2.2400],[36.8300,-2.0500],[36.9600,-1.9800],[36.8520,-2.4480]]'),
  ('30000000-0000-4000-8000-000000000023', 'c0000000-0000-4000-8000-000000000001', 'Quedada de fin de verano',
   'Comida en el local después de una vuelta corta.', now() + interval '1 day', 'Local del club, calle Real 14', false,
   '10000000-0000-4000-8000-000000000002', null)
on conflict (id) do nothing;

insert into public.asistencias (salida_id, usuario_id)
select a.salida::uuid, ('10000000-0000-4000-8000-0000000000' || a.usuario)::uuid
from (values
  ('30000000-0000-4000-8000-000000000021', '01'), ('30000000-0000-4000-8000-000000000021', '02'),
  ('30000000-0000-4000-8000-000000000021', '04'), ('30000000-0000-4000-8000-000000000021', '05'),
  ('30000000-0000-4000-8000-000000000021', '06'), ('30000000-0000-4000-8000-000000000021', '07'),
  ('30000000-0000-4000-8000-000000000021', '08'), ('30000000-0000-4000-8000-000000000021', '10'),
  ('30000000-0000-4000-8000-000000000022', '01'), ('30000000-0000-4000-8000-000000000022', '04'),
  ('30000000-0000-4000-8000-000000000022', '06'), ('30000000-0000-4000-8000-000000000022', '08'),
  ('30000000-0000-4000-8000-000000000022', '09'),
  ('30000000-0000-4000-8000-000000000023', '01'), ('30000000-0000-4000-8000-000000000023', '02'),
  ('30000000-0000-4000-8000-000000000023', '03'), ('30000000-0000-4000-8000-000000000023', '04'),
  ('30000000-0000-4000-8000-000000000023', '06'), ('30000000-0000-4000-8000-000000000023', '11')
) as a (salida, usuario)
where exists (select 1 from public.salidas s where s.id = a.salida::uuid and s.fecha > now())
on conflict do nothing;

update public.salidas set fecha = ((current_date - 9) + time '09:00') at time zone 'Europe/Madrid' where id = '30000000-0000-4000-8000-000000000021';
update public.salidas set fecha = ((current_date - 23) + time '09:30') at time zone 'Europe/Madrid' where id = '30000000-0000-4000-8000-000000000022';
update public.salidas set fecha = ((current_date - 40) + time '12:00') at time zone 'Europe/Madrid' where id = '30000000-0000-4000-8000-000000000023';
