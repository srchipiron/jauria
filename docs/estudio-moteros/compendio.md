# Qué necesitan hoy los moteros: compendio de cinco estudios

5/12/2026. Junta los estudios de Claude, Gemini, Perplexity, Perplexity con Nemotron y ChatGPT, hechos con el mismo encargo
(`encargo.md`). Cada estudio, resumido, está en esta carpeta.
Al lado de cada cosa: cuántos de los cinco la dicen (**5/5**, **3/5**…) y si Jauría ya lo tiene, comprobado en el código.

## En una frase

Los cinco coinciden: Jauría no debe ser otro navegador ni otra red social. Debe ser **lo que organiza al club y cuida al
grupo en la carretera**, pagado por el club y sin suscripción por persona. La rival de verdad es WhatsApp, que usa el
95 % de la gente (CNMC, 2.º trimestre de 2026). No hay que pedir que lo dejen: hay que servirse de él para entrar.

## 1. Lo que dicen todos

| Necesidad | Cuántos | ¿Jauría? |
|---|---|---|
| Que nadie se quede atrás: quién abre, quién cierra (escoba), reagruparse | 5/5 | **Sí desde la 0.64.10** (papeles de la salida). Falta el aviso de rezagado. |
| La información de la salida perdida entre cientos de mensajes de WhatsApp | 5/5 | Sí: ficha de la salida, noticias con «lo he leído», avisos. |
| Hartazgo de suscripciones por persona (30–60 € al año cada app) | 5/5 | Sí: la paga el club; nada por persona. |
| ITV, seguro y carné caducados | 5/5 | **ITV y seguro, sí** (Mi taller, desde la migración 68). **El carné, no.** |
| Pedir ayuda si hay una caída o una avería | 5/5 | Sí: «Tengo un problema en ruta» (ubicación, WhatsApp, 112). |
| No detectar caídas solo con el móvil (falsas alarmas, falsa seguridad) | 5/5 | No se hace, y no se hará en la web. |
| Junta cuadrando Bizums, listas y Excel | 4/5 | Sí: cuotas, inscripciones con pago y las cuentas del club con sus tickets (v0.66.0), todo a Excel. |
| Ruta sin cobertura | 4/5 | No. |
| Lluvia, viento y tiempo en la ruta | 4/5 | Sí: el tiempo por tramos y horas de paso. Falta el aviso de la víspera si cambia. |
| Ritmos distintos y no presionar a nadie | 4/5 | En parte: hay dificultad de la salida (fácil, media, exigente). |
| Robos de motos | 4/5 | Sí: ficha antirrobo y cartel de «moto robada» para compartir (v0.68.0). |
| Lista de comprobación antes de salir | 3/5 | No. |
| Asfalto, gravilla, obras y tramos peligrosos | 3/5 | No. |
| No perder los datos si la app cierra (EatSleepRIDE cerró el 27/9/2024) | 3/5 | Sí: la junta exporta a Excel y cada persona descarga lo suyo desde «Perfil» (v0.67.0). |

## 2. Lo que Jauría ya tiene y algún estudio pedía como nuevo

Hay que **contarlo mejor** en la portada y en las guías, porque quien la mira de fuera no lo ve:
- avisos de ITV y seguro (Mi taller);
- «Tengo un problema en ruta» y «Pedir parada»;
- modo en ruta con botones grandes, para usar con guantes;
- «Cómo llegar» con Google Maps o Waze;
- calendario para el móvil (archivo `.ics` en cada salida);
- exportar a Excel para la junta y resumen del año para la asamblea;
- directorio de clubes por provincia (`/clubes`);
- radio del grupo enlazada a otra app;
- tarjeta para compartir la salida por WhatsApp, que se ve sin instalar nada.

## 3. Cifras: cuáles valen y cuáles hay que mirar

| Dato | Fuente | Estado |
|---|---|---|
| 82 % de las motos sin seguro de robo | Línea Directa, 1/4/2025 | Vale (ChatGPT da la fuente; Nemotron la daba floja) |
| De 3.778 motos en siniestros graves o mortales de 2024, 325 con la ITV caducada y 124 con el seguro caducado | DGT, publicado en 2026 | Vale (una sola fuente) |
| Solo el 15 % ve bien el asfalto; el 92 % pide más guardarraíles protegidos (2.384 personas) | motos.net y ANESDOR, 2024 | Vale |
| El 73 % usa la moto para ocio y turismo | ANESDOR, 2024 | Vale |
| WhatsApp 95,3 %, Instagram 25,2 %, Telegram 16,8 % | CNMC, 2.º trimestre de 2026 | Vale (no es solo de moteros) |
| Fallecidos en moto: 304 en interurbanas y 232 de ellos en convencionales (2025, a 24 h); 288 y 217 (Perplexity); 286 en 2024 (Nemotron); 443 en total (Perplexity) | DGT | **Por comprobar.** Desde aquí no se abre dgt.es. El balance de 2025 da 1.119 fallecidos en interurbanas en total. Hasta mirarlo, no usar ninguna en la portada ni en las novedades. |
| Unas 22 motos robadas al día | Blog de una tienda, 2025 | Floja |

## 4. Competencia y precio

