-- Pruebas de la migración 148: el filtro de nombres feos no se engaña con trucos sencillos. Uso: npm run test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select ok(private.nombre_feo('p.o.l.l.a.s moteras') and private.nombre_feo('Hijos de p*ta') and private.nombre_feo('PUTAAAS moteras')
          and private.nombre_feo('Mierdaaa Club') and private.nombre_feo('Club Pol la') and private.nombre_feo('Club Pооlla')
          and private.nombre_feo('Club Ⓟⓞⓛⓛⓐ') and private.nombre_feo('Club ｐｏｌｌａ') and private.nombre_feo('Club Pö11ä')
          and private.nombre_feo('p_o_l_l_a') and private.nombre_feo('Mi3rd4 club'),
  'frena puntos entre letras, asterisco, letras repetidas, espacio dentro y letras cirílicas');
select ok(private.nombre_feo('Los Polla Gorda') and private.nombre_feo('L0s P0ll4 G0rd4') and private.nombre_feo('Hijo-de-puta riders')
          and private.nombre_feo('Club Gilipollas') and private.nombre_feo('Moteros del folllar'),
  'sigue frenando lo de antes');
select ok(not (private.nombre_feo('Moto Club Nabos') or private.nombre_feo('Ruteros Sabinal') or private.nombre_feo('Pá onde vamos?')
               or private.nombre_feo('Repollo Racing') or private.nombre_feo('Culebra Riders') or private.nombre_feo('Pajares 1100') or private.nombre_feo('Los Pollitos') or private.nombre_feo('Analógico MC') or private.nombre_feo('Canal Moto') or private.nombre_feo('Motoclub Viento Sur')),
  'deja pasar nombres normales (también «Nabos», que es una verdura)');
select ok(not (private.nombre_feo('Moteros de Pola de Siero') or private.nombre_feo('Club Diputación') or private.nombre_feo('Las Disputas MC')
               or private.nombre_feo('Moto Club Puttanesca') or private.nombre_feo('Moto Club 4x4') or private.nombre_feo('Club *Estrella*')),
  'y otros que se parecen sin serlo');

select * from finish();
rollback;
