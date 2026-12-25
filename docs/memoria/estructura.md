# Estructura del código

## Estructura

```
app/
  page.tsx                    Portada de Jauría, de venta (quien ya ha entrado va directo a su club)
  crear/                      «Crea tu club o grupo» (pública, sin cuenta)
  mantenimiento/              «Al ralentí» (modo actualización, cuentavueltas)
  recuperar/, nueva-contrasena/, auth/confirmar/   Recuperar la contraseña por correo
  carne/[token]/              Comprobar un carné escaneando su QR (pública)
  entrar/                     Entrada con email y contraseña
  instalar/                   «Cómo instalarla» (iPhone y Android, y la APK en #apk)
  novedades/                  Novedades por versión (el «changelog»)
  manifest.ts                 Manifest de la web instalable
  concentraciones/            Calendario público de concentraciones y salidas con inscripción, mes a mes
  c/[club]/page.tsx           Web pública del club: portada, noticias públicas, salidas abiertas, «quiero unirme»
  admin/                      Administración de Jauría (solo `private.administradores`): clubes, clubes/nuevo, clubes/[id], usuarios y avisos
  c/[club]/(socios)/          Pantallas privadas (el layout exige sesión y pertenecer al club)
    inicio/                   Próxima salida y últimas noticias
    salidas/, salidas/[id]/   Lista y detalle con «me apunto», quién va, mapa, enlaces para llegar y descarga del GPX
    salidas/[id]/editar/      Editar o cancelar la salida; punto de encuentro en el mapa y ruta (GPX)
    salidas/[id]/ruta.gpx/    Descarga de la ruta en GPX
    socios/, socios/[id]/     Directorio del club y ficha de cada socio (con cambio de rol y baja para la junta)
    perfil/                   Mi perfil: fotos, mote, moto y su tipo, teléfono y contacto de emergencia
    perfil/cuenta/            Tu cuenta: contraseña, descargar tus datos, ayudar a mejorar, dejar el club y borrar la cuenta
    ranking/                  Ranking de asistencia a las salidas
    calendario/               Calendario del club: un mes a la vista con sus salidas
    avisos/                   Lo que hay sin ver (campana) y qué avisos quiere cada uno; avisos/lista la pide cada pantalla
    encuestas/, cuotas/, carne/  Encuestas, cuotas (cuaderno del tesorero) y carné digital con QR
    comercios/, documentos/, resumen/  Comercios amigos, documentos del club (se descargan por documentos/<id>) y resumen del año
    cuentas/                   Cuentas del club para la junta (`components/cuentas.tsx`, `lib/acciones-cuentas.ts`; el justificante por cuentas/<id>)
    salidas/[id]/inscritos/   Inscritos de una salida con inscripción (pagos, camisetas, Excel)
    junta/exportar/           Listados a Excel (socios, cuotas, inscritos)
    salidas/nueva/            Proponer una salida (quien organiza o, en un grupo, cualquiera)
    avisar/                   Avisar de un problema a la administración de Jauría y ver la respuesta
    con-otros-clubes/         Invitaciones de otros clubes («Vamos» / «Esta vez no») y sus salidas para apuntarse de visita
    salidas/[id]/ubicaciones/ De aquí pide la pantalla por dónde va cada uno (ubicación en directo)
    junta/                    Panel: nueva noticia, noticias publicadas, nueva salida, invitar, invitaciones, solicitudes y socios
    junta/web/                Web del club: logo, portada, color, textos y contacto
    junta/noticia/[id]/       Editar o borrar una noticia
    junta/invitacion/[id]/    La invitación lista para pasarla: enlace, WhatsApp, copiar y QR
  c/[club]/unirse/[token]/    Pública: la persona invitada se crea la cuenta y entra en el club
  c/[club]/noticias/[id]/     La noticia completa con sus fotos (pública o de socios, según decida la base de datos)
components/                   ui/ (botón, tarjeta, campos, insignia) y piezas propias (formulario, tarjetas, barra inferior, marca, mapa, editor de ruta, copiar enlace)
lib/
  acciones.ts                 Acciones del servidor (entrar, salir, apuntarse, publicar…)
  sesion.ts                   Usuario, sus clubes y `exigirSocio`
  supabase/                   Clientes de Supabase (servidor, middleware y servicio: este último solo crea cuentas de invitados)
  gpx.ts                      Leer un GPX, aligerarlo, kilómetros, generar GPX y enlaces para llegar
  fotos.ts                    Dirección pública de una imagen y constantes
  fotos-servidor.ts           Reducir (sharp), subir y borrar imágenes del almacén; solo servidor
  formato.ts, errores.ts, tipos.ts
  tarjeta-salida.tsx          La salida como imagen para compartir (1080×1350, ruta en SVG)
  fuentes/                    Barlow en TTF (licencia OFL) para las imágenes generadas
public/                       icono.svg e iconos/ (PNG generados)
supabase/
  config.toml                 Proyecto y puertos propios
  migrations/                 1: tablas, funciones y reglas · 2: RLS y privilegios · 3: invitaciones · 4: fichas de socios · 5: punto de encuentro y ruta · 6: portada del club, fotos de noticias y almacén · 7: «lo he leído» · 8: límites de imágenes · 9: fotos de perfil y de moto · 10: tipos de moto · 11: mote, firmas de noticias y ranking · 12: chat · 13: cartel de la salida · 14: galería de la salida y moto del día · 15: datos prácticos de la salida · 16: ubicación en directo · 17: administración e incidencias · 18: chat de cada salida · 19: la administración puede en todos los clubes · 20: refuerzos de seguridad · 21: segundo paso y registro de la administración, lectura pública justa, carteles · 22: pasar lista · 23: avisos de lo no visto y comentarios en las noticias · 24: grupos y peticiones de alta · 25: encuestas, cuotas y carné · 26: refuerzos de la auditoría · 27: modo actualización («En boxes») · 28: «me interesa» · 29: la manada (puntos) · 30: manada competitiva (tope de km, retos del mes, historial de puntos) · 31: «Estoy aquí», traer a alguien, meta del club y Liga de clubes · 32: refuerzos de la auditoría del 25/11 · 33: salidas oficiales y rutas libres · 34: ajustes de La Manada · 35: repaso general (salidas cerradas, puntos sin trampas, moderación, denuncias, bloqueos, salir del club) · 36: laboratorio de pruebas y puntos a mano · 37: palmarés fijo y rango más alto · 38: fotos en un almacén aparte (tabla `imagenes`) · 39: el plan de cada club (`suscripciones`) · 40: repaso (índices en las claves ajenas y `resultados_encuestas`) · 41: añadir opciones a las encuestas · 42: listado de socios para la junta · 43: comercios amigos · 44: documentos del club · 45: resumen del año · 46: inscripciones a eventos · 47: entrada abierta con enlace · 48: un club que pasa a grupo · 49: mensajes de voz (radio de la ruta) · 50: la web del club a su gusto · 51: puntos solo de quien fue · 52: la radio del grupo en otra app · 53: métricas de uso · 54: salud de los clubes · 55: correos de la app · 56: el plan sigue al tipo (club o grupo) · 57: aviso de salida nueva solo a quien no va · 58: ajustar puntos de La Manada (administración) · 59: historial de puntos completo · 60: registro de lo que la administración cambia dentro de los clubes · 61: la radio del club con BT Talk · 62: quién tiene BT Talk · 63: arreglos de la auditoría de seguridad (rutas de ficheros, laboratorio, miembros, fechas) · 64: la administración no queda frenada por las reglas de la 63 · 65: puntos sin trampa en los grupos (pasar lista y salidas de última hora) · 66: no invitar a quien ya está dentro y direcciones de club reservadas · 67: varias motos por persona · 68: «Mi taller» (cuaderno de mantenimiento y fechas que vencen, privados) · 69: un grupo que pasa a club · 70: la matrícula, reservada · 71: la ruta de los documentos solo la lee el servidor · 72: último acceso para el correo «Lo que se mueve» · 73: puntos sin salida comodín (fecha puesta y quién la creó) · 74: lista de espera, avisos de gente nueva y «Quiero unirme» sin repetidos · 75: inscripción de fuera sin repetir teléfono · 76: un club desactivado lo dice · 77: el simpatizante se inscribe en salidas abiertas · 78: segunda tanda de seguridad y fallos pequeños · 79: «Quiero ser socio» del simpatizante · 80: Mi taller por kilómetros · 81: abrir la ruta en el punto de encuentro, unirse por el camino y lista automática · 82: «Ya estoy en casa», ruta terminada y resumen de la ruta · 83: qué guías ha visto cada uno · 84: responder a un mensaje del chat · 85: quien crea una salida queda apuntado aunque sea solo para otros tipos de moto · 86: logros (números extra y vitrina del perfil) · 87: un club sin cuotas · 88: «Quiero unirme» solo por el servidor, limpieza de solicitudes viejas y el cargo de la junta · 92: el taller de los agentes (administración) · 89: Liga solo con quien organiza, la junta la nombra la presidencia y un solo cupo en las inscripciones · 90: lista de espera también con inscripción · 91: «Estoy aquí» en una salida a la vez · 112: los papeles de la salida (abre, cierra, botiquín, mecánica) · 113: el carné y el teléfono de asistencia en Mi taller  · 114: el freno del chat aguanta mensajes a la vez · 115: avisos con la app cerrada (suscripciones de los móviles y cola de avisos) · 116: las cuentas del club (ingresos, gastos y justificantes; cuotas e inscripciones entran solas) · 117: «Llévate tus datos» (`mis_datos`) · 118: ficha antirrobo y cartel de «moto robada» · 122: peligros en la carretera (avisos de los socios que caducan solos) · 124: no invitar clubes privados a una salida · 123: ubicación con el móvil bloqueado (pase de la app de Android) · 121: salidas entre clubes (invitaciones y gente de visita, en `private`) · 119: libro de socios (lo lleva la base de datos) y libro de actas · 120: la ruta del justificante, con su forma exacta · 93: tope diario de puntos · 94: la junta retira la foto de cualquier moto · 95: la plantilla del taller (contratar y despedir agentes) · 96: la de publicar (Puri Publica, diez mesas) · 97: cómo te nombramos (masculino o femenino) · 98: tu club y toda Jauría · 99: la clasificación de toda Jauría, más difícil de falsear · 100: el carné del QR en femenino · 101: «cuándo salimos» en la web pública · 102: club privado · 104: la undécima mesa del taller · 105: la clasificación de toda Jauría no nombra los clubes privados · 106: los retos del mes, en su mes · 107: topes que aguantan peticiones a la vez · 108: reacciones del chat y canal de «está escribiendo» · 109: paradas de la salida (desayuno, café, repostaje, comida) · 110: la ficha de cada persona en la administración · 111: la administración entra en los clubes desactivados · 112: los papeles de la salida (abre, cierra, botiquín, mecánica) · 113: el carné y el teléfono de asistencia en Mi taller · 93: tope diario de puntos en las salidas sin quien organiza · 155: «Usamos nuestros intercomunicadores» en Hablar en ruta · 157: votar en una encuesta de uno en uno · 158: verificación en dos pasos para todos (`pgrst.db_pre_request`, JAU157) · 160: el código del móvil no se pide al entrar con Google (`private.entro_con_google`) · 161: el muro de pegatinas (`pegatinas`, JAU158) · 162: las paradas de siempre del club (`paradas_del_club`) · 163: los papeles de la moto en Mi taller (`taller_papeles`, `quitar_papel`) · 164: «Guardar para hacerla» (`rutas_guardadas`, JAU159) · 165: aviso de salida cambiada (`salidas.cambiada_en`) y anular una invitación devuelve la solicitud · 166: ¿tengo contraseña? (`tengo_contrasena`, para quien entró solo con Google)  · 167: el alta con Google queda sin contraseña (`quitar_contrasena_de_alta`, solo el servidor) · 168: el enlace de entrada caduca a los 90 días y la vigilancia de la administración (`admin_vigilancia`) · 169: repaso de auditoría (permisos, avisos y Ranking en plpgsql, borrar la cuenta con cosas subidas, plazas, `pagos_sin_cuenta`, `telefonos_de_salida`, `nevera_saldar` con `p_hasta`) · 170: peticiones de alta repetidas se cierran solas (`private.cerrar_peticiones_repetidas`, `admin_cerrar_repetidas`) y el registro dice quién pidió el alta al momento · 171: «Llévate tus datos» completo (`mis_datos` nueva sobre `private.mis_datos_de_antes`) · 172: qué te espera dentro (`que_te_espera`), veces que se abre el enlace (`enlace_entrada_aperturas`) y clubes sin nadie al mando (`admin_clubes_sin_nadie`); la app, despierta de día (`private.despertar_app`) · 173: segunda auditoría (cuentas por año, `miembros.vuelta_en`, `private.plan_que_toca`, mes de prueba al pasar de grupo a club, plazas y bajas, pases de la app solo si han dado señal) · 174: el punto de encuentro que falta lo pone quien creó la salida al llegar (`estoy_aqui`) · 175: «Voy» en una salida abierta desde otro club (`private.salida_para_todos`) · 176: el tope de 12 fotos por persona y salida, con candado (`private.salida_fotos_reglas`), y los de `imagenes` (`private.imagenes_candado`, cuentas `volatile`; la galería, igual para la junta) · 177: el aviso «Así ha quedado <año>» del 1 al 14 de enero (`private.aviso_del_anio`, `hay_resumen`, tarea `jauria-resumen-del-anio`) · 178: avisos `abrir` y `llegar` (`private.avisos_de_la_hora`, tarea `jauria-abrir-la-ruta`, `private.empujar_ruta_abierta`) · 179: recuperar una salida que se canceló sola (`recuperar_salida`, `salidas.recuperada_en`; nunca cuenta en `private.salida_cuenta`)
  seed.sql                    Datos de ejemplo (ficticios)
  tests/                      Pruebas pgTAP
e2e/                          Prueba de recorrido (Playwright); `e2e/datos/dgt/` lleva XML de muestra de la DGT (`JAURIA_DGT_FICHEROS`)
.claude/launch.json           Para abrir la app en el visor de Claude
.claude/skills/, agents/       Habilidades propias (cerrar-tanda, publicar, auditar, clubes) y de fuera; el subagente `revisor`
.claude/rules/, hooks/        Reglas que se cargan al tocar cada zona; la guardia
movil/android/                APK de Android fuera de Google Play (TWA que abre pruebas); se monta en .github/workflows/apk.yml (docs/APK.md)
public/descargas/jauria.apk   La APK que se descarga; public/.well-known/assetlinks.json, su huella
```

## Usuarios de ejemplo (solo local, contraseña `Jauria-local-2026`)

`presidente@demo.test` (Ramón, presidente) · `junta@demo.test` (Lucía) · `tesorero@demo.test` (Andrés) ·
`ruta@demo.test`, `ruta2@demo.test` (jefes de ruta) · `socio@demo.test`…`socio4@demo.test` (Elena, Javi, Nuria, Toni) ·
`aspirante@demo.test`, `aspirante2@demo.test` · `simpatizante@demo.test` (Pepe) · segundo club: `presidente@norte.test`,
`socio@norte.test`, `socio2@norte.test` · `admin@jauria.test` (administración; pide código del móvil).
Clubes: `demo` (Motoclub Viento Sur) y `ejemplo-norte` (Moto Club Cabo Mayor). `socio4@demo.test` es de la prueba de
recorrido: no apuntarlo a nada en el seed. Las pruebas cuentan filas del seed: si cambia, revisarlas.
