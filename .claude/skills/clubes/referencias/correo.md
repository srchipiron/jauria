# Correos a clubes, por Brevo

Pedido por Javi el 25/12/2026. Salen como «Javi · Jauría» desde `hola@jauria.club`; las respuestas van a esa dirección, que se
las reenvía a su Gmail.

**Solo si Javi lo pide en esa conversación, y a quien él diga.** Una tarea programada nunca manda correos: los deja escritos en
la respuesta, como siempre. Su sí vale para esa vez.

1. **Mirar antes** la colección `social` (ver [bienvenida](bienvenida.md)) y las direcciones en `peticiones_alta`. Si hay dos
   altas del mismo club, la que tiene `confirmada_en`.
2. **Escribirlos** uno a uno, con la voz de Javi: algo de ese grupo, un solo paso y que contesten a ese correo si se atascan.
   Nada que no se haya comprobado. Van en un fichero del scratchpad, **nunca en el repositorio**:
   `[{ "nombre": "…", "para": "…", "asunto": "…", "texto": "…" }]` (párrafos con línea en blanco; firma: «Javi» y
   «Jauría · https://pruebas.jauria.club»).
3. **Mandarlos:**

   ```
   B=.claude/skills/clubes/scripts/brevo.mjs
   node $B estado              # conexión, envíos que quedan hoy y dominio verificado
   node $B ver <fichero>       # cómo quedan y a quién se saltaría; no manda nada
   node $B enviar <fichero>
   node $B entrega <fichero>   # medio minuto después
   ```

   Se salta solo a quien se dio de baja y a quien ya recibió uno desde `hola@` en los últimos 5 días.
4. **Apuntar** en `social` el `ultimo_mensaje` y contarle a Javi quién lo tiene **entregado**. «Aceptado» no es «entregado», y
   «abierto» a veces lo marca solo el programa de correo.

**Ojo**

- La llave la pone el entorno para `mcp.brevo.com`: no se pide por el chat ni se escribe. Si `estado` da 401, se abre el
  formulario seguro (`request_credential`, `mcp.brevo.com`, tipo `bearer`) y Javi pega un **token MCP** de Brevo. La clave SMTP
  no vale.
- Con Gmail no: saldría su dirección personal.
- Si un envío se corta, mirar `entrega` antes de repetir: puede haber salido.
- El plan gratuito da 300 al día y los comparte con los de la app (altas, contraseñas): solo correos sueltos, nunca envíos en
  masa ni a clubes que no se han dado de alta.
- El resto de Brevo (contactos, campañas, SMS, WhatsApp) no se toca. SMS y WhatsApp cuestan dinero.
