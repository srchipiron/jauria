-- Jauría · el filtro de nombres feos, más difícil de engañar (10/12/2026; lo encontró Toni probando la 0.85.2).
--
-- `private.nombre_feo` (migración 142) se saltaba con trucos sencillos: puntos entre letras («p.o.l.l.a.s»), un
-- asterisco («p*ta»), letras repetidas («PUTAAAS», «Mierdaaa»), un espacio dentro («Pol la») o letras de otro alfabeto
-- que se ven iguales (la «о» cirílica). Y frenaba de más «nabos», que también es una verdura.
--
-- Ahora, antes de comparar: pasa a minúsculas, cambia las letras parecidas de otros alfabetos y los números y signos
-- que imitan letras (0→o, 4→a, @→a…), quita los signos sueltos (puntos, guiones…), prueba el asterisco como cada
-- vocal y mira también con las letras repetidas juntadas (aaa→a). Antes, NFKC para letras en círculo o anchas, y el
-- 1 se prueba como i y como l. La lista sin espacios lleva además «polla» y
-- «mierda» (no hay nombres normales que las lleven dentro).

create or replace function private.nombre_feo(p_nombre text)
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
         or replace(regexp_replace(v_prueba, '([aeiou])\1+', '\1', 'g'), ' ', '') ~ v_juntas
         or replace(v_prueba, ' ', '') ~ v_juntas then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end
$$;
revoke all on function private.nombre_feo(text) from public, anon, authenticated;
