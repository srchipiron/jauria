# Correos a clubes, por Brevo

Pedido por Javi el 25/12/2026. Salen como «Javi · Jauría» desde `hola@jauria.club`; las respuestas van a esa dirección, que se
las reenvía a su Gmail.

**Solo si Javi lo pide en esa conversación, y a quien él diga.** Una tarea programada nunca manda correos: los deja escritos en
la respuesta, como siempre. Su sí vale para esa vez.

1. **Mirar antes** la colección `social` (ver [bienvenida](bienvenida.md)) y, en pruebas, la dirección y **si quiere
   correos**. Quien tocó «No quiero recibir estos correos» no recibe ninguno, aunque Javi diga «a todos»: se le cuenta. (El
   25/12/2026 se felicitó por error a dos que lo habían pedido.) La app avisa también a Brevo, que le cierra
   `hola@` (`lib/correo/bajas-en-brevo.ts`), pero se mira igual:

   ```sql
   select c.slug, u.email, coalesce(p.todo and p.club, true) as quiere_correos
   from clubes c join miembros m on m.club_id = c.id and m.rol = 'presidente' and m.activo
   join auth.users u on u.id = m.usuario_id left join preferencias_correo p on p.usuario_id = u.id
   where c.slug in ('…');
   ```

2. **Escribirlos** uno a uno, con la voz de Javi: algo de ese grupo, un solo paso y que contesten a ese correo si se atascan.
   Nada que no se haya comprobado. Van en un fichero del scratchpad, **nunca en el repositorio**:
   `[{ "nombre": "…", "para": "…", "quiere_correos": true, "asunto": "…", "texto": "…" }]` (párrafos con línea en blanco; firma: «Javi» y
   «Jauría · https://pruebas.jauria.club»).
3. **Mandarlos:**

   ```
   B=.claude/skills/clubes/scripts/brevo.mjs
   node $B estado              # conexión, envíos que quedan hoy, dominio y bloqueados
   node $B ver <fichero>       # cómo quedan y a quién se saltaría; no manda nada
   node $B enviar <fichero>
   node $B entrega <fichero>   # medio minuto después
   ```

   Se salta solo a quien no quiere correos, a quien se dio de baja en Brevo y a quien ya recibió uno desde `hola@` en los últimos 5 días.
4. **Apuntar** en `social` el `ultimo_mensaje` y contarle a Javi quién lo tiene **entregado**. «Aceptado» no es «entregado», y
   «abierto» a veces lo marca solo el programa de correo.

**Ojo**

- La llave la pone el entorno para `mcp.brevo.com`: no se pide por el chat ni se escribe. Si `estado` da 401, se abre el
  formulario seguro (`request_credential`, `mcp.brevo.com`, tipo `bearer`) y Javi pega un **token MCP** de Brevo. La clave SMTP
  no vale.
- **Bloqueados en Brevo** (los enseña `estado`). Los de `hola@` apagaron sus correos en la app: no se tocan, se abren solos si
  los encienden en «Avisos». Los de `no-responder@` son otra cosa: Brevo pone por su cuenta el «Cancelar suscripción» que Gmail enseña arriba, y
  quien lo toca se queda sin ningún correo, tampoco el de la contraseña. En el plan gratuito no se puede quitar. Con la clave
  puesta en Vercel, la tarea diaria lo arregla sola a quien tiene cuenta: le apaga los avisos y le abre los de su cuenta. A
  quien no la tiene no se le toca, salvo que lo pida (`transac_templates_delete_smtp_blocked_contacts_by_email`).
- Con Gmail no: saldría su dirección personal.
- Si un envío se corta, mirar `entrega` antes de repetir: puede haber salido.
- El plan gratuito da 300 al día y los comparte con los de la app (altas, contraseñas): solo correos sueltos, nunca envíos en
  masa ni a clubes que no se han dado de alta.
- El resto de Brevo (contactos, campañas, SMS, WhatsApp) no se toca. SMS y WhatsApp cuestan dinero.

## Bajas al día (cada mañana)

La app no puede avisar a Brevo hasta que tenga `BREVO_API_CLAVE` en Vercel. Mientras, y como red de seguridad después, lo hace la
tarea de la mañana (Javi, 25/12/2026: «hazlo tú todo»). No manda ningún correo.

1. En pruebas, solo leer:

   ```sql
   select lower(u.email) as email, (p.todo and p.club) as quiere
   from preferencias_correo p join auth.users u on u.id = p.usuario_id
   where (not (p.todo and p.club) or p.cambiado_en > now() - interval '3 days') and u.email !~ '\.(test|example|invalid)$';
   ```

2. Guardarlo tal cual en un fichero del scratchpad y `node $B bajas <fichero>`. Repetirlo no hace daño.
3. `node $B estado`: si sale un «OJO, no le llega nada de la app» de alguien **con cuenta y el email confirmado**, contárselo a
   Javi. A quien no tiene cuenta no se le toca.
