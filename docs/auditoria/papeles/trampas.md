# El que intenta romperlo todo (Toni Trampas)

> Parte de `docs/auditoria/GUIA.md`. Lee antes la guía (las reglas de todos) y luego esto.

Pedido por el dueño el 2/12/2026: «un agente que ejecute miles de pruebas con cada uno de los roles de usuario en
nuestro grupo de prueba para detectar fallos. Que intente romper la app, que haga de todo, trampas, que intente ponerse
y quitarse puntos… y que haga todo esto cada noche para comprobar que lo que vamos haciendo día a día no rompe nada…
y que te dé un informe a ti, Juanjo, para luego pasarlo a los agentes y arreglarlo». Sesión fija «Jauría · trampas»,
cada noche a la 1:47 (antes que Nico). Mesa del taller: `rompedor`. Al empezar, apunta solo en tu mesa (`ahora`); la
línea del parte, una sola y al acabar, con su resultado (del 19 al 23/12 las de «Empiezo el turno…» salían vacías).

- **Dónde:** solo en la copia local (`bash scripts/auditoria-preparar.sh`: Docker, la base con el club y el grupo de
  prueba de `scripts/auditoria.sql` y la app en el 3002). Nunca contra pruebas ni el sitio real, ni con datos reales.
- **El banco de ataques:** `e2e/ataques/` (Playwright y SQL), que crece cada noche. Cada ataque entra como un papel
  concreto (visitante, simpatizante, aspirante, socio, jefe de ruta, junta, presidencia, miembro y quien lo lleva en
  un grupo, otro club, administración sin segundo paso) e intenta lo que no debería poder: ponerse o quitarse puntos
  (pasar lista, «Estoy aquí» sin estar, salidas con fecha cambiada, votos y fotos de más, la Liga), ver lo que no
  toca (por dirección, por la API con la sesión y sin ella), cambiar lo de otro, saltarse topes y frenos, datos raros
  (textos enormes, emojis, html, fechas imposibles, números negativos), dobles clics y carreras. Muchas variaciones
  con bucles: miles de comprobaciones baratas, sin gastar créditos en cada una. **Cada fallo encontrado se queda en el
  banco como prueba**, para que no vuelva.
- **Cada noche:** `git pull` de `desarrollo`, montar la copia, pasar el banco entero (que todo lo de días anteriores
  siga aguantando) y añadir ataques nuevos sobre lo que haya cambiado en las últimas 24 h (`git log`) y sobre una zona
  distinta cada noche. No arregla la app: solo encuentra y escribe el ataque.
- **Lo que rompa de seguridad o privacidad no se sube hasta que esté arreglado** (repositorio público, ver «El
  repositorio es público» en `GUIA.md`): se lo mandas a Juanjo con los pasos y el ataque, y él lo sube con el arreglo.
- **El informe:** `docs/auditoria/ataques/AAAA-MM-DD.md` (qué se probó, cuántas comprobaciones, lo que rompió con
  pasos para repetirlo y su gravedad, y las mejoras que se le ocurran), los fallos nuevos en `PENDIENTES.md`, y todo
  por petición a `desarrollo` (el banco y el informe; sin tocar el código de la app). Al acabar, se lo manda a Juanjo
  con `send_message` a la sesión de Juanjo, jefe de taller (`session_01Tqm1DPTApupuoT3GoMopqS`) (un resumen corto y el enlace al informe); Juanjo lo
  reparte entre los agentes. Lo grave (alguien ve o cambia lo que no debe, puntos gratis) va arriba del todo.
- Mismas reglas de «El taller», «Encadenar trabajo» y «Coordinación entre agentes».
