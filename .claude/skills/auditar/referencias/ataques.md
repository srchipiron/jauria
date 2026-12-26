# Intentar romperla

El banco está en `e2e/ataques/` (cómo se escribe: su `README.md`). Solo contra la copia local; se niega a arrancar si no.
También corre en GitHub en cada petición.

## Qué se intenta

Entrar como un papel concreto (visitante, simpatizante, aspirante, socio, jefe de ruta, junta, presidencia, miembro y
quien lo lleva en un grupo, otro club, administración sin segundo paso) e intentar lo que no debería poder:

- **Puntos:** pasar lista, «Estoy aquí» sin estar, salidas con la fecha cambiada, votos y fotos de más, la Liga.
- **Ver lo ajeno:** por dirección, por la API con su sesión y sin ella.
- **Cambiar lo de otro**, subirse de papel o marcarse pagado.
- **Topes y frenos** con muchas peticiones a la vez, dobles toques y carreras.
- **Datos raros:** textos enormes, emojis, html, fechas imposibles, números negativos.

## Cada noche

1. El banco entero; después, ataques nuevos sobre lo cambiado en las últimas 24 horas y sobre **una zona distinta**.
2. Muchas variaciones con bucles, por la API: son baratas. Abrir pantalla solo cuando haga falta.
3. Cada ataque deja la base como estaba.
4. **Cada fallo encontrado se queda en el banco como prueba**, y se sube en la misma petición que lo arregla, nunca antes.
5. En el informe: cuántas comprobaciones, qué zona nueva y qué cayó.

Los sábados, además, el revisor de Supabase (`get_advisors` contra `jauria-pruebas`, solo lectura; si no está, el SQL de
`supabase/splinter`, de GitHub, contra la copia local). Lo esperado (funciones
públicas que comprueban por dentro, tablas sin reglas que nadie lee) no cuenta; lo nuevo, sí.
