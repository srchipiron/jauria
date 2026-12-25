# Los que ya han entrado

Que no se queden con la app vacía. Dueño, 10/12/2026: «Quiero que se sientan como en casa».

## 1. Quién ha entrado y cómo arranca

En pruebas, solo lectura (`execute_sql` contra `xaqslurfikonzbesmyru`): `peticiones_alta` nuevas (`creada_en`,
`confirmada_en`), `clubes.creado_en`, `solicitudes.creado_en` y gente nueva en `miembros` (`alta_en`). No cuentan los clubes de prueba ni la simulación (`lobos-del-cabo`).

De los clubes y grupos de los últimos 30 días: cuántos son, si han invitado, si alguien aceptó, cuántas salidas tienen y
cuándo entró por última vez quien lo creó. Piden una mano si:

- no confirmaron el correo en un día;
- llevan un día con una sola persona, o tres sin ninguna salida;
- tenían salidas y nadie entra desde hace dos semanas;
- el grupo tiene nombre de persona, o en «¿Algo más?» piden o preguntan algo.

## 2. Revisar los nuevos

Los de `clubes.revisado = false`. Si el nombre y `peticiones_alta.mensaje` son normales (moteros de verdad, sin insultos,
publicidad ni broma), se da por bueno. **Con dudas no se toca:** se le cuenta a Javi con el porqué. Nunca se rechaza ni se
borra un club.

```sql
-- con permiso del dueño (10/12/2026: revisar los clubes nuevos)
do $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', (select a.usuario_id from private.administradores a limit 1), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.admin_revisar_club('<id del club>', true);
end $$;
```

Esto lo hace público y deja el mensaje del equipo en su chat, con aviso al móvil. El correo de «ya está revisado» solo sale
al pulsar el botón de `/admin`.

## 3. Darles la bienvenida

Una vez, a los de los últimos 7 días que no tengan ya un mensaje de bienvenida del equipo (mirar antes su `chat_mensajes`:
si Javi escribió, no se repite). Sale como «Equipo de Jauría». Corto y de motero a motero: el nombre de pila de quien lo
creó, algo de su grupo, el siguiente paso que les toca (invitar con el enlace, o la primera salida, aunque sea el café del
domingo) y que escriban ahí si necesitan algo. Sin vender, sin listas, sin emojis de más.

```sql
-- con permiso del dueño (10/12/2026: bienvenida en el chat de los clubes nuevos)
insert into public.chat_mensajes (club_id, canal, autor_id, texto)
values ('<id del club>', 'general', (select a.usuario_id from private.administradores a limit 1), '<mensaje>');
```

Si alguien contesta al equipo, no se le responde: se le pasa a Javi con una respuesta lista.

## 4. Un mensaje para quien se atasca

Lo manda Javi. Un solo paso, sin presión, y que le escriban si se atascan. Por WhatsApp si dejó teléfono; si no, por correo
desde `hola@jauria.club` (si pide que se lo mandes tú: [correo](correo.md)). Uno por club cada 5 días como mucho, y nunca a quien dijo que no.

## 5. No repetirse

El seguimiento va en la base de la página privada del taller, nunca en el repositorio:
`https://claude.ai/artifact/NNmcdeyMiGM9ze5b3wsrqc`, colección `social` (con `ArtifactData` o, si no está, con `db_list` y
`db_write` de claude-artifacts y el `slug` `ad1a068d-7cd0-4afe-a685-fff84fb954d7`; se cargan con ToolSearch), un documento por club con su `slug`: `alta`, `paso`
(pidió alta · confirmó · invitó · tiene gente · primera salida · rueda), `revisado`, `bienvenida`, `ultimo_mensaje`, `notas`.
Leerlo antes de escribir a nadie. Si no se puede leer, no se manda bienvenida ese día y se dice.
