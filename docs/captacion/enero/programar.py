# Programa en la página de Facebook las publicaciones de enero y febrero que no cabían (Facebook solo deja 30 días vista).
# Uso, desde esta carpeta y con la clave de la página en los secretos de red: python3 programar.py
import json,subprocess,datetime as dt,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
U="👉 https://pruebas.jauria.club"
P=[
(10,"2027-01-04 18:30","En la salida siempre hay uno que pregunta «¿dónde estáis?». 📍\n\nCon el directo de Jauría, cada uno comparte su ubicación solo mientras dura la ruta y todos veis en el mapa dónde va cada moto. Al terminar se borra.\n\nPruébalo con tu club o grupo "+U),
(11,"2027-01-07 18:30","«¿Dónde desayunamos el domingo?» y cien mensajes después, sin decidir. ☕\n\nEn Jauría lo votáis en un minuto: un voto cada uno y el resultado a la vista de todos.\n\n"+U),
(12,"2027-01-09 09:00","¿Te apetece rodar con gente nueva? 🏍️\n\nEn Rutas abiertas de Jauría están las salidas que otros clubes y grupos abren a todo el mundo. Eliges provincia y tipo de moto, y te apuntas.\n\n"+U),
(13,"2027-01-11 18:30","Nadie se queda atrás. 🐺\n\nEn Jauría ves quién ha llegado al punto de encuentro, quién viene de camino y a quién hay que llamar, de un vistazo y sin ir preguntando uno por uno.\n\n"+U),
(14,"2027-01-13 18:30","Con guantes, en el arcén y con prisa: así se usa el móvil en ruta. 🧤\n\nPor eso Jauría tiene un modo en ruta con botones gordos: pedir parada, llamar al que guía o avisar de que tienes un problema.\n\n"+U),
(15,"2027-01-16 09:00","Gravilla en la curva, obras, una mancha de aceite… ⚠️\n\nEn Jauría lo marcas en el mapa y lo ve todo tu club. Se quita solo pasado el tiempo que elijas.\n\n"+U),
(16,"2027-01-18 18:30","¿Quieres entrar en un club y no sabes a quién preguntar? 🙋\n\nCada club de Jauría tiene su web, con sus salidas abiertas y un botón de «Quiero unirme». La junta lo ve al momento.\n\n"+U),
(17,"2027-01-20 18:30","Hablar en ruta sin tocar el móvil. 🎙️\n\nConectas el móvil al intercomunicador, mantienes pulsado para hablar y el grupo te escucha, como un walkie.\n\n"+U),
(18,"2027-01-23 09:00","¿Cuántos kilómetros hicisteis juntos el año pasado? 📊\n\nJauría hace el resumen del año de tu club solo: salidas, kilómetros, quién fue más veces… Para presumir en la cena del club.\n\n"+U),
(19,"2027-01-25 18:30","Para la junta del club. 📋\n\nQuién quiere entrar, la web del club, noticias, salidas e invitaciones: todo en un sitio, sin libretas ni hojas sueltas.\n\n"+U),
(20,"2027-01-27 18:30","Sin perderte nada entre mensajes. 🔔\n\nEn Jauría tienes los avisos del club en un solo sitio: salidas nuevas, noticias y quién quiere entrar, desde la última vez que miraste.\n\n"+U),
(21,"2027-01-30 09:00","Quedan tres meses gratis. 🐺\n\nJauría es gratis para todos los clubes y grupos hasta mayo de 2027. Crea el tuyo en un minuto, invita a tu gente y dime qué le falta.\n\n"+U),
(22,"2027-02-01 18:30","Obras, cortes y gravilla: mejor saberlo antes de salir que encontrárselo en la curva. 🚧\n\nEn Jauría, la ficha de cada salida te enseña en el mapa los peligros que ha avisado tu gente cerca de la ruta.\n\n"+U),
(23,"2027-02-03 18:30","«¿Hay alguien en el local?» 🏠\n\nEn Jauría, quien abre la sede lo pulsa en el móvil y todo el club sabe que está abierta y quién hay dentro. Si se os olvida cerrarla, se cierra sola.\n\n"+U),
(24,"2027-02-06 09:00","Cada ruta suma. 🏅\n\nEn Jauría ganas logros por salidas, kilómetros y madrugones, y eliges tres para tu vitrina. A ver quién completa la colección.\n\n"+U),
(25,"2027-02-08 18:30","Tu gente, cada uno con su moto. 🏍️\n\nEn Jauría ves quién es de la junta, quién guía las rutas y qué moto lleva cada uno, sin tener que preguntarlo otra vez.\n\n"+U),
(26,"2027-02-10 18:30","Adiós a la libreta de las cuotas. 📒\n\nEn Jauría tocas a cada uno cuando paga y ves lo recaudado. Al que falte se lo recuerdas con un WhatsApp ya escrito.\n\n"+U),
]
# Solo las que caben en los 30 días de Facebook y aún no están programadas a esa hora. Se puede lanzar las veces que haga falta.
r=subprocess.run(["curl","-s","-H","Authorization: Bearer x","https://graph.facebook.com/v21.0/me/scheduled_posts?fields=scheduled_publish_time&limit=100"],capture_output=True,text=True)
ya={x["scheduled_publish_time"] for x in json.loads(r.stdout).get("data",[])}
ahora=dt.datetime.now(dt.timezone.utc).timestamp()
for n,t,cap in [p for p in P if p[0]>=14]:
  ts=int(dt.datetime.strptime(t,"%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc).timestamp())
  if ts in ya or ts<ahora+900 or ts>ahora+29.5*86400:
    print(n,t,"se salta (ya está, ya pasó o aún no cabe)"); continue
  r=subprocess.run(["curl","-s","-H","Authorization: Bearer x","-F",f"source=@post{n}.jpg","--form-string",f"caption={cap}","-F","published=false","-F",f"scheduled_publish_time={ts}","https://graph.facebook.com/v21.0/me/photos"],capture_output=True,text=True)
  print(n,t,r.stdout)
