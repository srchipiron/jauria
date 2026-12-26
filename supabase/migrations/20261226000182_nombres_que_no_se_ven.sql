-- Nombres que no se ven (auditoría del 26/12/2026). Con espacios sin ancho se podía decir «Voy» sin cuenta, o cambiarse el
-- nombre del perfil, y salir en la lista como un hueco. `private.nombre_feo` es el filtro común de personas, motes, clubes
-- y «Voy»: se añade ahí. Vacío sigue sin ser feo (el mote es opcional), y un emoji sí se ve. Lo demás, igual que en la 153.

CREATE OR REPLACE FUNCTION private.nombre_feo(p_nombre text, p_persona boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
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
  v_no_se_ve constant text := '[\s\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e'
    || '\u2000-\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufe00-\ufe0f\ufeff\uffa0\U000e0000-\U000e0fff]';
  v_pegadas text;
  v_base text;
  v_n text;
  v_prueba text;
  v_vocal text;
  v_uno text;
begin
  -- Escrito, pero sin nada que se vea (espacios sin ancho, marcas): en una lista sería un hueco.
  if btrim(coalesce(p_nombre, '')) <> '' and regexp_replace(p_nombre, v_no_se_ve, '', 'g') = '' then
    return true;
  end if;
  -- Las marcas que dan la vuelta al texto cambian de sitio también lo que va al lado. Las otras (U+202A, U+2068…) no: las
  -- arrastra a veces un nombre copiado de los contactos.
  if p_nombre ~ '[\u202d\u202e\u2066\u2067]' then
    return true;
  end if;
  v_pegadas := case when p_persona then v_juntas_persona else v_juntas end;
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
         or replace(regexp_replace(v_prueba, '([aeiou])\1+', '\1', 'g'), ' ', '') ~ v_pegadas
         or replace(v_prueba, ' ', '') ~ v_pegadas then
        return true;
      end if;
    end loop;
  end loop;
  return false;
end
$function$;
revoke all on function private.nombre_feo(text, boolean) from public, anon, authenticated;
