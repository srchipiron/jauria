# La mejora de los agentes

El cuaderno de Remedios Mejora (ver `GUIA.md` → «La que mejora a los agentes»). Cada visita: fecha, qué vio, qué cambió
y con qué señal se sabrá si sirvió. La visita siguiente empieza mirando esas señales.

## 3/12/2026 · punto de partida (lo deja Juanjo)

Lo que ya se cambió el mismo día, antes de que llegara Remedios:
- **Memoria compartida** (`LECCIONES.md`) y «Pensar mejor» en la guía. Señal: errores que se repiten de una semana a otra (los de `LECCIONES.md` no deberían volver).
- **Solo publica Puri.** Señal: choques de número de versión o de migración (el 2/12 hubo 4 peticiones con la 0.62.5 y 2 con la migración 094). Objetivo: 0.
- **«Falló» solo si falló.** Señal: líneas en rojo del parte que en realidad estaban bien. Objetivo: 0.

Para mirar en la primera visita: si la prueba de fechas (retos del mes) vuelve a dar guerra a fin de mes; si Toñi pasa
días enteros descansando por créditos (¿sobran turnos?); si alguna sesión fija no hace nada al dispararse.

## 3/12/2026 · primera visita de Remedios (encargo del dueño a través de Juanjo)

Qué vi (parte del taller de 3 días, tareas programadas, peticiones #30-#70):
- **Los encargos de las tareas programadas contradicen la guía.** El de Toñi le da la mesa `ayudantes` (la guía dice
  `dia`), y por eso apunta a veces en una mesa y a veces en otra; los de la auditoría nocturna, la del domingo, Toñi y
  Vicenta dicen «júntala», cuando desde el 3/12 solo junta Puri; casi todos traen `taller_apuntar` sin el resultado.
- **El parte va sin resultado:** 7 de 9 líneas de los últimos 3 días tienen `resultado` vacío (Juanjo lo escribe
  dentro del texto). El dueño no ve «bien» ni «falló».
- **Choques de números:** el 2/12, cuatro peticiones con la 0.62.5 y dos con la migración 094. Hoy solo hay una
  petición abierta (#70) y no choca.
- Toñi descansó por créditos en 3 de sus 4 últimos turnos (con `allowed_warning`). Vale como está: es la reserva del
  dueño. Lo vuelvo a mirar el sábado.
- Lo de «lanzar ahora» sin repositorio ya está en la petición #70; no lo repito.

Qué cambié (tres cosas):
1. **Guía → Coordinación: «si tu encargo dice otra cosa que la guía, manda la guía»**, con los tres choques conocidos
   a la vista. Señal: líneas de Toñi en la mesa `ayudantes` y peticiones juntadas por alguien que no es Puri (ni Juanjo
   por urgencia). Hoy: Toñi en dos mesas, y varios agentes juntaban. Objetivo: 0.
   Además, a Juanjo le pido que ponga al día el texto de esas tareas (cambiarlas no es cosa mía).
2. **`scripts/numeros-libres.mjs`**: dice la versión y la migración libres mirando `desarrollo` y las peticiones
   abiertas; la guía y `LECCIONES.md` mandan usarlo. Señal: choques de versión o migración al juntar (2/12: 6).
   Objetivo: 0.
3. **El resultado, siempre** (guía → El taller y `LECCIONES.md`). Señal: líneas del parte sin `resultado`
   (3/12: 7 de 9). Objetivo: menos de 1 de cada 10.

Para mirar el sábado: esas tres señales; si Toñi sigue sin poder trabajar casi nunca (¿sobran turnos?); si la prueba de
fechas (retos del mes) da guerra a fin de mes.
