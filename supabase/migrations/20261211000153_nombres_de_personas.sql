-- Jauría · el filtro de nombres feos, también para los nombres de las personas (11/12/2026; pedido por Juanjo, de las
-- «altas a prueba de trolls»: antes solo se miraban los nombres de clubes y grupos).
--
-- `private.nombre_feo(texto, persona)`: el filtro de la 148 con un ajuste para personas. Las palabras sueltas se miran
-- igual, pero la comprobación de «palabras pegadas dentro de cualquier cosa» (polla, mierda, nazi, porno, cipote)
-- frenaba apellidos y nombres de verdad («Pollán», «Nazario»): para personas solo vale una lista corta que no sale en
-- nombres normales (hijoputa, gilipollas, maricón, hitler…). `private.nombre_feo(texto)` sigue igual para clubes.
--
-- Trigger `a0_nombres` en `perfiles` (nombre y mote, lo que ven los demás):
--   · Al cambiarlos desde la app (Mi perfil): si el nuevo es feo, JAU156 con un mensaje claro.
--   · Al dar de alta la cuenta (invitación o enlace, sin sesión de la persona): no se rompe el alta; el nombre feo se
--     queda en «Sin nombre» y el mote feo en nada, y la persona lo cambia en su perfil con un nombre normal.
-- Solo se mira cuando el nombre o el mote cambian: quien ya tenía un nombre no se queda sin poder cambiar su foto.

create function private.nombre_feo(p_nombre text, p_persona boolean)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  -- Palabras sueltas (con espacio o borde a cada lado).
  v_palabras constant text := '(^| )(pollas?|pollon|penes?|pichas?|conos?|chochos?|chuminos?|follar?|follad[oa]r?e?s?|follan?'
    || '|putas?|putos?|puteros?|zorras?|maricon(es)?|maricas?|mierdas?|cabron(es|a|as)?|gilipollas|subnormal(es)?'
    || '|retrasad[oa]s?|mongol(os|as)?|nazis?|hitler|jodid[oa]s?|joder|ojetes?|cipotes?|vergas?|pajas?|pajero?s?'
    || '|culos?|tetas?|sexo|porno|orgia|corrida|semen|anal|violad[oa]r?e?s?|negrata|sudaca'
    -- Las mismas con las letras dobles juntadas (para cuando se mira con «aaa→a»).
    || '|gilipolas|folar|folad[oa]r?e?s?|folan?|zoras?|corida)( |$)';
  -- Dentro de cualquier cosa, sin espacios ni signos.
  v_juntas constant text := '(polla|mierda|pollagorda|hijoputa|hijodeputa|hijosdeputa|gilipollas|maricon|follamos|porno|hitler|nazi'
    || '|cipote|chupamela|comepollas|tontopolla)';
  -- Para nombres de personas: solo lo que no sale dentro de apellidos ni nombres de verdad («Pollán», «Nazario»).
  v_juntas_persona constant text := '(hijoputa|hijodeputa|hijosdeputa|gilipollas|maricon|follamos|hitler|chupamela|comepollas|pollagorda)';
  v_base text;
  v_n text;
  v_prueba text;
  v_vocal text;
  v_uno text;
begin
  -- NFKC deja las letras en círculo («Ⓟⓞⓛⓛⓐ») y las anchas («ｐｏｌｌａ») como letras normales.
  v_base := lower(normalize(coalesce(p_nombre, ''), NFKC));
  -- El 1 puede hacer de i («M1erda») o de l («Pö11ä»): se prueban las dos.
  foreach v_uno in array array['i', 'l'] loop
    -- Letras de otros alfabetos que se ven como latinas (cirílico y griego), acentos, y números y signos que imitan letras.
    v_n := translate(v_base,
      'аеорсухіјѕкмтвнԁɡοαεικνρτυςω' || 'áàäâéèëêíìïîóòöôúùüûñç' || '013457@$!|',
      'aeopcyxijskmtbhdgoaeiknptusw' || 'aaaaeeeeiiiioooouuuunc' || 'o' || v_uno || 'eastasil');
    -- Todo lo que no sea letra, espacio o asterisco, fuera («p.o.l.l.a.s» → «pollas»).
    v_n := regexp_replace(v_n, '[^a-z* ]', '', 'g');
    v_n := regexp_replace(btrim(v_n), ' +', ' ', 'g');

    -- El asterisco puede ser cualquier vocal («p*ta»).
    foreach v_vocal in array case when strpos(v_n, '*') > 0 then array['a', 'e', 'i', 'o', 'u'] else array[''] end loop
      v_prueba := replace(v_n, '*', v_vocal);
      if v_prueba ~ v_palabras
         or regexp_replace(v_prueba, '([a-z])\1+', '\1', 'g') ~ v_palabras
         -- «Poolla», «putaaas»: vocales repetidas a una, las consonantes como están.
         or regexp_replace(v_prueba, '([aeiou])\1+', '\1', 'g') ~ v_palabras
         or replace(regexp_replace(v_prueba, '([aeiou])\1+', '\1', 'g'), ' ', '') ~ case when p_persona then v_juntas_persona else v_juntas end
         or replace(v_prueba, ' ', '') ~ case when p_persona then v_juntas_persona else v_juntas end then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end
$$;

revoke all on function private.nombre_feo(text, boolean) from public, anon, authenticated;

-- El de siempre (clubes y grupos), ahora un atajo.
create or replace function private.nombre_feo(p_nombre text)
returns boolean language sql immutable set search_path = '' as $$ select private.nombre_feo(p_nombre, false) $$;
revoke all on function private.nombre_feo(text) from public, anon, authenticated;

create function private.perfiles_nombres()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.nombre is distinct from old.nombre and private.nombre_feo(new.nombre, true)
       or new.mote is distinct from old.mote and private.nombre_feo(new.mote, true) then
      raise exception 'Ese nombre o mote no se puede poner. Si crees que es un error, escríbenos a hola@jauria.club.' using hint = 'JAU156';
    end if;
  else
    -- Alta de la cuenta: no se rompe, se deja en un nombre neutro.
    if private.nombre_feo(new.nombre, true) then
      new.nombre := 'Sin nombre';
    end if;
    if private.nombre_feo(new.mote, true) then
      new.mote := null;
    end if;
  end if;
  return new;
end
$$;
create trigger a0_nombres before insert or update on public.perfiles for each row execute function private.perfiles_nombres();
