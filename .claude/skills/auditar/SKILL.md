---
name: auditar
description: Prueba Jauría a fondo en la copia local como lo haría gente real, intenta romperla y arregla lo pequeño. Úsala para la auditoría de cada noche y la del domingo, y cuando el dueño pida «audita», «repasa la app», «busca fallos», «sigue mejorando» o «intenta romperla». Deja informe, pendientes al día y una petición.
---

# Auditar y mejorar

Todo se hace en la copia local. Nunca en el sitio real ni con los datos de pruebas (allí, solo leer).

**Lee solo lo que toque:** [personas y bloques](referencias/personas-y-bloques.md) (quién usa la app y qué se mira cada
día) y [ataques](referencias/ataques.md) (cómo se intenta romper).

## Pasos

1. **Situarse.** `docs/auditoria/PENDIENTES.md`, el último informe de `docs/auditoria/diaria/` y las peticiones
   abiertas. No repetir lo apuntado: mirar si sigue pasando. No tocar lo que ya lleve otra petición.
2. **Preparar.** `bash scripts/auditoria-preparar.sh` (`--seguir` si se cayó a medias).
3. **Pasar el banco de ataques:** `npm run -s test:ataques -- --reporter=line`. Lo de días anteriores tiene que aguantar.
4. **Mirar lo nuevo** desde el último informe (`git log --since`), toque el bloque que toque, y añadir ataques sobre ello.
5. **El bloque del día**, actuando como las personas. Si no cabe, primero lo que más usa la gente; apuntar lo que quedó.
6. **Errores de verdad:** los de `public.metricas` (`tipo='error'`) de las últimas 24 horas en pruebas, solo lectura.
7. **Arreglar** hasta tres fallos claros y pequeños, cada uno con su prueba. Uno grave de privacidad o de pérdida de datos
   se arregla aunque sea grande, y va arriba del informe.
8. **Una mejora** (abajo), salvo que un fallo grave se lleve la noche.
9. **Informe**, `PENDIENTES.md` y habilidad `cerrar-tanda`.

## Antes de arreglar algo

- Escribir en tres líneas qué se va a hacer, cómo se sabrá que salió bien y qué podría romper. Si no sale la tercera, leer
  más código.
- Buscar la causa y repetir el fallo antes de tocar. Un parche que tapa el síntoma no vale.

## La mejora

Una sola, la que más note quien usa la app y mejor encaje con `docs/PLAN.md` (clubes activos para mayo de 2027). Mejor algo
que se ve y se toca que algo invisible. De dónde sacarla, en este orden:

1. Un leve o una mejora de `PENDIENTES.md`.
2. El primer trozo útil de algo grande de ahí o de `docs/memoria/lo-que-pide-la-gente.md`; apuntar qué trozo queda.
3. Lo último publicado, visto a 375 px en claro y oscuro: quitar una aspereza.
4. Una prueba que falte de lo último publicado.

«Lo que queda es grande» no es motivo para no hacer nada. Si ninguna da nada, se dice qué se miró, sin adornarlo.

## Lo que se propone y no se hace

Qué puede cada rol, cómo se ganan puntos, precios, dinero, sitio real y rediseños enteros: a «Mejoras propuestas», con su
porqué, o a «Para el dueño» si depende de una cuenta, clave o pago.

## El informe

`docs/auditoria/diaria/AAAA-MM-DD.md`, en español llano (lo lee el dueño):

- **En una frase**, cómo está. **La mejora de hoy**: para quién, enlace de pruebas y captura a 375 px.
- **Lo que funciona bien**, concreto.
- **Errores**: quién, pasos, qué esperaba, qué pasó y gravedad: **grave** (pierde datos, enseña lo que no debe o impide usar
  algo), **media** (estorba), **leve** (detalle).
- **Ataques**: cuántos, zona nueva y qué cayó.
- **Mejoras propuestas**, por lo que más ayude a que los clubes usen la app y quieran pagarla.
- **Arreglado** y **sin mirar**.

Los domingos, además, `docs/auditoria/semanal/AAAA-MM-DD.md`, una página: nota de la semana, los tres problemas que más
daño hacen, las tres mejoras de más valor, lo arreglado y lo de la semana siguiente.

**El repositorio es público:** un agujero sin arreglar no se escribe en el informe, los pendientes, el commit ni la
petición. Se le cuenta al dueño en la respuesta, y se detalla junto con su arreglo.
