-- El plan Grupo: la tabla lo admite y al pasar de grupo a club se cambia al plan Club.
begin;
select plan(4);

select lives_ok(
  $$ update public.suscripciones set plan = 'grupo' where club_id = (select id from public.clubes where slug = 'ejemplo-norte') $$,
  'suscripciones admite el plan grupo'
);
select throws_ok(
  $$ update public.suscripciones set plan = 'oro' where club_id = (select id from public.clubes where slug = 'ejemplo-norte') $$,
  '23514', null, 'y sigue sin admitir planes inventados'
);

-- Un grupo en plan Grupo que pasa a club: plan Club.
update public.clubes set tipo = 'grupo' where slug = 'ejemplo-norte';
update public.suscripciones set plan = 'grupo', importe_anual = null where club_id = (select id from public.clubes where slug = 'ejemplo-norte');
update public.clubes set tipo = 'club' where slug = 'ejemplo-norte';
select is((select plan from public.suscripciones where club_id = (select id from public.clubes where slug = 'ejemplo-norte')), 'club',
  'un grupo en plan Grupo que se hace club pasa al plan Club');

-- Con precio pactado no se toca.
update public.clubes set tipo = 'grupo' where slug = 'ejemplo-norte';
update public.suscripciones set plan = 'grupo', importe_anual = 30 where club_id = (select id from public.clubes where slug = 'ejemplo-norte');
update public.clubes set tipo = 'club' where slug = 'ejemplo-norte';
select is((select plan from public.suscripciones where club_id = (select id from public.clubes where slug = 'ejemplo-norte')), 'grupo',
  'con precio pactado, el plan se respeta');

select * from finish();
rollback;