- Navegadores, precio por persona al año: Revva 24,90 €; Kurviger Tourer+ 29,99 €; REVER 29,99 €; Liberty Rider 48 €;
  Scenic 59,90 €; Calimoto 59,99 €; Cardo 59,99 €. Ninguno lleva un club.
- **Two Wheels Collective** es lo más parecido en gestión de club. Es gratis hasta 10 personas y 3 salidas; cobra 200 € al año hasta 30 socios y 450 € hasta 100.
  Es la mejor referencia para la cuota de Jauría (`lib/planes.ts`).
- **MOTOCLUBes** (española) es lo más parecido durante la salida: directo, radio y comercios. Desde noviembre de 2026 cobra por cada salida en grupo.
- Clubsi (asociaciones en general) cuesta desde 19,99 € al mes. Spond, SportEasy y otras apps de clubes deportivos no sirven para rutas.
- Argumento para las juntas: la Ley Orgánica 1/2002 de asociaciones (art. 14) obliga a llevar relación de socios,
  contabilidad y libro de actas.

## 5. Qué hacemos, por orden

Criterio: lo que más piden, lo que más ayuda en la carretera y lo que justifica la cuota de mayo de 2027, empezando por
lo de poco trabajo. Nada cuesta dinero mantenerlo.

**Ya (poco trabajo):**
1. ~~**Carné de conducir en Mi taller**: añadir «carné» a las fechas que vencen (hoy: ITV, seguro, revisión e impuesto).~~ Hecho en v0.64.
2. ~~**Lista de comprobación antes de salir**: neumáticos, luces, gasolina, papeles y móvil cargado. Sale en la salida el día antes y el mismo día, y se marca en el móvil.~~ Hecho en v0.64.
3. ~~**Aviso de la víspera si cambia el tiempo** (lluvia o viento en la ruta), solo a los apuntados.~~ Hecho en v0.64.
4. ~~**Teléfono de asistencia en carretera de la aseguradora** en Mi taller, con un botón para llamar desde «Tengo un problema en ruta».~~ Hecho en v0.64.

**Después (trabajo medio, lo que más diferencia):**
5. ~~**Panel del jefe de ruta**: quién va, quién abre y quién cierra, quién no ha llegado al punto de encuentro, quién está en gris en el directo y quién no ha dicho «ya estoy en casa». Todo en una pantalla.~~ Hecho en v0.64.
6. ~~**Aviso de rezagado**: si alguien queda lejos del grupo o lleva un rato sin mandar su posición, avisa al que cierra y al jefe de ruta.~~ Hecho en v0.64.
7. ~~**Ruta guardada para ir sin cobertura**: ficha, paradas y teléfonos guardados en el móvil.~~ Hecho en v0.64.
8. ~~**Cuentas del club**: ingresos, gastos y justificantes, con la exportación que ya existe.~~ Hecho en v0.66.0.
9. ~~**Que cada persona se lleve sus datos** (Mi taller, salidas, puntos), para que no le pase lo de EatSleepRIDE.~~ Hecho en v0.67.0.

**Más adelante (mucho trabajo o hay que pensarlo bien):**
10. ~~Avisos de gravilla y obras puestos por los socios, que caducan solos (24–72 h). Necesitan moderación.~~ Hecho en v0.71.0.
11. ~~Cortes y obras oficiales en la ruta con los datos gratuitos de la DGT (nap.dgt.es).~~ Hecho en v0.72.1.
12. ~~Ficha antirrobo (bastidor, fotos) y un cartel de «moto robada» para compartir.~~ Hecho en v0.68.0.
13. ~~Libro de actas y de socios para clubes que son asociación.~~ Hecho en v0.69.0.
14. ~~Salidas entre clubes y calendario de concentraciones.~~ Hecho en v0.70.0.

## 6. Lo que no hay que hacer (lo dicen casi todos)

- Un navegador propio o meterse en CarPlay: ya está Kurviger.
- Detectar caídas desde la web: no funciona con la pantalla bloqueada y da falsa seguridad.
- Avisar de radares o controles: puede costar una multa.
- Rankings de velocidad, inclinación o km extremos: animan a correr. El ranking de Jauría premia ir, no correr; así debe seguir.
- Ubicación pública o fuera de las salidas.
- Guardar datos médicos o el DNI sin necesidad (RGPD).
- Una red social abierta para buscar compañeros.
- Copiar todo WhatsApp.
- Depender de planes gratuitos de otros que pueden cambiar.

## 7. Lo que nadie ha podido saber

- Cuántos motoclubes hay en España.
- Cuántos accidentes pasan en grupo frente a ir solo.
- Si los clubes pagarían la cuota y cuánto.
- Cuántas horas de papeleo dedica una junta.

Dos estudios proponen **preguntar a 5–20 presidentes** antes de cobrar, y medir:
- el tiempo que ahorra la junta;
- cuántos socios la usan;
- cuántas salidas se llevan enteras en Jauría;
- si pagarían.

Los dos clubes de pruebas son el punto de partida.

**Aviso técnico (ChatGPT):** con el móvil bloqueado, el navegador puede dejar de mandar la posición. El directo ya pinta
en gris a quien lleva un rato sin señal, y el modo en ruta mantiene la pantalla encendida. Aun así, hay que probarlo en
una salida de verdad, con otro navegador GPS delante.
