import type { AjustesManada } from "@/lib/manada";

// Preguntas frecuentes de la ayuda. El buscador mira la pregunta, la respuesta y las palabras clave.
// `donde` es la pantalla a la que lleva: relativa al club (sin `/c/<club>`), salvo que lleve `fuera`.
// Lo que vale cada cosa en el ranking no se escribe a mano: va entre llaves (`{salida}`, `{rangos}`…) y lo rellena
// `preguntasConAjustes` con los ajustes que tenga puestos la administración (`ajustes_manada`).

export type Pregunta = {
  pregunta: string;
  /** La pregunta tal como está en `TEMAS_DE_AYUDA`, si se enseña dicha de otra forma (en un grupo): para su tema. */
  clave?: string;
  respuesta: string;
  palabras?: string;
  donde?: { texto: string; ruta: string; fuera?: boolean };
};

export const PREGUNTAS: Pregunta[] = [
  {
    pregunta: "¿Cómo pongo la web del club paso a paso?",
    respuesta:
      "En «Junta» → «Web del club» (o desde «Pon en marcha tu club», en el inicio), arriba elige «Paso a paso». Te pregunta una cosa cada vez: el logo (de él sale el color) y la foto de portada, quiénes sois (nombre, lema y el texto de «Quiénes somos»), dónde os juntáis (con su punto en el mapa), cómo os escriben (email, teléfono y redes) y lo demás (si sois club o grupo, si es privado, el botón grande y lo del ranking). Lo que no tengas, «Siguiente» y lo dejas. Al final, «Guardar la web del club» lo guarda todo junto. Si prefieres verlo todo, «Todo en una pantalla»: puedes cambiar a mitad sin perder lo escrito, y el móvil se acuerda de cuál elegiste.",
    palabras: "web club paso a paso logo foto portada color lema quienes somos sede contacto redes rellenar asistente una pantalla",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web?modo=pasos" },
  },
  {
    pregunta: "¿Puedo repetir una ruta que ya hicimos otra vez?",
    respuesta:
      "Sí. Al crear o editar la salida, en el mapa, elige «La ruta» y toca «Una de antes»: salen las últimas rutas distintas que ha hecho el club, con sus km y el día de la última vez. Toca una y pasa a ser la ruta de esta salida, igual que si subieras su GPX; si aún no habías marcado el punto de encuentro, se pone donde empieza. Puedes cambiarla después por otra, dibujarla o quitarla. Y si quieres repetir la salida entera, entra en la que ya hicisteis y toca «Repetirla otro día»: se abre una nueva con el punto de encuentro, la ruta, las paradas, las plazas y los detalles ya puestos; solo eliges el día. En la de antes sale «¡La vuelven a hacer!» con el día de la nueva.",
    palabras: "repetir ruta anterior antes otra vez misma de siempre reutilizar copiar duplicar salida entera cada año gpx crear salida",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "No sabemos por dónde ir: ¿Jauría nos propone una ruta?",
    respuesta:
      "Sí. Al crear o editar la salida, en el mapa, elige «La ruta» y toca «Proponme una». Di cuántos kilómetros queréis hacer y hacia dónde (o «Hacia donde sea») y pulsa «Proponme una vuelta»: en unos segundos sale una que empieza y acaba donde quedáis, pasando por pueblos y sin autovías (si no queda otra, pisa un trozo y lo dice). Con «Proponme otra» sale una distinta, y si algo no te cuadra arrastras sus marcas o tocas el mapa. Los kilómetros son aproximados. Míratela antes de salir: Jauría no sabe si una carretera está cortada o en mal estado.",
    palabras: "proponer ruta circular vuelta sorpresa por donde ir idea kilometros norte sur este oeste sin saber generar",
    donde: { texto: "Ir a Salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Puedo buscar una ruta sin montar una salida, o pasársela a un amigo que no está en Jauría?",
    respuesta:
      "Sí. En «Rutas abiertas» toca «¿Por dónde vamos? Te propongo una ruta»: no hace falta cuenta. Di de dónde sales, cuántos kilómetros y hacia dónde, y «Usar esta ruta». Desde ahí te la descargas en GPX, la abres en Google Maps o pasas el enlace, que abre la misma ruta. Con «Desde donde estoy», la salida se redondea a un kilómetro, para que el enlace no diga dónde vives. Si luego creas una salida con ese mismo móvil, en «La ruta» te sale para ponerla de un toque.",
    palabras: "ruta cerca de mi pueblo sin cuenta compartir enlace whatsapp gpx amigo propuesta google maps",
    donde: { texto: "Buscar una ruta", ruta: "/rutas/cerca-de-ti", fuera: true },
  },
  {
    pregunta: "¿Cómo sabe Jauría si una ruta tiene muchas curvas?",
    respuesta:
      "Por la forma del trazado: cuenta lo que gira en cada kilómetro. Con eso dice si tiene pocas, algunas, bastantes, muchas o muchísimas curvas y, si hay un trozo que destaca, en qué kilómetros está. Sale en «Cómo es la ruta», dentro de la salida, si la ruta mide más de 5 km. No dice nada del asfalto ni del tráfico.",
    palabras: "curvas revirada carretera puerto cuantas curvas tiene la ruta divertida",
    donde: { texto: "Ir a Salidas", ruta: "/salidas" },
  },
  {
    pregunta: "No tengo la ruta en GPX: ¿puedo dibujarla en el mapa?",
    respuesta:
      "Sí. Al crear o editar la salida, en el mapa, elige «La ruta» (en «Prepara la salida», en el paso de la ruta, ya está elegida). Sale de donde quedáis: ve tocando los sitios por donde vais a pasar, en orden: la línea va sola por las carreteras y abajo salen los km. Si se va por una carretera que no es, toca un punto en la buena o arrastra una marca; con «Sin autovías» busca otras carreteras; «Quitar el último» deshace el último toque y «Volver a la salida» la cierra en redondo (si después tocas otro sitio, se mete por el medio). No hay que confirmar nada: lo que ves es lo que se guarda con la salida. Si alguna vez no puede seguir las carreteras, la une en línea recta y te avisa.",
    palabras: "sin autovias evitar autopista autovia nacional dibujar ruta mapa tocar sin gpx trazar carretera camino pasos marcas km redondo circular crear salida",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Qué son los cartelitos de colores y las sombras del mapa?",
    respuesta:
      "Los cartelitos son el número de cada carretera, con el color de su señal: azul las autovías y autopistas (A-7, AP-7), rojo las nacionales (N-340) y blanco las demás (A-348, AL-3301). Las sombras son el relieve, para ver de un vistazo las sierras y los puertos. Al acercarte salen también las gasolineras y los miradores, con un punto naranja y su nombre. Con el botón del cuadrito con montañas cambias el mapa por la foto aérea (satélite) y, con el mismo botón, vuelves al mapa.",
    palabras: "mapa carretera numero cartel señal autovia nacional relieve montaña sierra puerto sombra gasolinera gasolina repostar mirador satelite foto aerea",
  },
  {
    pregunta: "Me ha llegado «Falta el punto en el mapa»: ¿qué hago?",
    respuesta:
      "Llevas una salida que aún no tiene el punto de encuentro en el mapa, y con él los demás saben llegar. Abre la salida y, en «Prepara la salida», toca el mapa donde quedáis (o elige uno de los sitios de siempre; si estás allí, «Mi posición» lo pone donde estás). En cuanto lo pones, el aviso se va. Si no te da tiempo, no pasa nada: el día de la salida, al llegar, pulsa «Estoy aquí» y ese sitio queda como punto de encuentro. Los demás podrán pulsarlo después de ti.",
    palabras: "punto mapa encuentro falta aviso correo cancela sola abrir ruta salida",
  },
  {
    pregunta: "Era simpatizante y me han hecho socio: ¿cómo me entero?",
    respuesta:
      "Te sale en la campana «Ya eres de pleno derecho» y, si tienes puestos los avisos en el móvil, te llega también ahí. Además te mandamos un correo (salvo que hayas quitado los correos del club). Desde ese momento puedes apuntarte a las salidas y ver todo lo de dentro. El aviso se va al abrir el inicio.",
    palabras: "simpatizante aspirante socio pasar hacer socio aviso campana correo pleno derecho rol cambio",
  },
  {
    pregunta: "Ya tengo cuenta: ¿tengo que rellenar mis datos para ir a la salida de otro club?",
    respuesta:
      "No. Si has entrado en Jauría con tu cuenta, al abrir la salida abierta de otro club o grupo (o su «Quiero unirme») tu nombre, tu correo, tu teléfono y tu moto ya salen puestos. Solo tienes que revisarlos y mandarlo. Si no salen, es que no has entrado: toca «Entrar» arriba y vuelve al enlace.",
    palabras: "otro club grupo salida abierta inscripcion unirme datos rellenar otra vez cuenta registrado perfil",
  },
  {
    pregunta: "He creado mi club o grupo: ¿cómo entro?",
    respuesta:
      "Al mandar «Crea tu club o grupo» te llega un correo con un botón (mira también en «Correo no deseado» o «Promociones»). Al tocarlo se crea y solo te falta poner una contraseña: ya eres el presidente (o quien lleva el grupo). En el inicio, lo primero, «¿Cuándo salís?»: pones el día y el sitio y sale la primera salida con el mensaje hecho para vuestro grupo de WhatsApp; quien lo abra dice «Voy» con solo su nombre, o se crea la cuenta y se apunta. Debajo tienes los demás pasos para ponerlo en marcha; si a los 3 días aún no ha arrancado y no has vuelto a entrar, te llega un correo con el siguiente paso (y otro a los 10, nada más). Tienes dos días para tocar el botón; si se te pasa, vuelve a pedirlo. Mientras lo revisamos, en el inicio pone «Pendiente de revisar»: por dentro podéis usarlo todo desde el primer momento y solo la web pública espera. Cuando está revisado (suele ser en el día) os escribimos en el chat del club, con aviso al móvil, y te llega un correo.",
    palabras: "arrancar poner en marcha recordatorio pedir alta crear club grupo enlace correo confirmar boton presidente entrar invitacion no llega spam correo no deseado privado publico revisar pendiente validar validado revisado aviso",
    donde: { texto: "Crea tu club o grupo", ruta: "/crear", fuera: true },
  },
  {
    pregunta: "¿Cómo creo una salida rápido?",
    respuesta:
      "En «Salidas», «Nueva salida». En la misma pantalla pones el nombre, el día y la hora, y el punto de encuentro: debajo salen los sitios donde más soléis quedar, y con un toque se pone el nombre y el punto en el mapa a la vez. Si te han mandado el sitio por WhatsApp, toca «Pegar sitio» y pega el enlace de Google Maps: si trae el punto exacto se marca solo y, si no, el mapa va cerca y lo tocas tú. La ruta va en ese mismo mapa: arriba eliges qué estás poniendo, «Dónde quedáis» o «La ruta», y la dibujas tocando los sitios por donde pasáis, pegas el enlace de Kurviger o de Google Maps, subes un GPX, repites una de antes o dejas que Jauría te proponga una. Las paradas (desayuno, café, repostaje o comida) también van ahí, con su km y dónde: ya no hay un campo aparte para dónde se come o se reposta. El cartel y los datos prácticos (qué cuesta, qué llevar, la vuelta) se añaden luego en «Editar».",
    palabras: "crear nueva salida ruta rapido punto encuentro habitual siempre mapa gpx paradas comida comer repostar desayuno",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Qué es «Prepara la salida»?",
    respuesta:
      "A quien lleva una salida, al crearla y mientras falte algo, le sale arriba en la salida la lista de lo que queda por poner, en orden: el punto de encuentro en el mapa (sin él no se puede abrir la ruta), la ruta, quién abre y quién cierra (cuando ya se ha apuntado alguien), las paradas, el cartel, abrirla a todo el mundo (para que salga en «Rutas abiertas»; no en una ruta libre de un club) y la inscripción. El punto y la ruta se ponen ahí mismo, y abrirla es un toque; la ruta, en un solo mapa: la dibujas, subes el GPX, pegas el enlace o te proponemos una, y la ves antes de guardarla. Lo demás te lleva a su sitio. Lo que no haga falta, «Me lo salto»; y con «Ahora no» la lista se esconde en ese móvil.",
    palabras: "preparar prepara salida paso a paso lista falta punto encuentro mapa ruta gpx enlace cartel paradas papeles inscripcion ahora no saltar",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Puedo ver la salida si en la ruta no hay cobertura?",
    respuesta:
      "Sí. Si vas a una salida, desde el día antes, al abrirla la app guarda en tu móvil su hoja de ruta (lo verás debajo de «Antes de salir»: «Guardada en este móvil para ir sin cobertura»). Lleva la hora, el punto de encuentro, las paradas, la comida, el dibujo de la ruta y a quién llamar: quien organiza, quien abre y quien cierra si enseñan su teléfono, la grúa de tu seguro y el 112. Sin red, al abrir la salida sale esa hoja; y en cualquier otra pantalla, en «Sin cobertura» tienes tus salidas guardadas. Lo que cambie después de guardarla no sale. No hay mapa debajo de la ruta (sin red no se puede cargar); para navegar sin red, lleva la ruta en tu navegador GPS. Se borra sola cuando la salida ha pasado.",
    palabras: "sin cobertura sin red sin conexion offline datos guardada hoja ruta monte sierra telefono llamar paradas",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo me entero si alguien se queda atrás en la ruta?",
    respuesta:
      "Si cierras el grupo (te han puesto de escoba en «Quién abre, quién cierra») o llevas la salida, encima del mapa del directo, y arriba del todo en el modo en ruta, te sale en rojo quién se ha quedado atrás: quien lleva más de 5 minutos sin mandar su posición o va a más de 5 km de quien abre (si no abre nadie, de quien lleva la salida; y si tampoco comparte su ubicación, del resto del grupo). Cuando aparece alguien nuevo, el móvil vibra. Toca su nombre para verlo en el mapa. Solo cuenta a quien comparte su ubicación: si alguien no la comparte, Jauría no sabe por dónde va. Quien lleva la salida tiene además «Ver el grupo entero y llamar». Si alguien deja de compartir a propósito (o pulsa «Ya estoy en casa»), no salta ningún aviso: debajo de la lista sale «Pepe ha dejado de compartir» y la hora, para que no pienses que se ha perdido.",
    palabras: "rezagado atras quedado escoba dejado de compartir parado cierra aviso vibra vibracion sin senal lejos perdido grupo directo",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo sé, en plena ruta, si falta alguien del grupo?",
    respuesta:
      "Si llevas la salida, mientras está en directo te sale en ella «El grupo en ruta: quién falta». Es una pantalla con todos los que van: quién abre y quién cierra, quién ha llegado al punto de encuentro, quién comparte el directo y quién ha dicho «ya estoy en casa». Arriba, en rojo, quien necesita que le mires: no ha llegado ni comparte el directo, lleva más de 5 minutos sin mandar su posición (puede ser la cobertura o que haya cerrado la app) o va a más de 5 km de quien abre. Al lado de cada uno tienes un botón para llamarle, si enseña su teléfono en la ficha. Se pone al día sola cada poco.",
    palabras: "grupo ruta falta rezagado quien falta jefe de ruta control lista directo sin senal lejos llamar escoba",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Qué es «Antes de salir» y dónde está?",
    respuesta:
      "Es el repaso de la moto y de lo que hay que llevar: ruedas, luces, depósito, cadena, papeles, equipo y móvil cargado. Sale en la salida si vas, desde el día antes hasta la hora de salir. Mira tu Mi taller (si la ITV, el seguro o el carné vencen antes, lo dice en rojo) y el tiempo de la ruta (si va a llover, añade el traje de agua), y añade lo que pida quien organiza en «Qué llevar». Lo que marcas se guarda solo en tu móvil.",
    palabras: "antes de salir lista comprobacion repaso revisar moto ruedas presion luces gasolina deposito cadena papeles itv seguro carne traje agua llevar checklist",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Dónde pongo el teléfono de la grúa (asistencia en carretera) del seguro?",
    respuesta:
      "En «Mi taller», en la moto: al apuntar la fecha del seguro, rellena «Teléfono de asistencia en carretera» (viene en la póliza o en la tarjeta del seguro). Si el seguro ya estaba apuntado, toca «Poner el teléfono de asistencia» en esa fecha. Luego, en una salida, «Tengo un problema en ruta» te enseña el botón «Asistencia de…» para llamar de un toque, junto al 112. Solo lo ves tú.",
    palabras: "grua grúa asistencia carretera seguro telefono averia pinchazo remolque poliza aseguradora llamar",
    donde: { texto: "Ir a Mi taller", ruta: "/taller" },
  },
  {
    pregunta: "¿Puedo llevar en el móvil la póliza del seguro y el permiso de circulación?",
    respuesta:
      "Sí. En «Mi taller», entra en tu moto y en «Papeles de la moto» elige qué papel es (póliza, permiso de circulación, ficha técnica, ITV u otro), súbelo en PDF o hazle una foto con el móvil y toca «Guardar el papel». Luego lo abres de un toque desde ahí, y en una salida la póliza y el permiso salen también en «Tengo un problema en ruta». Solo lo ves tú: ni tu club ni nadie más, y no tiene un enlace que se pueda pasar. Caben 10 por moto, de hasta 4 MB cada uno. Al quitar el papel, la moto o tu cuenta, se borra también el fichero.",
    palabras: "papeles poliza seguro permiso circulacion ficha tecnica itv documentacion documentos moto movil guardar subir pdf foto control guardia civil",
    donde: { texto: "Ir a Mi taller", ruta: "/taller" },
  },
  {
    pregunta: "¿Cómo digo quién abre, quién cierra y quién lleva el botiquín en una salida?",
    respuesta:
      "Quien lleva la salida, cuando ya hay gente apuntada, toca en la salida «Repartir quién abre, quién cierra…» y elige entre los que van: quién abre la ruta (va delante y marca el ritmo), quién cierra o hace de escoba (va el último para que nadie se quede atrás), quién lleva el botiquín y quién sabe de mecánica. Sale en la ficha de la salida y junto a su nombre en «Quién va», para que todos sepan a quién buscar. Si alguien se borra, su papel queda libre. Es lo que aconseja el RACE para rodar en grupo.",
    palabras: "escoba cierra cierre abre guia lider delante detras ultimo botiquin primeros auxilios mecanico averia pinchazo papeles grupo",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo paso una ruta de Kurviger, Google Maps o Calimoto a una salida?",
    respuesta:
      "Con el enlace, si es de Kurviger o de Google Maps: toca «Compartir» allí, copia el enlace y, en el mapa de «Nueva salida», elige «La ruta», toca «Pegar enlace» y pégalo (o, en Android con Jauría instalada, compártelo con Jauría). La ruta se dibuja sola, con los sitios por los que pasa; el camino lo calcula Jauría, así que mira en el mapa que va por donde quieres. Si la quieres clavada, mejor el GPX. Calimoto solo deja sacar la ruta con su GPX: ábrela, toca los tres puntos y «Exportar GPX» (si pegas su enlace, se queda en la salida para abrirlo allí). En Android, con Jauría instalada: abre la ruta en Kurviger o en Calimoto, toca compartir o exportar, elige GPX y, en la lista de apps, Jauría. Se abre «Crear salida con esta ruta» con el trazado y los km; eliges el club o grupo, el día y el sitio, y listo. Si Jauría no sale en la lista, instálala primero (en Chrome, «Instalar aplicación»). En el iPhone o en el ordenador: guarda el GPX y en «Nueva salida», en «La ruta», toca «Fichero GPX» para elegirlo. El punto de encuentro se marca al principio de la ruta; si quedáis en otro sitio, elige «Dónde quedáis» y toca el mapa.",
    palabras: "enlace link kurv.gr google maps indicaciones kurviger calimoto wikiloc gpx compartir exportar importar ruta android crear salida trazado",
    donde: { texto: "Crear con un GPX", ruta: "/compartir-ruta", fuera: true },
  },
  {
    pregunta: "¿Cómo se calcula a qué hora pasamos por cada sitio y dónde paramos a comer?",
    respuesta:
      "Desde la hora de salida, rodando a unos 60 km/h de media y sumando lo que dura cada parada. Si quien organiza pone la «Vuelta prevista» (por ejemplo, «sobre las 18:00»), la media sale de ahí. Las paradas (desayuno, café, repostaje o comida) las pone quien organiza al crear o editar la salida, en «Paradas»: en qué km, dónde y cuánto se tarda. Si no pone ninguna, Jauría pone las que tocan: desayuno si se sale antes de las 9:30 y la ruta pasa de 120 km, y comida si a las dos aún se está rodando. Esas salen como «calculadas».",
    palabras: "paradas desayuno comida cafe repostaje gasolina hora de paso llegada km media velocidad comer almorzar",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo pongo las paradas de siempre sin escribirlas cada vez?",
    respuesta:
      "No hay que hacer nada: cada sitio que pones en las paradas de una salida (el bar del desayuno, la gasolinera, la venta de comer) se guarda en la lista del club. La próxima vez que prepares una salida, al tocar «+ Desayuno» o «+ Comida» ya va puesto el sitio donde más paráis, y debajo salen los otros de siempre para cambiarlo con un toque. Los ve quien puede preparar salidas.",
    palabras: "paradas de siempre sitios habituales bar desayuno venta comida gasolinera repostaje guardar favoritos lista club repetir",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Dónde están los botones para compartir una salida?",
    respuesta:
      "En la salida, toca «Compartir la salida»: sube una ventana desde abajo con Facebook, WhatsApp, Telegram, «Copiar enlace» y la salida como imagen para historias. Esa ventana, como las de «Pedir parada» o «Reportar», se cierra deslizándola hacia abajo, tocando fuera o con la X.",
    palabras: "compartir salida whatsapp facebook telegram enlace imagen ventana hoja cerrar deslizar",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Dónde está La Manada? ¿Y los comercios amigos?",
    respuesta:
      "Han cambiado de nombre, nada más. La Manada ahora se llama «Ranking» (tus puntos, tu rango, los retos y la liga, igual que antes) y los comercios amigos ahora se llaman «Descuentos». Los encuentras en el mismo sitio.",
    palabras: "manada ranking comercios amigos descuentos nombre cambiado donde esta",
    donde: { texto: "Ir al ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Qué es el «Modo en ruta»?",
    respuesta:
      "El día de la salida, si vas (desde 2 horas antes hasta que termina), en la salida sale el botón verde «Modo en ruta». Pone la pantalla entera con botones enormes para usarlos con guantes y el móvil en el manillar: «Estoy aquí», «Pedir parada», llamar a quien organiza (si enseña su teléfono), «Ver el mapa» y «Tengo un problema en ruta». Mientras lo tengas abierto la pantalla no se apaga (si tu móvil lo deja). Se sale con «Terminar», y se cierra solo cuando la salida acaba o marcas «Ya estoy en casa».",
    palabras: "modo ruta guantes manillar soporte botones grandes pantalla encendida conducir moto directo",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo comparto una salida como imagen en WhatsApp o en historias?",
    respuesta:
      "En la salida, en «Compártela como imagen», toca «Compartir»: en el móvil se abre su menú para mandarla por WhatsApp o subirla a Instagram, con el enlace. En el ordenador se descarga la imagen y se copia el enlace. Lleva la ruta dibujada, el nombre, la fecha, los km y la web del club; nunca el punto de encuentro ni quién va. Cuando la salida termina, la imagen dice cuántos fuisteis y los km que hicisteis.",
    palabras: "compartir imagen foto tarjeta whatsapp instagram historias stories ruta enlace presumir hicimos",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿De dónde sale el tiempo que veo en una salida?",
    respuesta:
      "De Open-Meteo, un servicio gratuito de previsión. Si la salida tiene la ruta subida, ves «El tiempo en la ruta»: a qué hora pasáis por cada sitio, contando las paradas, y el tiempo que hará justo entonces, con avisos de lluvia, frío, calor, viento o niebla. Si no tiene ruta, sale el del punto de encuentro de dos en dos horas. Solo para salidas de las dos próximas semanas. Se pide sin mandar nada tuyo y se pone al día cada hora: mírala otra vez la víspera. Si no sale, falta la ruta o el punto en el mapa, la salida queda lejos o el servicio no ha contestado a tiempo.",
    palabras: "tiempo prevision lluvia temperatura sol nubes meteo clima open-meteo ruta hora de paso frio viento",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo sé cuánto sube y baja una ruta?",
    respuesta:
      "En la salida, si tiene la ruta subida, «Cómo es la ruta» dice cuántos metros sube y baja en total, lo más alto y en qué km, con el perfil dibujado. Pasa el dedo por el perfil para ver la altura en cada km. Las alturas salen del modelo del terreno de Copernicus (gratis, por Open-Meteo), mirando un punto por km: los repechos muy cortos pueden no salir. Si no sale, la salida no tiene ruta o el servicio no ha contestado a tiempo.",
    palabras: "desnivel subida bajada altura altitud metros perfil puerto montaña cuesta repecho sube baja altimetria",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿De dónde salen las gasolineras y los precios de una salida?",
    respuesta:
      "Del Ministerio para la Transición Ecológica, que publica cada día el precio de todas las gasolineras de España. En una salida con la ruta subida, «Gasolineras en la ruta» enseña las que quedan a menos de 1 km del camino, con el km por el que pasáis, el precio de la 95 y la 98 y si abren 24 horas; si hay muchas, la más barata de cada tramo. Si hay 70 km o más sin ninguna, te avisa arriba para que repostéis antes. Son los precios de hoy: en una salida de dentro de unos días pueden cambiar. Si no sale, la salida no tiene ruta, ya ha pasado o el Ministerio no ha contestado a tiempo.",
    palabras: "gasolinera gasolineras repostar repostaje gasolina precio precios 95 98 deposito depósito combustible carburante barata",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Qué es «Según la DGT» en una salida?",
    respuesta:
      "Son las obras, cortes, accidentes, niebla, hielo o desprendimientos que tiene la DGT a menos de 1 km de la ruta o del punto de encuentro, y los tramos de riesgo para motos por los que pasáis (donde la DGT ha visto más accidentes de moto). Salen en la salida, en el mapa con un triángulo naranja (los tramos, rojo) y en el directo. Es cómo está hoy: en una salida de dentro de unos días puede cambiar. No vienen el País Vasco ni Cataluña, que tienen su propio servicio. Los peligros que ponen los socios (gravilla, animales…) van en amarillo.",
    palabras: "dgt obras corte cortada carretera trafico tráfico accidente niebla hielo tramo riesgo motos peligroso incidencias",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Jauría avisa de los radares?",
    respuesta:
      "Conduciendo, no: para eso está tu navegador. Al preparar una salida con ruta sí ves los radares fijos y de tramo por los que pasa: en qué km de la ruta, en qué carretera y en el mapa, con una señal redonda. Salen de la lista pública de la DGT, que no la cambia a menudo: te decimos de qué mes es, porque puede faltar alguno nuevo. Alguno mira solo a un sentido. No salen los móviles ni los controles, y tampoco los del País Vasco y Cataluña, que tienen su propio servicio. Con la salida en marcha dejan de salir.",
    palabras: "radar radares fijo fijos tramo velocidad multa cinemometro cabina dgt",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Qué son los «Secretos de la manada»?",
    respuesta:
      "Son logros ocultos y muy difíciles: hasta que alguien los consigue solo se ve una pista. Se ganan rodando mucho y durante mucho tiempo (rutas muy largas, años sin fallar a una salida, muchos madrugones o muchas llegadas puntuales), ganando la liga varias veces o habiendo estado ahí desde el principio. No dan puntos: dan fama.",
    palabras: "secretos logros ocultos exclusivos dificiles pista manada",
    donde: { texto: "Ver mis logros", ruta: "/logros" },
  },
  {
    pregunta: "¿Puedo salir como «Socia» o «Presidenta» en vez de «Socio» o «Presidente»?",
    respuesta:
      "Sí. En Perfil, en «Lo que ven tus compañeros», elige «Cómo quieres que te nombremos»: «Masculino» o «Femenino». Tu papel saldrá así en las listas, en tu ficha y en tu carné. Si no eliges nada, sale como hasta ahora.",
    palabras: "socia presidenta jefa femenino masculino mujer hombre nombre papel rol",
    donde: { texto: "Ir a mi perfil", ruta: "/perfil" },
  },
  {
    pregunta: "¿Cómo respondo a un mensaje concreto del chat?",
    respuesta:
      "Mantén pulsado el mensaje (en el ordenador, la carita que sale a su lado) y toca «Responder»: sale encima de la caja de escribir y, al enviar, tu mensaje lo lleva citado. Tocando la cita vas al mensaje original. Para no responder, toca la ✕.",
    palabras: "responder citar contestar mensaje chat mantener pulsado",
    donde: { texto: "Ir al chat", ruta: "/chat" },
  },
  {
    pregunta: "¿Por qué se ha cancelado sola una salida?",
    respuesta:
      "Quien crea una salida tiene que abrirla: el día de la salida, en el punto de encuentro, pulsa «Estoy aquí» (desde 2 horas antes hasta 1 hora después de la hora). Si no la abre, o si al final solo va una persona, la salida se cancela sola a la hora y pico y no da puntos. Así no se quedan en la app salidas que no se hicieron. No hace falta haber puesto antes el punto en el mapa: si falta, queda donde pulses «Estoy aquí». Para que no se te pase, un cuarto de hora antes te avisa la campana, y también el móvil si tienes puestos los avisos; al abrirla, se avisa a los demás. ¿Se canceló sola y sí la hicisteis? Quien la creó, o quien organiza las salidas, tiene dos semanas para entrar en ella y pulsar «Sí que la hicimos»: se guarda con su ruta y sus fotos, sin puntos.",
    palabras: "recuperar guardar si que la hicimos olvide cancelada sola abrir ruta estoy aqui creador organizar punto encuentro automatica",
  },
  {
    pregunta: "Me uno a la ruta por el camino: ¿cuenta?",
    respuesta:
      "Sí. Apúntate antes y, cuando te juntes con el grupo, pulsa «Estoy aquí»: vale si estás a menos de 500 metros de la ruta cargada, desde la hora de salida hasta que termina. Solo cuenta quien marca «Estoy aquí», en el punto de encuentro o por el camino; quien se apunta y no lo marca, no suma esa salida.",
    palabras: "unirme camino ruta mitad acoplarme recoger luego mas adelante estoy aqui cuenta puntos",
  },
  {
    pregunta: "¿Para qué sirve «Ya estoy en casa»?",
    respuesta:
      "Al volver de una salida, púlsalo: el grupo sabe que has llegado bien y dejas de compartir tu ubicación. Quien se queda antes en su pueblo lo pulsa al llegar y no pierde nada. Cuando han vuelto todos (o a las 14 horas de la salida) la ruta termina y sale su resumen: quién fue y los puntos que se llevó cada uno.",
    palabras: "casa llegado volver terminar finalizar ruta resumen ubicacion dejar compartir",
  },
  {
    pregunta: "Soy simpatizante: ¿cómo paso a ser socio?",
    respuesta:
      "En el inicio tienes «¿Quieres ser socio?»: pulsa «Quiero ser socio» y le llega a la junta, que te cambia el rol. No hace falta rellenar nada ni crear otra cuenta. También te sale el botón cuando abres algo que es solo para los socios (el chat, la lista de socios, el ranking o el resumen del año).",
    palabras: "simpatizante socio hacerme pasar cambiar rol apuntarme pedir junta",
    donde: { texto: "Ir al inicio", ruta: "/inicio" },
  },
  {
    pregunta: "¿Dónde veo quién quiere entrar en el club?",
    respuesta:
      "En el panel de la junta, en «Quieren entrar» (arriba también sale «1 persona quiere entrar» si hay alguien esperando). Ahí están quienes lo piden desde la web del club con «Quiero unirme» y los simpatizantes que pulsan «Quiero ser socio» en la app, con su papel bien dicho (socia, amigo, miembro…). A quien viene de fuera lo invitas con un toque; a quien ya está dentro le cambias el rol en su ficha y la petición se cierra sola. Además te llega un correo.",
    palabras: "solicitud solicitudes quiere entrar unirse unirme pedir peticion peticiones nuevo nuevos simpatizante socio junta panel",
    donde: { texto: "Ir al panel", ruta: "/junta#solicitudes" },
  },
  {
    pregunta: "¿Cuánto cuesta Jauría?",
    respuesta:
      "Nada hasta el 30 de abril de 2027. Después, hasta 15 personas sigue gratis y se paga una vez al año por Bizum o Revolut: 39 € un grupo de amigos de hasta 50, 99 € un club de hasta 50 socios y 199 € hasta 150. Los que entran antes de mayo de 2027 son fundadores y pagan la mitad mientras sigan. Paga el club, no cada socio. Quien lleva el club lo ve todo en «Junta» → «Plan del club».",
    palabras: "precio pagar pago cuota jauria plan gratis bizum fundador cobrar cuesta dinero suscripcion",
    donde: { texto: "Ir al plan del club", ruta: "/junta/plan" },
  },
  {
    pregunta: "¿Qué seguirá siendo gratis si no pagamos?",
    respuesta:
      "Hasta el 30 de abril de 2027 lo tenéis todo. Desde mayo, sin plan de pago, siguen gratis para siempre las salidas con mapa, ruta y «Me apunto», el chat, las fotos, los avisos al móvil, «Modo en ruta», «Estoy aquí», el ranking y Mi taller. Con el plan van la web pública, la ubicación en directo y la radio, las inscripciones, pasar de 15 personas y, en los clubes, cuotas, carné, encuestas, documentos, descuentos y el resumen del año. Si no se paga no se borra nada: se queda quieto, con un mes de margen, y vuelve tal cual al pagar.",
    palabras: "gratis limite limitar pagar quitar funciones plan sin pagar que pasa mayo borrar perder",
    donde: { texto: "Ir al plan del club", ruta: "/junta/plan" },
  },
  {
    pregunta: "¿Cómo pagamos el plan y cómo sabe Jauría que hemos pagado?",
    respuesta:
      "En «Plan del club» tenéis el Bizum (con botones para copiar el teléfono, el importe y el concepto) y el enlace de Revolut, que también acepta tarjeta. Al pagar, pulsad «Ya hemos pagado por Bizum» o «con Revolut»: lo comprobamos, lo apuntamos y ahí sale «Pagado hasta…» y lo que habéis pagado. Si tenéis dudas, desde ahí mismo nos escribís por WhatsApp. Paga el club o el grupo, no cada persona. Si pagáis antes del 1 de mayo de 2027, el primer pago cubre 13 meses (hasta el 31 de mayo de 2028). Un mes antes de que venza, una semana antes y en el mes de margen, a quien lleva el club le llega un correo para que no se pase.",
    palabras: "pagar pago bizum revolut ya hemos pagado recibo renovar vence vencimiento recordatorio correo cuota jauria plan adelantado",
    donde: { texto: "Ir al plan del club", ruta: "/junta/plan" },
  },
  {
    pregunta: "¿Podemos ayudar a Jauría antes de mayo?",
    respuesta:
      "Sí, con un donativo voluntario: en «Plan del club», en «Si queréis apoyar Jauría», están el Bizum y el Revolut. Mantenerla cuesta unos 90 € al mes ahora y unos 50 € más desde mayo, y sale del bolsillo de quien la hace, sin publicidad ni venta de datos. Si el donativo llega al precio de vuestro plan, cuenta como el primer año y os cubre hasta el 31 de mayo de 2028. Si no, no pasa nada: hasta el 30 de abril todo es gratis.",
    palabras: "donativo donar ayudar apoyar colaborar aportar gastos cuesta mantener bizum revolut voluntario",
    donde: { texto: "Ir al plan del club", ruta: "/junta/plan" },
  },
  {
    pregunta: "¿Cómo pagamos menos trayendo a otro club?",
    respuesta:
      "En «Plan del club», en «Traed a otro club y pagad menos», tenéis vuestro enlace para mandarlo por WhatsApp. Si otro club o grupo pide Jauría con él, cuando haga su primer pago os quitamos de vuestro siguiente pago lo que haya pagado, hasta la mitad de lo vuestro. No se suman: si traéis varios, cuenta el mayor.",
    palabras: "padrino traer invitar otro club grupo descuento recomendar enlace mitad pagar menos",
    donde: { texto: "Ir al plan del club", ruta: "/junta/plan" },
  },
  {
    pregunta: "¿Cómo sé si hay mensajes o noticias nuevas?",
    respuesta:
      "La campana de arriba enseña cuántas cosas nuevas hay desde la última vez que la miraste y, al tocarla, te lleva a cada una. El menú de abajo también pone el número en Inicio, Salidas y Chat. En «Mis avisos» eliges de qué quieres que te avisemos.",
    palabras: "notificaciones avisos campana sin leer nuevos mensajes configurar quitar apagar silenciar",
    donde: { texto: "Ir a Mis avisos", ruta: "/avisos" },
  },
  {
    pregunta: "¿Es segura la app de Android? ¿Por qué el móvil dice «app desconocida»?",
    respuesta:
      "Sí. El móvil avisa porque no viene de Google Play, no porque tenga nada. En «Cómo instalarla», en «Por qué es segura», está todo para comprobarlo: qué permisos pide y para qué (la ubicación, solo cuando la compartes en una salida y siempre con su aviso a la vista; los avisos; internet; e instalar sus propias actualizaciones), que no pide contactos, SMS, llamadas ni tus fotos, que no lleva publicidad ni rastreadores, que la monta GitHub a partir del código público y la huella de su firma, siempre la misma. Se desinstala cuando quieras sin perder nada: todo lo tuyo está en tu cuenta.",
    palabras: "segura seguridad apk android app desconocida play protect no reconocida permisos virus fiar confianza firma huella",
    donde: { texto: "Por qué es segura", ruta: "/instalar#segura", fuera: true },
  },
  {
    pregunta: "Me sale un cuentavueltas que dice «Al ralentí». ¿Qué pasa?",
    respuesta:
      "Que estamos poniendo Jauría a punto y la app está parada un rato. No se pierde nada de lo tuyo. No hace falta que hagas nada: deja la pantalla abierta y, en cuanto volvamos, la app se abre sola. Si pone la hora a la que volvemos, es más o menos esa.",
    palabras: "al ralenti cuentavueltas parada mantenimiento no funciona no entra caida volvemos boxes",
  },
  {
    pregunta: "¿Cómo actualizo la app de Android?",
    respuesta:
      "Lo de dentro se actualiza solo, siempre. Si alguna vez hay una versión nueva de la propia app, arriba te sale «Hay una versión nueva de la app»: toca «Actualizar» y la app te lleva paso a paso. Se descarga sola (verás la barra), la primera vez Android te pide dejar que Jauría instale apps («Permitir de esta fuente»: actívalo y vuelve atrás, sigue sola), y en la pantalla de Android tocas «Actualizar» y luego «Abrir». Se pone encima: no pierdes nada ni tienes que volver a entrar. Si tocas «Ahora no», te lo vuelve a decir al día siguiente. Si tu app es de antes del 6 de diciembre, «Actualizar» te baja el archivo: ábrelo desde el aviso de la descarga.",
    palabras: "actualizar app android apk version nueva instalar descargar",
    donde: { texto: "Cómo instalarla", ruta: "/instalar#apk", fuera: true },
  },
  {
    pregunta: "¿Se sigue compartiendo mi ubicación con el móvil bloqueado?",
    respuesta:
      "Con la app de Android, sí: en la salida (o en el modo en ruta) toca «Compartir mi ubicación» (debajo pone «Se sigue mandando aunque bloquees el móvil»). Antes de empezar, la app te enseña la salida, el club y de quién es el enlace, y te pregunta «¿Compartir tu ubicación?»: di que sí solo si lo acabas de pedir tú. La primera vez el móvil te pide el permiso de ubicación («Mientras se usa la app» basta) y el de avisos. Desde entonces tu ubicación se manda cada 20 segundos aunque bloquees el móvil o abras Google Maps, y arriba sale un aviso fijo «Jauría · compartiendo tu ubicación» con «Parar». Se para sola cuando acaba la salida, cuando pulsas «Ya estoy en casa» o «Dejar de compartir mi ubicación». Si te sale «Actualizar la app», pon la nueva primero. En iPhone, o desde el navegador, no se puede: el teléfono no deja a una web saber dónde estás con la pantalla apagada. Ahí, en el modo en ruta, toca «Pantalla negra para el bolsillo»: la pantalla se queda en negro, encendida pero gastando mucho menos, y tu ubicación se sigue mandando. Para volver, mantén el dedo un segundo.",
    palabras: "ubicacion bloqueado bolsillo confirmar preguntar pantalla negra apagar bateria directo compartir segundo plano android app aviso parar permiso",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Me avisa el móvil aunque tenga la app cerrada?",
    respuesta:
      "Sí. Toca la campana y, ahí, «Avisarme en este móvil»; el móvil te pregunta y dices que sí. También te lo ofrezco en el inicio y al apuntarte a una salida. Desde entonces te llega un aviso de lo que tienes encendido (chat, noticias, salidas nuevas o anuladas, huecos en la lista de espera) aunque Jauría esté cerrada. Funciona en Android y, en el iPhone, con la app instalada en la pantalla de inicio. Si no te llegan, mira que el móvil no tenga bloqueados los avisos de Jauría o del navegador, y que no esté en ahorro de batería.",
    palabras: "notificaciones push avisos app cerrada movil bloqueado pantalla permiso no me llegan",
    donde: { texto: "Ir a Mis avisos", ruta: "/avisos" },
  },
  {
    pregunta: "¿Cómo subo de rango en el ranking?",
    respuesta:
      "Rodando: cada salida a la que vas da {salida} puntos, más 1 por kilómetro si es oficial (hasta {km_tope} por salida); organizar una salida que se celebra, {organizar} y {por_asistente} más por cada uno que va; cada reto del mes, {reto}; que voten tu moto como la del día, {moto_del_dia}, y cada foto en la galería, {foto} ({fotos_por_salida} por salida). En las rutas que no lleva quien organiza y se confirman solas con «Estoy aquí», como mucho {tope_dia_libre} puntos al día. El rango es tuyo para siempre: nunca se pierde. Pasado {ultimo}, ganas estrellas.",
    palabras: "puntos rango rangos nivel insignias manada ranking subir lobo alfa leyenda estrellas tope dia",
    donde: { texto: "Ir al ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Qué es la racha del ranking?",
    respuesta:
      "Los meses seguidos que has salido con el grupo. En el ranking, en «Tú», ves tus últimos 8 meses en cuadritos: lleno si ese mes fuiste a alguna salida que cuenta. Si el mes en curso aún no lo tienes, te dice hasta qué día tienes para salir y que la racha siga. El anillo de arriba es lo que llevas hasta el siguiente rango, con tus puntos en el centro.",
    palabras: "racha meses seguidos cuadritos anillo progreso rango siguiente fiel incansable",
    donde: { texto: "Ver mi racha", ruta: "/ranking" },
  },
  {
    pregunta: "¿Qué son los logros y cómo se consiguen?",
    respuesta:
      "Son como los logros de un videojuego: salen solos de lo que haces con el club (ir a salidas, kilómetros, madrugar, llegar el primero, organizar, fotos, la moto del día, traer a amigos…). Los hay de bronce, plata, oro y diamante; algunos son secretos hasta que los consigues; los exclusivos ya no se pueden conseguir más tarde (como «Fundador» o «Pionero de Jauría»), y los únicos solo los tiene una persona cada vez («Cabeza de la manada» o «Rey del kilómetro»). En «Mis logros» eliges los 3 que salen en tu ficha. No dan puntos: son para presumir.",
    palabras: "logros insignias medallas trofeos vitrina coleccion secretos exclusivos unicos perfil ficha",
    donde: { texto: "Ver mis logros", ruta: "/logros" },
  },
  {
    pregunta: "¿Qué es la liga y el palmarés?",
    respuesta:
      "La liga es la clasificación de la temporada: empieza a cero el 1 de enero, así que cualquiera puede ganarla, también quien acaba de llegar. Los tres primeros se quedan en el palmarés del club con su medalla, que sale el 15 de enero (del 1 al 14 ves en «Clasificación» cómo ha quedado el año, y hasta entonces se puede pasar lista de las salidas de finales de diciembre), y también el fichaje del año (el nuevo que más puntos hizo). En el ranking y en el inicio ves a quién tienes delante y cuántos puntos te faltan para adelantarle.",
    palabras: "liga temporada clasificacion palmares podio medalla campeon rival adelantar fichaje",
    donde: { texto: "Ver la liga", ruta: "/ranking" },
  },
  {
    pregunta: "¿De qué color se ve nuestro club o grupo en la app?",
    respuesta:
      "Del que elijáis en «Web del club» (o «Web del grupo»): se ve en los botones, el menú, la web y el carné. Al subir el logo, la app mira qué color manda en él y lo deja elegido, y toda la pantalla se pone de ese color para que lo veáis antes de guardar. Si el escudo es muy oscuro o muy claro, el color se ajusta un poco para que se lea en el tema claro y en el oscuro; si es en blanco y negro, se queda el que teníais. Si no os convence, tocad otro de los de abajo o «Otro color» y elegid el vuestro. Hasta que no pulséis «Guardar» no cambia nada.",
    palabras: "color colores logo escudo cambiar elegir automatico tono naranja azul verde rojo grupo club apariencia",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Sale nuestro club en Google?",
    respuesta:
      "Sí, si no es privado. La web del club, sus salidas abiertas y sus noticias públicas están en el mapa del sitio que leen Google y compañía, con el nombre, el pueblo y la provincia. Además hay una página por provincia («Motoclubs y grupos moteros en Almería») con todos los clubes y grupos de allí y sus rutas abiertas. Lo de dentro (chat, gente, cuotas, salidas para socios) no sale nunca. Para salir los primeros al buscar vuestro nombre: poned una buena descripción en «Quiénes somos» (con vuestro nombre y vuestro pueblo), la localidad, la provincia, la sede y el contacto en «Web del club», y abrid alguna salida. Y lo que más ayuda: que vuestra página de Facebook, vuestro Instagram y la web de quien os apoye (un taller, una autoescuela) pongan el enlace a vuestra web de Jauría. Google tarda unos días en encontrar lo nuevo.",
    palabras: "google buscadores buscar encontrar salir aparecer posicionamiento seo provincia web publica internet",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Qué son las cifras que salen en nuestra web?",
    respuesta:
      "Debajo de la portada de la web del club salen tres números del último año: cuánta gente sois, cuántas salidas habéis hecho y los kilómetros en grupo (o cuántas motos han rodado, si las salidas no tienen ruta). Son solo números del club, nunca de nadie en concreto. Salen cuando ya lleváis 3 salidas con al menos dos personas, para no enseñar ceros al empezar. Además, la web lleva por dentro los datos que leen Google y compañía, para que el club salga mejor al buscar «motoclub en» vuestro pueblo y las salidas abiertas puedan salir como eventos.",
    palabras: "cifras numeros web publica kilometros km salidas gente google buscar buscadores eventos aparecer posicionamiento",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Cómo ponemos nuestra pegatina en el muro de Jauría?",
    respuesta:
      "En la portada de Jauría hay un muro con las pegatinas de los clubes y grupos; cada una lleva a su web. Quien lleva el club o el grupo la sube en «Web del club», abajo del todo, en «Vuestra pegatina en el muro»: una foto de la pegatina, mejor de frente y recortada. No sale hasta que la revisamos (suele ser en el día); al aceptarla os avisamos por el chat. Si no la aceptamos, ahí mismo veis por qué y podéis mandar otra. Si mandáis otra, la de antes deja de salir hasta que revisemos la nueva. Un club privado no sale en el muro.",
    palabras: "pegatina pegatinas muro portada logo escudo casco adhesivo sticker subir enviar revisar aceptar",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web#pegatina" },
  },
  {
    pregunta: "¿Qué rutas salen en «Rutas que hemos hecho» de nuestra web?",
    respuesta:
      "Las seis últimas rutas del último año que ya habéis hecho, con su fecha, sus kilómetros y cuántas motos fueron. Solo salen las salidas que organiza el club (no las rutas libres de un socio), que tienen recorrido (una cena en el local no) y a las que fueron al menos dos. Nunca sale quién fue. El cartel solo se ve si la salida era abierta. Están dentro del apartado «Salidas» de la web: si lo quitáis en «Web del club», tampoco salen.",
    palabras: "rutas hechas hemos hecho web publica kilometros km motos historial pasadas anteriores salidas viejas",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Cómo se lleva alguien nuestras salidas a su calendario?",
    respuesta:
      "En la web del club, debajo de las salidas, hay dos botones: «Google Calendar» y «iPhone y otros calendarios». Quien toca uno se suscribe al calendario del club y le van saliendo solas las salidas abiertas nuevas (el calendario las mira cada pocas horas); si canceláis una, se le tacha. Solo salen las salidas abiertas, que ya son públicas, y nunca quién va. Además, cada salida abierta tiene «Añadir a mi calendario», con aviso el día antes y dos horas antes. En un club privado no hay calendario público.",
    palabras: "calendario google calendar iphone suscribir suscribirse agenda ics webcal outlook salidas abiertas recordatorio",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Podemos ser un club privado, que no vea nadie de fuera?",
    respuesta:
      "Sí. En «Web del club», quien administra el club marca «Club privado». Desde ese momento, quien no es de dentro solo ve el nombre y que hace falta una invitación: ni la web, ni las salidas, ni las noticias, ni «Quiero unirme». Tampoco salís en la lista de clubes, en las rutas abiertas ni en la Liga. Para que entre alguien, le mandáis una invitación (o abrís el enlace de entrada en «Invitar»).",
    palabras: "privado privada oculto esconder nadie fuera cerrado invitacion unirse cualquiera ver informacion",
    donde: { texto: "Ir a Web del club", ruta: "/junta/web" },
  },
  {
    pregunta: "¿Qué ve de nuestras salidas quien entra en la web del club?",
    respuesta:
      "Las salidas que marquéis como «abiertas», con su página para compartir. Si ahora no hay ninguna abierta, la web dice qué día y a qué hora soléis salir y cuántas salidas habéis hecho en los últimos seis meses (hacen falta al menos dos). Nunca los puntos de encuentro ni quién fue.",
    palabras: "web publica visitante salidas abiertas cuando salimos dia hora conocer",
  },
  {
    pregunta: "¿Cómo abro a todo el mundo una salida que ya está creada?",
    respuesta:
      "Entra en la salida, toca «Compartir la salida» y luego «Abrirla a todo el mundo». Desde ese momento sale en la web y en «Rutas abiertas» de Jauría, y pueden apuntarse moteros de otros clubes y grupos. Se ven el punto de encuentro y la ruta, pero no quién va: solo cuántos sois. Solo lo puede hacer quien lleva la salida, y una ruta libre de un club no se puede abrir. Para volver a cerrarla, «Editar o cancelar la salida» y quita «Salida abierta».",
    palabras: "abrir salida abierta todo el mundo publica otros clubes rutas abiertas mas gente cerrar",
  },
  {
    pregunta: "¿Cómo veo las rutas de otros clubes?",
    respuesta:
      "En «Salidas» → «Rutas abiertas» (también en la portada de Jauría) tienes todas las salidas abiertas de los clubes de Jauría en un mapa, y las filtras por provincia, tipo de moto y fecha; las que llevan ruta enseñan su forma en la tarjeta. Debajo, «Rutas que ya se hicieron»: las rutas abiertas que los clubes ya rodaron, con su forma y sus km (sin el punto de encuentro), para sacar ideas; se filtran por provincia, distancia y dificultad. Si una te gusta, en su página toca «Hacerla con» y el nombre de tu club o grupo: se abre una salida nueva vuestra con ese trazado ya puesto. O «Guardar para hacerla otro día»: tus rutas guardadas salen arriba del todo en «Rutas abiertas», y si el club la vuelve a poner, te dice el día y te lleva a la nueva (también te avisa en el Inicio de tu club, en «Vuelve una ruta que guardaste»). Una de ellas sale cada semana en la portada de Jauría, como «La ruta de la semana». Para que las vuestras salgan ahí, márcalas como «abiertas» al crearlas o, si ya está creada, ábrela de un toque en «Compartir la salida». En el ordenador, el mapa se acerca y se aleja con la rueda del ratón, o con los botones + y −.",
    palabras: "otros clubes rutas abiertas comunidad mapa provincia filtrar quedar conocer gente rutas hechas pasadas ideas km distancia",
    donde: { texto: "Ver rutas abiertas", ruta: "/rutas", fuera: true },
  },
  {
    pregunta: "¿Puedo enterarme de las rutas abiertas de mi provincia sin entrar en la app?",
    respuesta:
      "Sí, en tu calendario. Abajo del todo en «Rutas abiertas» tienes «Google Calendar» e «iPhone y otros calendarios»: si antes eliges tu provincia arriba, te suscribes a las de esa provincia; si no, a las de toda España. Lo mismo en la página de cada provincia (por ejemplo, «Motoclubs y grupos moteros en Almería»). Las rutas abiertas nuevas te van saliendo solas en el calendario (lo mira cada pocas horas) y, si un club cancela una, se tacha. No hace falta cuenta.",
    palabras: "calendario provincia rutas abiertas enterarme avisar nuevas sin grupo sin club google calendar iphone suscribir webcal",
    donde: { texto: "Ver rutas abiertas", ruta: "/rutas", fuera: true },
  },
  {
    pregunta: "¿Puedo ir a la salida de otro club sin hacerme de él?",
    respuesta:
      "Sí, si es una salida abierta. Búscala en «Rutas abiertas» o abre el enlace que te hayan pasado y toca «Voy». Cuentas en las plazas, y quien la organiza ve tu nombre, tu moto y de qué club o grupo vienes (si el tuyo es privado, no se dice cuál es). La tienes en «Salidas» → «Con otros clubes», y ahí mismo te borras. No da puntos en tu ranking. Si la salida lleva inscripción, en vez de «Voy» sale su formulario.",
    palabras: "voy ir apuntarme salida abierta otro club grupo sin ser socio visita ruta abierta borrarme",
    donde: { texto: "Ver rutas abiertas", ruta: "/rutas", fuera: true },
  },
  {
    pregunta: "¿Cómo invito a otro club a una salida?",
    respuesta:
      "Abre la salida (tiene que ser oficial y aún por hacer) y baja a «Con otros clubes». Escribe el nombre del club o grupo y pulsa «Invitar». A quien organiza las salidas en ese club le sale en su panel; cuando contesten, verás «vienen» o «esta vez no», y quién se ha apuntado de cada club. Puedes invitar hasta a 10.",
    palabras: "invitar otro club grupo salida conjunta juntos quedar con otro motoclub hermanado",
    donde: { texto: "Ir a Salidas", ruta: "/salidas" },
  },
  {
    pregunta: "Otro club nos ha invitado a una salida: ¿cómo nos apuntamos?",
    respuesta:
      "Quien organiza las salidas en tu club ve la invitación en su panel y pulsa «Vamos». Desde ese momento, a todos os sale en «Salidas» → «Con otros clubes», con el mapa y «Me apunto». Contáis en las plazas como uno más, y quien la organiza ve tu nombre, tu club y tu moto.",
    palabras: "invitacion otro club apuntarme salida de otro club visita vamos con otros clubes",
    donde: { texto: "Ver salidas con otros clubes", ruta: "/con-otros-clubes" },
  },
  {
    pregunta: "¿Dónde veo las concentraciones de otros clubes?",
    respuesta:
      "En el calendario de concentraciones, que es público: salen, mes a mes, las salidas abiertas con inscripción de todos los clubes de Jauría. Lo encuentras desde «Rutas abiertas».",
    palabras: "concentraciones calendario eventos inscripcion otros clubes concentracion motera",
    donde: { texto: "Ver concentraciones", ruta: "/concentraciones", fuera: true },
  },
  {
    pregunta: "¿Hay un mapa de clubes?",
    respuesta: "Sí: «Mapa de clubes» en la portada de Jauría. Salen todos los clubes y grupos por provincia, con un buscador.",
    palabras: "mapa clubes provincia buscar club cerca grupos",
    donde: { texto: "Ver el mapa de clubes", ruta: "/clubes", fuera: true },
  },
  {
    pregunta: "¿Puedo proponer yo una ruta?",
    respuesta:
      "Sí: en «Salidas» → «Proponer una ruta libre». Sale marcada como ruta libre, no oficial: la organizas tú y el club no se hace responsable. Quien organiza salidas la puede revisar, cambiar o cancelar. Las salidas oficiales las crean los jefes de ruta y la junta.",
    palabras: "proponer ruta libre crear salida mia no oficial organizar yo quedada",
    donde: { texto: "Ir a Salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Las rutas libres dan puntos?",
    respuesta:
      "No, para que nadie se invente rutas para sumar puntos. Una ruta libre empieza a dar puntos si un jefe de ruta que va pasa lista y pulsa «Hacer oficial», o si al menos 3 marcáis «Estoy aquí» en el punto de encuentro (el móvil de cada uno confirma que estabais allí).",
    palabras: "ruta libre puntos no oficial hacer oficial jefe de ruta pasar lista estoy aqui trampas",
    donde: { texto: "Ver el ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Para qué sirve «Estoy aquí»?",
    respuesta:
      "El día de la salida, al llegar al punto de encuentro, abre la salida y pulsa «Estoy aquí». El móvil comprueba que estás allí (a menos de 300 m) y los demás ven que has llegado. Si llegas antes de la hora, te llevas {puntual} puntos. Tu posición solo se usa para comprobarlo: no se guarda.",
    palabras: "estoy aqui llegada llegar punto encuentro puntual puntualidad hora",
  },
  {
    pregunta: "¿Qué es la Liga de clubes y grupos?",
    respuesta:
      "Hay dos ligas cada mes: la Liga de Clubes (clubes contra clubes) y la Liga de Grupos (grupos contra grupos), ordenadas por kilómetros por cabeza en salidas oficiales. Los km se reparten al menos entre 10 personas en los clubes y entre 5 en los grupos, para que unos pocos no ganen a todos. Solo sale el club (nombre, logo y km), nunca nadie del club. Quien administra el club puede sacarlo de la liga en «Web del club», y ahí también poner una meta de km para el año entre todos.",
    palabras: "liga clubes grupos otros clubes ranking club competir meta km entre todos",
    donde: { texto: "Ver el ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Qué es la clasificación de toda Jauría?",
    respuesta:
      "Además de competir en tu club, puedes medirte con moteros de todos los clubes y grupos de España. Solo cuentan las salidas oficiales, con quien las organiza, avisadas con al menos dos días y con 4 o más «Estoy aquí» de gente que lleva dos semanas o más dentro. Tú sumas si marcaste tu «Estoy aquí»: 100 puntos por salida (una al día y 8 al mes como mucho) y 1 por km. Solo sale quien lo activa en «Mis logros» → «En Jauría», con su mote (o nombre e inicial) y su club, sin foto. Aunque no salgas, ves en qué puesto estarías. En «Mis logros» cada logro dice también qué parte de toda Jauría lo tiene.",
    palabras: "jauria espana toda clasificacion nacional otros clubes competir logros rareza salir aparecer",
    donde: { texto: "Ver mis logros", ruta: "/logros" },
  },
  {
    pregunta: "¿Qué son los retos del mes?",
    respuesta:
      "Cada mes hay tres retos, los mismos para todos (por ejemplo, ir a 2 salidas, salir antes de las 9 o votar la moto del día). Cada uno que cumples da {reto} puntos. Los ves con su barra en el ranking, y en el inicio cuántos llevas.",
    palabras: "retos reto mes mensual objetivos desafio puntos extra",
    donde: { texto: "Ver los retos", ruta: "/ranking" },
  },
  {
    pregunta: "¿Cuántos rangos hay y cuántos puntos necesito?",
    respuesta:
      "Hay {rangos}. En el ranking los ves todos como niveles de un juego: los que tienes, el tuyo con lo que te falta y cuántas salidas son, más o menos.",
    palabras: "rangos niveles cuantos puntos necesito falta siguiente cachorro rodador lobo veterano alfa leyenda",
    donde: { texto: "Ver los rangos", ruta: "/ranking" },
  },
  {
    pregunta: "¿De dónde salen mis puntos?",
    respuesta:
      "En el ranking, «Ver todo tu historial de puntos»: cuántos llevas desde siempre, cuánto viene de cada cosa (salidas, retos, fotos…) y cada línea con su porqué, por temporadas. Si algo no te cuadra, avísanos desde «Perfil» → «Avisar de un problema».",
    palabras: "historial puntos de donde salen como los he ganado no cuadra error mis puntos",
    donde: { texto: "Ver mi historial", ruta: "/ranking/historial" },
  },
  {
    pregunta: "¿Cómo presumo de rango?",
    respuesta:
      "En el ranking, debajo de tu rango, tienes «Presume de rango»: lo mandas por WhatsApp, Telegram o Facebook. Sale tu escudo y tu club, sin tu nombre ni tus datos, y quien lo vea puede pedir unirse.",
    palabras: "presumir compartir rango escudo enseñar amigos whatsapp",
    donde: { texto: "Ir al ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Cómo traigo a un amigo al club?",
    respuesta:
      "En «Perfil» → «Trae a un amigo» le mandas la web del club. Desde ahí rellena «Quiero unirme» y quien lleva el club le manda la invitación.",
    palabras: "amigo invitar traer nuevo apuntar unirse conocido",
    donde: { texto: "Ir a mi perfil", ruta: "/perfil" },
  },
  {
    pregunta: "¿Pueden decir que van a una salida sin tener cuenta?",
    respuesta:
      "Sí, en las salidas que son solo para los vuestros. Quien lleva a la gente toca «Avisar por WhatsApp» en la salida y manda un enlace: quien lo abre escribe su nombre y toca «Voy», sin contraseña ni nada más. Sale en la salida, en «Sin cuenta», y a quien la creó le llega un aviso. No suma puntos, no ve el mapa ni el chat, no cuenta para abrir la ruta y no se le puede avisar si algo cambia. Puede añadirla a su calendario, que se lo recuerda el día antes con el enlace para volver a mirar; para lo demás, que se cree la cuenta desde el mismo enlace y pasa a estar apuntado. No vale en salidas con inscripción, con plazas contadas o solo para ciertas motos, y caben 20 por salida. El nombre se borra una semana después.",
    palabras: "voy sin cuenta amigo whatsapp enlace apuntarse nombre invitado sin registrarse",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Cómo comparto una salida en WhatsApp, Telegram o Facebook?",
    respuesta:
      "Si la salida es abierta, en su pantalla tienes «Facebook», «WhatsApp», «Telegram» y «Copiar enlace». El enlace lleva a una página pública con el cartel, la fecha, el mapa y la ruta, y en Facebook sale con su imagen. Quien la vea puede pedir venir desde ahí. Si es solo para los vuestros, «Avisar por WhatsApp» manda el día, el sitio y el enlace; si lo manda quien lleva a la gente y tenéis abierta la «Entrada con enlace», también le sirve a quien aún no tiene cuenta: dice «Voy» con su nombre o se la crea y llega a la salida.",
    palabras: "compartir facebook whatsapp grupo publicar enlace difundir anunciar",
  },
  {
    pregunta: "¿Qué es «Me interesa» en una salida?",
    respuesta:
      "Es para cuando todavía no sabes si vas: quien organiza ve que te interesa y puede contar contigo. Si al final te apuntas, se quita solo.",
    palabras: "me interesa quizás quizá a lo mejor no sé evento",
  },
  {
    pregunta: "¿Cómo aviso de gravilla, obras o un peligro en la carretera?",
    respuesta:
      "En «Peligros» (en «Inicio» o en «Perfil»), toca el mapa donde está o pulsa «Donde estoy», elige qué hay (gravilla, obras, aceite, animales, bache u otro), deja una nota corta y, si quieres, una foto. Lo ven los de tu club o grupo, también en el mapa de las salidas y en el directo si la ruta pasa cerca. Se quita solo a las 24, 48 o 72 horas. «Sigue ahí» lo alarga y, con dos que digan «Ya no está», se quita. Quien lo puso lo quita cuando quiera, y si alguien pone algo que no toca, se reporta. Como mucho 10 avisos al día por persona.",
    palabras: "peligro gravilla grava obras aceite gasoil animales cabras jabalí bache carretera avisar mapa",
    donde: { texto: "Ir a Peligros", ruta: "/peligros" },
  },
  {
    pregunta: "¿Cómo hago una encuesta?",
    respuesta:
      "En «Inicio» → «Encuestas», abajo del todo tienes «Nueva encuesta»: escribe la pregunta y las opciones (con «Añadir otra opción», hasta 12). Cada uno vota una vez (puede cambiar su voto) y el resultado se ve al momento. Si falta alguna, quien la creó la añade después con «Añadir una opción» mientras siga abierta: va al final y los votos que hay no cambian.",
    palabras: "votar votación decidir encuesta opciones elegir",
    donde: { texto: "Ir a Encuestas", ruta: "/encuestas" },
  },
  {
    pregunta: "¿Cómo llevo las cuotas del club?",
    respuesta:
      "Quien lleva a los socios entra en «Cuotas», crea la cuota (por ejemplo, «Cuota 2027», 40 €) y toca «Marcar pagada» en cada socio cuando paga. Si te equivocas, toca «✓ Pagada» y, tras preguntarte, lo quita. Cada socio ve las suyas. La app no cobra: es el cuaderno del tesorero.",
    palabras: "cuota pagar pago tesorero dinero recaudar deber",
    donde: { texto: "Ir a Cuotas", ruta: "/cuotas" },
  },
  {
    pregunta: "¿Y si me roban la moto?",
    respuesta:
      "Lo primero, denúncialo en la Guardia Civil (062) o la Policía (091). En Mi taller, entra en tu moto y en «Si te la roban» toca «Me la han robado»: dices dónde fue y un teléfono, y sale un cartel con su foto, la matrícula, el bastidor y lo que la distingue, que se ve sin tener Jauría. Lo pasas por WhatsApp con un botón y, si quieres, se cuenta en el chat de tus clubes. Cuando aparezca, toca «La he recuperado» y el cartel deja de verse. Para que el cartel salga completo, apunta antes el bastidor, el color y las señas: solo lo ves tú.",
    palabras: "robo robada robaron moto cartel bastidor matricula denuncia perdida antirrobo ladron",
    donde: { texto: "Ir a Mi taller", ruta: "/taller" },
  },
  {
    pregunta: "¿Puedo llevarme mis datos?",
    respuesta:
      "Sí, cuando quieras. En «Perfil» → «Tu cuenta», «Descargar mis datos» te baja un archivo con todo lo tuyo: Mi taller, tus salidas, tus puntos, tus motos, tus cuotas, tus mensajes, tus votos, las rutas que has guardado y la lista de tus fotos. Las hojas se abren con Excel, LibreOffice o Google Sheets, y lleva otro archivo completo que leen otras apps.",
    palabras: "descargar datos llevarme exportar copia guardar excel portabilidad cerrar irme otra app",
    donde: { texto: "Ir a tu cuenta", ruta: "/perfil/cuenta#mis-datos" },
  },
  {
    pregunta: "¿Cómo llevo las cuentas del club?",
    respuesta:
      "Quien lleva a los socios entra en «Junta» → «Cuentas». Ahí apunta cada gasto o ingreso con su importe, de qué es y, si quiere, la foto del ticket o la factura en PDF. Si se equivoca, toca el apunte y «Corregir este apunte»; el ticket se queda. Lo cobrado de cuotas y de inscripciones entra solo al marcar el pago. Arriba ve lo que ha entrado y salido en el año, en qué se ha ido y lo que queda en caja, y con «Sacar a Excel» se lo lleva para la asamblea. Lo primero, apunta «Lo que ya había» en la caja. Los socios no ven las cuentas.",
    palabras: "cuentas gastos ingresos corregir apunte equivocado ticket factura justificante caja saldo tesorero dinero balance asamblea contabilidad",
    donde: { texto: "Ir a Cuentas", ruta: "/cuentas" },
  },
  {
    pregunta: "¿Cómo llevo el libro de actas?",
    respuesta:
      "Quien lleva a los socios entra en «Junta» → «Libro de actas» y escribe el acta de la asamblea o de la reunión de la junta: qué reunión fue, el día, quiénes estaban, el orden del día y lo que se acordó. Se guarda como borrador y se puede corregir hasta aprobarla; al aprobarla queda cerrada en el libro con su número y ya no se cambia ni se borra (lo que haya que corregir, en la siguiente). Los socios leen las aprobadas desde «Documentos», y el libro entero se imprime o se guarda en PDF.",
    palabras: "actas acta libro asamblea reunion junta acuerdos orden del dia aprobar imprimir pdf ley",
    donde: { texto: "Ir al libro de actas", ruta: "/actas" },
  },
  {
    pregunta: "¿Qué es el libro de socios?",
    respuesta:
      "La lista de todos los que han sido socios del club, con su número por orden de alta y, si se fueron, su fecha de baja: la ley pide a las asociaciones llevarlo. Lo lleva la app sola, sin que tengas que apuntar nada. La junta lo ve en «Junta» → «Libro de socios», lo imprime o lo saca a Excel. Los aspirantes y los simpatizantes no salen, porque aún no son socios.",
    palabras: "libro socios registro altas bajas numero de socio ley asociacion listado",
    donde: { texto: "Ir al libro de socios", ruta: "/junta/libro-socios" },
  },
  {
    pregunta: "¿Para qué sirve el carné digital?",
    respuesta:
      "Para demostrar que eres del club en un bar, un taller con descuento o una concentración. Enseña el QR: quien lo escanea ve tu nombre, tu foto, tu club y si estás al día. No enseña tu teléfono.",
    palabras: "carnet carné qr descuento socio identificar",
    donde: { texto: "Ver mi carné", ruta: "/carne" },
  },
  {
    pregunta: "Somos un grupo de amigos, no un motoclub. ¿Nos vale?",
    respuesta:
      "Sí. En «Web del club», quien lo lleva elige «Un grupo de amigos que sale en moto»: desaparecen los cargos y cualquiera del grupo puede proponer una salida desde «Salidas».",
    palabras: "grupo amigos peña sin junta proponer salida",
  },
  {
    pregunta: "¿Puedo comentar una noticia?",
    respuesta: "Sí. Al final de cada noticia hay «Comentarios»: escribe y pulsa enviar. Solo los ven los socios del club.",
    palabras: "comentar opinar responder escribir noticia",
  },
  {
    pregunta: "¿Cómo me apunto a una salida?",
    respuesta: "Entra en «Salidas», abre la que quieras y pulsa «Me apunto». Si al final no puedes ir, en la misma pantalla tienes «Ya no voy».",
    palabras: "apuntarme inscribirme ruta quedada ir",
    donde: { texto: "Ir a Salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Quién ve la matrícula de mi moto?",
    respuesta:
      "Ponerla es opcional (en «Perfil» → «Mis motos»). Si la pones, la ves tú y quien organiza las salidas a las que te apuntas, por si hace falta para una reserva, un aparcamiento o un percance en ruta. No la ven el resto de compañeros, no sale en tu ficha ni en la web pública, y la quitas cuando quieras dejando el campo vacío.",
    palabras: "matricula placa privacidad quien ve moto datos",
  },
  {
    pregunta: "¿Qué es «Mi taller»?",
    respuesta:
      "Tu cuaderno de la moto. Por cada una de tus motos apuntas lo que le vas haciendo (aceite, ruedas, revisiones: qué, cuándo, con cuántos kilómetros, dónde y lo que costó) y las fechas que no se te pueden pasar: ITV, seguro, impuesto. Arriba del todo va «Tu carné de conducir», que no es de ninguna moto: pones cuándo caduca y también te avisamos. Un mes y una semana antes de que venza algo, te lo recordamos en el inicio y por correo. Cuando pases la ITV o pagues el seguro, pulsa «Hecha: renovar un año» y la fecha salta al año siguiente. Si te equivocas en un apunte, «Corregir» lo arregla sin borrarlo. En «Lo que vence» cada fecha lleva su cuenta atrás y una raya de color: roja si faltan menos de 15 días o ya venció, naranja si faltan menos de 60 y verde si hay tiempo; arriba va lo que vence antes. Está en «Perfil» → «Mi taller» y en su cuadro del inicio, que te dice lo próximo que vence. Si aún no has apuntado nada, toca ese cuadro: te preguntamos la ITV, el seguro y el carné de uno en uno, y lo que no sepas lo saltas. Es privado del todo: solo lo ves tú.",
    palabras: "taller carne carnet permiso conducir caduca mantenimiento itv seguro revision aceite ruedas cuaderno gastos vence caduca papeles impuesto renovar pasada corregir editar apunte",
  },
  {
    pregunta: "Tengo más de una moto. ¿Puedo ponerlas todas?",
    respuesta:
      "Sí, hasta 6. En «Perfil» → «Mis motos» añades cada una con su nombre, su tipo y su foto. Una es la principal: la que sale junto a tu nombre en las salidas y en el carné. Las demás salen en tu ficha. Cambias de principal cuando quieras con «Hacerla mi moto principal». En las salidas que son solo para ciertos tipos de moto vale cualquiera de las tuyas.",
    palabras: "motos varias garaje segunda otra moto principal cambiar añadir quitar",
  },
  {
    pregunta: "No me deja apuntarme a una salida",
    respuesta:
      "Puede que esté completa, cancelada o que ya haya pasado. Si está completa, pulsa «Avísame si queda sitio»: si alguien se borra, te avisamos en la campana y por correo, y el primero que se apunte se lo queda. Algunas salidas son solo para ciertos tipos de moto: pon el tipo de la tuya en «Perfil» → «Mis motos». Los simpatizantes no se apuntan desde la app, pero sí se inscriben en las salidas abiertas que tienen inscripción.",
    palabras: "error no puedo plazas completa tipo moto simpatizante lista espera sitio hueco avisame inscripcion",
  },
  {
    pregunta: "¿Dónde es el punto de encuentro y cómo llego?",
    respuesta: "En el detalle de la salida hay un mapa con el punto y botones para llegar con Google Maps, Waze o Apple Maps. El mapa se ve claro u oscuro según el tema de la app; con su botón lo cambias mientras lo miras.",
    palabras: "mapa ubicación quedar sitio google maps waze navegador",
  },
  {
    pregunta: "¿Cómo descargo la ruta para mi GPS?",
    respuesta: "En el detalle de la salida, si quien organiza puso la ruta, tienes «Descargar la ruta (GPX)». Se abre con casi cualquier GPS o app de rutas. Si no llevas GPS, «Seguir la ruta con Google Maps» te lleva hasta el comienzo y luego por la ruta, pasando por ocho puntos de ella; entre punto y punto va por donde diga Google, así que para ir clavado, el GPX.",
    palabras: "gpx gps track garmin calimoto wikiloc descargar google maps navegar seguir ruta voz",
  },
  {
    pregunta: "¿Cómo comparto mi ubicación durante la salida?",
    respuesta:
      "Desde 2 horas antes de la salida, en su pantalla aparece «Compartir mi ubicación». El móvil te pide permiso y tu posición se ve en el mapa de la salida. Solo funciona con esa pantalla abierta (con la app de Android, también con el móvil bloqueado). La ven solo quienes van a esa salida y quien la organiza, y se borra al dejar de compartir o, como mucho, a las 6 horas.",
    palabras: "directo en vivo localización gps seguir donde va cada uno quien ve privacidad borra",
  },
  {
    pregunta: "¿Cómo subo fotos de una salida?",
    respuesta: "Cuando la salida ya ha empezado, en su pantalla aparece «Fotos de la salida». Puedes subir 6 de cada vez. Las tuyas las puedes borrar tú.",
    palabras: "galería imágenes fotos subir álbum",
  },
  {
    pregunta: "¿Qué es la moto del día?",
    respuesta: "Después de cada salida, quienes fueron votan la moto que más les gustó (la tuya no vale). Puedes cambiar tu voto tocando otra. Cuántos votos lleva cada moto lo ves después de votar.",
    palabras: "votar votación concurso moto bonita",
  },
  {
    pregunta: "¿Cómo funciona el ranking?",
    respuesta:
      "El ranking: puntos por salir a rodar, con una liga que empieza de cero cada año y tu rango de siempre. Cuentan las salidas oficiales y las rutas libres que se confirman (las hace oficiales un jefe de ruta que fue, o al menos 3 marcan «Estoy aquí»). Los kilómetros solo suman en las oficiales. Lo que vale cada cosa está en el ranking → «Cómo se ganan puntos».",
    palabras: "puntos clasificación quién va más",
    donde: { texto: "Ver el ranking", ruta: "/ranking" },
  },
  {
    pregunta: "¿Cómo se pasa lista en una salida?",
    respuesta:
      "Quien organiza salidas, cuando la salida ya ha empezado, ve «Pasar lista» en su pantalla. Quita la marca a quien no vino y pulsa «Guardar la lista». Se puede corregir después.",
    palabras: "asistencia fue no vino lista jefe de ruta",
  },
  {
    pregunta: "¿Cómo cambio mi foto, mi moto o mi mote?",
    respuesta: "En «Perfil» pones tu foto, la de tu moto, su tipo, tu mote y unas líneas sobre ti. El mote es lo que verán los demás en vez de tu nombre.",
    palabras: "perfil foto avatar moto mote apodo nombre datos",
    donde: { texto: "Ir a mi perfil", ruta: "/perfil" },
  },
  {
    pregunta: "¿Quién ve mi teléfono y mi contacto de emergencia?",
    respuesta:
      "Tu teléfono lo ven los demás socios solo si lo marcas para enseñarlo; la junta y los jefes de ruta lo ven siempre. El contacto de emergencia solo lo ven la junta y los jefes de ruta.",
    palabras: "privacidad teléfono emergencia datos personales quién ve",
  },
  {
    pregunta: "¿Cómo cambio mi contraseña?",
    respuesta:
      "En «Perfil» → «Tu cuenta». Pide la actual y la nueva (8 caracteres como mínimo). No valen las de siempre («12345678», «password»…), ni una que lleve tu email dentro, ni una que haya salido en filtraciones de otras webs: para saberlo solo se consulta un trocito de su huella, nunca la contraseña. Lo mejor: tres palabras que te acuerdes y que no uses en otro sitio. Al cambiarla se cierra tu sesión en los demás dispositivos.",
    palabras: "contraseña clave password cambiar segura floja no me deja filtrada",
    donde: { texto: "Ir a tu cuenta", ruta: "/perfil/cuenta" },
  },
  {
    pregunta: "No me llega un correo de Jauría, ¿qué hago?",
    respuesta:
      "Mira primero en «Correo no deseado» y en «Promociones»: los manda no-responder@jauria.club. El de la contraseña tarda un minuto; si en cinco no está, pídelo otra vez y comprueba que el email es con el que entras. Los de salidas y recordatorios se encienden y se apagan en «Avisos» → «Por correo», y no salen hasta que confirmas tu email. Si sigue sin llegar, escríbenos desde «Avisar de un problema» o díselo a quien lleva tu club o grupo.",
    palabras: "correo email no llega spam promociones no deseado contraseña recuperar olvidada recordatorio invitación confirmar avisos bandeja",
  },
  {
    pregunta: "¿Puedo entrar con mi cuenta de Google?",
    respuesta:
      "Sí. En «Entrar», toca «Continuar con Google» y elige tu cuenta: si tu cuenta de Jauría usa el mismo correo que tu Google, entras sin contraseña. Para la primera vez, abre la invitación o el enlace de tu club o grupo y toca ahí «Continuar con Google»: te crea la cuenta con tu nombre y tu correo de Google, sin contraseña nueva y sin tener que confirmar el correo. Si alguna vez quieres entrar también con email y contraseña, ponte una en «Perfil» → «Tu cuenta» → «Tu contraseña». Y si quieres borrar la cuenta, no te pide contraseña: basta con haber entrado con Google hace menos de 10 minutos.",
    palabras: "google gmail entrar login registrarse crear cuenta sin contraseña rápido",
  },
  {
    pregunta: "¿Puedo pedir un código del móvil al entrar (verificación en dos pasos)?",
    respuesta:
      "Sí. En «Perfil» → «Tu cuenta» → «Verificación en dos pasos», toca «Activarla» y escanea el código QR con Google Authenticator o Microsoft Authenticator (gratis). Desde entonces, al entrar te pedimos la contraseña y las 6 cifras de la app: si alguien se hace con tu contraseña, sin tu móvil no ve nada. Es opcional: tú decides si la activas, y te la recomendamos si llevas el club. Si entras con Google no te pide el código, porque ya te protege Google (activa también allí su verificación en dos pasos). Si pierdes el móvil, escribe a hola@jauria.club desde el correo de tu cuenta y te la quitamos.",
    palabras: "verificación dos pasos código móvil authenticator google microsoft seguridad 2fa doble factor proteger cuenta hackeo robar contraseña",
    donde: { texto: "Ir a tu cuenta", ruta: "/perfil/cuenta#dos-pasos" },
  },
  {
    pregunta: "He olvidado mi contraseña",
    respuesta:
      "En la pantalla de «Entrar», toca «¿Se te ha olvidado la contraseña?», escribe tu email (si lo acabas de poner al entrar, ya sale escrito), pulsa «Mandarme el enlace» y te llega un correo con un enlace para poner una nueva. Si no te llega, mira en «Correo no deseado» o pide ayuda a quien lleva tu club.",
    palabras: "olvidé recuperar contraseña no puedo entrar acceso",
    donde: { texto: "Recuperar la contraseña", ruta: "/recuperar", fuera: true },
  },
  {
    pregunta: "¿Se puede ver en claro, con el fondo blanco?",
    respuesta:
      "Sí. En «Perfil» → «Cómo se ve» eliges «Claro», «Oscuro» o «Como el móvil» (lo de partida: se pone clara u oscura según lo que tengas en el móvil, y cambia sola si tu móvil pasa a oscuro por la noche). Se guarda en ese móvil.",
    palabras: "claro oscuro modo tema blanco negro fondo apariencia noche dia colores",
  },
  {
    pregunta: "¿Dónde está la ayuda o el botón de claro y oscuro que había arriba?",
    respuesta:
      "En «Perfil», en el menú de abajo: ahí tienes «Cómo se ve» (claro, oscuro o como el móvil) y la «Ayuda». Arriba ya solo están el escudo, el nombre y la campana de avisos, para dejar más sitio a lo demás. En el ordenador siguen también en el menú de la izquierda, arriba del todo, junto a la campana. Si la pantalla es baja (un portátil), lo de «Más» va en dos columnas para que se vea todo sin bajar.",
    palabras: "donde esta ayuda arriba cabecera boton claro oscuro luna sol tema desaparecido no encuentro cambiado nuevo diseño",
    donde: { texto: "Ir a mi perfil", ruta: "/perfil" },
  },
  {
    pregunta: "¿Cómo instalo la app en el móvil?",
    respuesta: "Tienes el paso a paso para iPhone y Android en «Cómo instalarla». Queda como una app más en tu pantalla de inicio. En Android también puedes descargar la app como archivo (APK) desde esa misma página, en «Descargar para Android»: no es de Google Play, pero se actualiza sola porque por dentro es la misma Jauría. Si el móvil avisa de «origen desconocido» o Play Protect dice «app no reconocida», los pasos para seguir están ahí.",
    palabras: "instalar descargar icono pantalla inicio iphone android apk archivo google play play store tienda origen desconocido play protect",
    donde: { texto: "Cómo instalarla", ruta: "/instalar", fuera: true },
  },
  {
    pregunta: "¿Qué significa «Lo he leído» en las noticias?",
    respuesta: "Al final de cada noticia puedes marcar «Lo he leído». Así la junta sabe que el aviso te ha llegado. Las que no has marcado salen como «Sin leer» en el inicio.",
    palabras: "noticias leído aviso sin leer",
  },
  {
    pregunta: "¿Cómo reacciono a un mensaje del chat?",
    respuesta:
      "Mantén pulsado el mensaje (en el ordenador, la carita que sale a su lado) y elige 👍 🔥 😂 ❤️ 🏍️ o 👏. Debajo del mensaje se ve cuántos han puesto cada una. Para quitar la tuya, tócala otra vez. Ahí mismo tienes también «Responder», «Copiar», «Reportar» y, si es tuyo, «Borrar».",
    palabras: "reaccion reacciones emoji me gusta pulgar fuego corazon chat mantener pulsado",
    donde: { texto: "Ir al chat", ruta: "/chat" },
  },
  {
    pregunta: "¿Quién es «Equipo de Jauría» en el chat?",
    respuesta:
      "Somos quienes hacemos y llevamos Jauría. A veces escribimos en el chat de un club o un grupo para dar la bienvenida, avisar de algo o echar una mano: el mensaje sale con un escudo, «Equipo de Jauría» junto al nombre y un borde de color. No somos del club: al tocar el nombre o la foto se abre «Novedades», donde Javi cuenta quién es y qué va cambiando. Puedes contestar ahí mismo, como a cualquiera.",
    palabras: "equipo jauria administrador administracion quien escribe chat mensaje desconocido soporte",
    donde: { texto: "Ir al chat", ruta: "/chat" },
  },
  {
    pregunta: "¿Cómo uso el chat?",
    respuesta:
      "«Chat» está en el menú de abajo. Hay un canal general para todo el club (y otro solo para la junta), en cada salida «Dudas sobre la salida» y, en cada noticia, sus comentarios. Si pegas el enlace de una salida, sale su tarjeta con la fecha y el nombre. Cuando alguien está escribiendo, lo pone debajo de los mensajes. Puedes borrar tus mensajes; la junta modera.",
    palabras: "chat mensajes hablar escribir conversación grupo",
    donde: { texto: "Ir al chat", ruta: "/chat" },
  },
  {
    pregunta: "¿Dónde veo las salidas pasadas?",
    respuesta: "En «Salidas» → «Calendario». Cada mes tiene sus salidas; desde ahí llegas a las fotos y a la moto del día de las ya celebradas.",
    palabras: "calendario historial antiguas pasadas mes",
    donde: { texto: "Ver el calendario", ruta: "/calendario" },
  },
  {
    pregunta: "¿Cómo invito a alguien al club?",
    respuesta:
      "Quien gestiona socios (la junta) va a «Junta» → «Invitar» y elige a quién. «A todo el grupo de WhatsApp»: te sale el mensaje escrito, con un solo enlace para todos y la próxima salida si la hay; lo retocas, lo mandas y lo fijas arriba del grupo. «A una persona»: pones su nombre y le mandas su invitación por WhatsApp; si pones su correo, le llega sola y la pantalla te lo dice. «A quien tengo delante»: un código grande para que lo enfoque con su móvil. El enlace para todos vale 90 días; ves hasta cuándo, cuánta gente ha entrado y cuántas veces se ha abierto sin cuenta, y puedes alargarlo, cambiarlo o cerrarlo. Si lo abren y no entran, pregunta quién se ha atascado y mándale una invitación a su nombre. En «Invitaciones sin usar» ves si ya la ha abierto («Abierta») o no («Sin abrir»).",
    palabras: "invitar meter gente mensaje codigo nuevo socio alta enlace whatsapp qr correo email abierta sin abrir vista recordar entrada caduca caducado 90 días alargar",
  },
  {
    pregunta: "Me invitan a otro club o grupo y ya tengo cuenta, ¿me hago otra?",
    respuesta:
      "No. Una cuenta vale para todos tus clubes y grupos. Al abrir la invitación o el enlace, toca «Ya tengo cuenta: entrar», entra con tu email y tu contraseña de siempre y vuelves a la invitación para unirte con un toque. Si ya tenías Jauría abierta en el móvil, ni eso: sale directamente «Unirme».",
    palabras: "invitacion otro club grupo cuenta nueva otra registrarme registro ya tengo entrar unirme varios",
  },
  {
    pregunta: "Estoy en varios clubes, ¿cómo cambio de uno a otro?",
    respuesta: "Toca el nombre del club arriba del todo (en el ordenador, el del menú de la izquierda): sale la lista de tus clubes y grupos y vas al que quieras de un toque. También desde «Perfil» → «Cambiar de club o grupo». Y en «Inicio», en «En tus otros clubes y grupos», ves las próximas salidas de los demás sin cambiar de club.",
    palabras: "varios clubes grupos cambiar club otro lista salidas",
    donde: { texto: "Ir a mi perfil", ruta: "/perfil" },
  },
  {
    pregunta: "Algo no funciona, ¿a quién aviso?",
    respuesta: "En «Perfil» → «Avisar de un problema o pedir ayuda». El aviso llega a quienes llevan Jauría y la respuesta la ves en esa misma pantalla.",
    palabras: "error fallo problema bug soporte ayuda contacto",
    donde: { texto: "Avisar de un problema", ruta: "/avisar" },
  },
  {
    pregunta: "Alguien ha subido una foto o un mensaje que no toca, ¿qué hago?",
    respuesta:
      "Repórtalo: en el chat, mantén pulsado el mensaje y toca «Reportar»; en la galería, la banderita de la foto; en una ficha, una salida o una noticia, «Reportar». Le llega a la junta, que lo ve en «Junta» → «Reportes» y puede borrarlo al momento. Quien lo subió no sabe quién lo reportó.",
    palabras: "reportar denunciar foto obscena ofensivo mensaje insulto spam borrar moderar reportar",
  },
  {
    pregunta: "¿Cómo dejo de ver a alguien que me molesta?",
    respuesta:
      "En su ficha (Socios → su nombre), toca «Bloquear». Dejas de ver sus mensajes y sus fotos, y esa persona no se entera. Se quita igual, con «Desbloquear».",
    palabras: "bloquear molesta acoso no ver ignorar silenciar",
    donde: { texto: "Ver socios", ruta: "/socios" },
  },
  {
    pregunta: "¿Cómo retira la junta una foto o un mote de un perfil?",
    respuesta:
      "Quien gestiona socios abre la ficha de esa persona y tiene «Retirar su foto», «Retirar la foto de su moto» y «Retirar sus textos», y en «Sus otras motos», «Retirar la foto» bajo cada una. Se borra al momento y queda anotado. Si hace falta, también puede darle de baja.",
    palabras: "moderar retirar foto perfil mote junta quitar obscena moto motos otras",
  },
  {
    pregunta: "¿Cómo me salgo del club o borro mi cuenta?",
    respuesta:
      "En «Perfil» → «Tu cuenta»: «Dejar el club» te saca de este club (y de las salidas que vienen) y «Borrar mi cuenta» lo borra todo, tus fotos incluidas, y no se puede deshacer. Si eres el único presidente, antes tienes que pasar el cargo a otro.",
    palabras: "salir salgo salirme irme irse marcharme dejar dejarlo club grupo baja darme borrar borro eliminar quitar cuenta datos privacidad",
    donde: { texto: "Ir a tu cuenta", ruta: "/perfil/cuenta" },
  },
  {
    pregunta: "¿Hasta cuándo puedo subir fotos, votar o pasar lista?",
    respuesta: "Desde que empieza la salida y durante los 14 días siguientes. Después, la salida queda cerrada tal como está.",
    palabras: "plazo días fotos votar pasar lista tarde cerrada",
  },
  {
    pregunta: "¿Cómo organizo una concentración o un evento con inscripción?",
    respuesta:
      "Crea la salida (oficial) y, arriba en la salida, en «Prepara la salida» → «Inscripción», te pregunta paso a paso (también se puede en «Editar o cancelar la salida» → «Inscripción»): precio, cómo se paga (Bizum, transferencia…), plazas, fecha límite y si pides talla de camiseta o comida. Los socios se inscriben desde la salida y, si es abierta, cualquiera desde la web del club sin cuenta. En «Ver los inscritos» marcas quién ha pagado, ves las camisetas por talla y lo sacas a Excel. La app no cobra.",
    palabras: "inscripcion inscribirse concentracion evento camiseta talla cena comida precio pagar pagado excel lista inscritos acompañante paso a paso abrir",
  },
  {
    pregunta: "¿Cómo me inscribo en un evento del club?",
    respuesta:
      "Abre la salida y, en «Inscripción», rellena la talla o la comida si lo piden y pulsa «Inscribirme»: quedas también apuntado. Paga como diga la organización y ella lo marcará. Mientras no esté pagada, puedes quitar tu inscripción.",
    palabras: "inscribirme inscripcion evento concentracion pagar camiseta quitar",
  },
  {
    pregunta: "¿Qué son los descuentos?",
    respuesta:
      "Talleres, tiendas, bares o gasolineras que colaboran con el club y hacen descuento a los socios. Para conseguirlo, enseña tu carné digital (el comercio puede escanear el QR para ver que estás al día). Los añade la junta en «Descuentos»; los que marque, salen también en la web del club.",
    palabras: "descuentos comercios amigos patrocinador patrocinadores taller tienda bar carne colaboradores",
    donde: { texto: "Ver los comercios", ruta: "/comercios" },
  },
  {
    pregunta: "¿Dónde están los estatutos, las actas o el seguro del club?",
    respuesta:
      "En «Documentos» (en «Perfil» o en el menú). Los sube la junta y se abren solo desde la app; algunos pueden ser solo para la junta. Valen PDF, fotos, Word y Excel de hasta 4 MB. Al subirlo, si el nombre del fichero lo dice («estatutos», «acta», «póliza»…), sale ya marcado qué es; se cambia con un toque.",
    palabras: "documentos estatutos actas seguro poliza normas cuentas pdf fichero subir",
    donde: { texto: "Ver los documentos", ruta: "/documentos" },
  },
  {
    pregunta: "¿Cómo enciendo o apago cosas del club (sede, nevera, material, normas, buzón, cuotas)?",
    respuesta:
      "Quien administra el club entra en su panel y toca «Lo que usa el club». Marca lo que os sirve y «Guardar». Lo que apagas desaparece de los menús y pantallas de todos, sin borrar nada: si lo vuelves a encender, sigue como estaba.",
    palabras: "lo que usa el club funciones encender apagar activar desactivar sede nevera material normas buzon cuotas personalizar quitar menu",
  },
  {
    pregunta: "¿Cómo sé si la sede está abierta? ¿Cómo la abro?",
    respuesta:
      "Cuando está abierta, sale arriba del todo en «Inicio», en verde, con «Estoy en la sede» a un toque. En «Sede» (en «Lo demás» del inicio) pone si está abierta o cerrada, quién la abrió y a qué hora se cierra sola. Cuando alguien la abre, te llega un aviso en la app (nunca un correo; lo puedes apagar en «Avisos»). Si tienes llave, la abres y la cierras con un botón. Las llaves las da la junta en esa misma pantalla. Al llegar, toca «Estoy en la sede» y al irte «Me voy»: así todos saben quién hay. Si el club pone aforo, cuando se llena no deja entrar a más; al cerrar la sede salen todos de la lista.",
    palabras: "sede local abrir cerrar abierta cerrada llave llaves registro quien abrio aforo dentro entrar salir estoy me voy",
    donde: { texto: "Ver la sede", ruta: "/sede" },
  },
  {
    pregunta: "¿Cómo apunto lo que cojo de la nevera?",
    respuesta:
      "En «Nevera» toca la foto de lo que has cogido: queda apuntado y te dice cuánto llevas. Si te has equivocado, «Deshacer» (los primeros 10 minutos). Luego se lo pagas a la junta y lo marcan como pagado. La junta pone los productos, con foto y precio, en «Cambiar productos y precios». En Android, si el producto tiene su código de barras puesto, también vale «Escanear el código de barras» y apuntar a la lata.",
    palabras: "nevera bebida cerveza refresco agua consumo apuntar deber deuda pagar productos precio reponer inventario escanear codigo barras camara",
    donde: { texto: "Ir a la nevera", ruta: "/nevera" },
  },
  {
    pregunta: "¿Quién tiene la banderola? ¿Cómo me llevo material del club?",
    respuesta:
      "Si tu club usa «Material», en «Material» (en «Lo demás» del inicio) está lo que tiene el club, con su foto, cuántos hay y dónde se guardan. Si te llevas algo, toca «Me lo llevo» (y cuántos, si hay varios): todos ven que lo tienes tú y desde cuándo. Al traerlo, «Lo devuelvo». La junta apunta el material en «Cambiar» y puede apuntar o devolver por otro.",
    palabras: "material banderola carpa chalecos pegatinas herramientas prestar prestado llevar devolver inventario stock objetos quien lo tiene",
    donde: { texto: "Ver el material", ruta: "/material" },
  },
  {
    pregunta: "¿Qué son los puntos de las normas? ¿Cuántos me quedan?",
    respuesta:
      "Si tu club usa «Normas con puntos», cada uno empieza con los mismos puntos (15, si el club no dice otra cosa). Saltarse una norma puede quitar puntos: lo apunta la junta y te llega un aviso. Los tuyos los ves en tu carné y en «Normas»; solo los ves tú y la junta. Vuelven solos al año. Si no estás de acuerdo con una falta, en «Normas» toca «Dar mi versión»: le llega a la junta, que puede quitarla. Cuando la junta cambia las normas, te avisamos para que las leas y toques «Las he leído».",
    palabras: "normas puntos carne falta faltas sancion reglamento norma quitar recuperar version alegar leido aceptar",
    donde: { texto: "Ver las normas", ruta: "/normas" },
  },
  {
    pregunta: "¿De verdad el buzón es anónimo?",
    respuesta:
      "Sí. En «Buzón» escribes a toda la junta o solo a la presidencia, y nadie del club puede ver quién lo envía, ni la junta ni la presidencia. La app lo guarda solo para enseñarte a ti la respuesta y para que nadie mande más de 5 al día. Por eso no lleva fotos: una foto puede delatar quién la hizo.",
    palabras: "buzon anonimo denuncia queja sugerencia junta presidente secreto quien",
    donde: { texto: "Ir al buzón", ruta: "/buzon" },
  },
  {
    pregunta: "¿Cómo saco la lista de socios o las cuotas a Excel?",
    respuesta:
      "En «Junta» → «Socios», «Sacar la lista a Excel». En «Cuotas», «Sacar las cuotas a Excel». En «Cuotas», «Recordar» debajo de quien no ha pagado le manda un WhatsApp ya escrito, y «Recordarlo a todos en el grupo» deja un solo mensaje, sin nombres, para pegar en el grupo del club.",
    palabras: "excel lista socios exportar descargar cuotas recordar whatsapp deber pendiente",
    donde: { texto: "Ir a cuotas", ruta: "/cuotas" },
  },
  {
    pregunta: "¿Cómo hablo con el grupo durante la ruta?",
    respuesta:
      "En la salida, desde 2 horas antes hasta 14 después, quien va tiene «Hablar en ruta». Si el club ha puesto una llamada de WhatsApp o un grupo de BT Talk, el botón grande la abre. Además están los mensajes de voz de Jauría: conecta el móvil al intercomunicador del casco, ponlo en el soporte y pulsa «Escuchar los mensajes»: lo que digan los demás te suena solo. Para hablar, mantén pulsado el botón grande y suéltalo al acabar (con guantes, tócalo una vez para empezar y otra para mandar); como mucho 30 segundos. Funciona con la pantalla de la salida abierta: mientras escuchas no se apaga. Los mensajes quedan también en las dudas de la salida.",
    palabras: "radio hablar voz walkie intercomunicador casco auricular bluetooth mensaje de voz microfono grupo ruta escuchar",
  },
  {
    pregunta: "¿Puedo oír y hablar por la radio de Jauría con el móvil bloqueado?",
    respuesta:
      "Sí, con la app de Android. En la salida, en «Hablar en ruta», pulsa «Radio con el móvil bloqueado» y di que sí al micrófono. Desde ahí puedes bloquear el móvil: los mensajes de los demás te suenan solos por el casco (bajando la música un momento). Para hablar, pulsa el botón de pausa del intercomunicador o «Hablar» en el aviso del móvil, habla y púlsalo otra vez para mandar (como mucho 30 segundos). Oirás un pitido al empezar y otro cuando ha llegado; si suena un pitido grave, no se ha mandado. Si el casco tiene micrófono, graba con el suyo. Se apaga sola al acabar la salida, con «Ya estoy en casa» o con «Apagar» en el aviso. Si el botón del casco cambia la canción en vez de hablar, para la música un momento: el botón va a la última app que ha sonado. En el iPhone todavía no se puede.",
    palabras: "radio bloqueado bolsillo pantalla apagada boton casco intercomunicador pausa hablar walkie apk android pitido microfono segundo plano",
  },
  {
    pregunta: "¿Qué correos me manda Jauría y cómo los quito?",
    respuesta:
      "Te escribimos para lo importante: la invitación de tu club, la bienvenida, las salidas nuevas, las canceladas y las que cambian de día, hora o sitio, el recordatorio la tarde antes de cada salida a la que vas (si se espera lluvia, tormenta, viento fuerte, frío o niebla en la ruta, te lo dice ya en el asunto) y las respuestas a tus avisos. Si puedes crear salidas en tu club y lleva más de diez días sin ninguna por delante, un martes te llega un aviso para poner la próxima (como mucho uno al mes, y no si has entrado esos días). Eliges cuáles quieres en «Avisos» (la campana) → «Por correo», o tocando «No quiero recibir estos correos» al pie de cualquiera. Los de tu cuenta (recuperar la contraseña) llegan siempre. Si no te llegan, mira en la carpeta de spam y marca que no lo es.",
    palabras: "correo email mail emails correos avisos recordatorio lluvia tiempo mañana baja darse de baja spam no me llegan notificaciones novedades resumen mi taller",
    donde: { texto: "Ir a los avisos", ruta: "/avisos#correo" },
  },
  {
    pregunta: "¿Me entero si cambian una salida a la que voy?",
    respuesta:
      "Sí. Si quien la lleva le cambia el día, la hora o el punto de encuentro, o la vuelve a poner en pie después de cancelarla, te sale en la campana («Ha cambiado: mira el día, la hora y el sitio»), en el móvil si tienes los avisos encendidos y por correo. Al abrir la salida lo ves ya cambiado. Si es la salida de otro club, te sale igual, en la campana del club o grupo desde el que te apuntaste, y te lleva a «Con otros clubes». Si eres tú quien la cambia, a ti no te llega.",
    palabras: "cambio cambia cambiado hora dia fecha punto encuentro sitio retrasa adelanta avisan aviso entero vuelve cancelada",
    donde: { texto: "Ver las salidas", ruta: "/salidas" },
  },
  {
    pregunta: "¿Podemos hablar en ruta con el móvil bloqueado (llamada de WhatsApp)?",
    respuesta:
      "Sí, y gratis. Quien lleva el club crea una vez en WhatsApp un enlace de llamada (pestaña «Llamadas» → «Crear enlace de llamada» → «Voz») y lo pega en «Junta» → «Hablar en ruta». Desde entonces, en cada salida, a quien va le sale el botón «Entrar en la llamada del club»: abre la llamada de WhatsApp, que sigue aunque bloquees el móvil o abras Google Maps y suena por el intercomunicador. Caben hasta 32. También vale un canal de Zello (pulsar para hablar), Telegram, Discord o Google Meet.",
    palabras: "radio llamada whatsapp zello telegram discord meet bloqueado bolsillo segundo plano gratis hablar intercomunicador casco walkie",
    donde: { texto: "Ir al panel", ruta: "/junta" },
  },
  {
    pregunta: "¿Podemos usar BT Talk (Midland) para hablar en ruta?",
    respuesta:
      "Sí. BT Talk no tiene enlace para entrar: cada uno la instala, se registra con su email y su teléfono (el mismo que tiene en Jauría) y marca en su Perfil «Tengo BT Talk». Quien lo monta va a «Junta» → «Hablar en ruta», descarga los contactos de quien la tiene, los guarda en su móvil y crea el grupo en BT Talk eligiéndolos (solo salen los que tienen la app); a cada uno le llega un aviso para entrar. Después escribe el nombre del grupo en Jauría. En cada salida, a quien va le sale «Abrir BT Talk» (en Android abre la app; en iPhone, ábrela tú).",
    palabras: "bttalk bt talk midland radio intercomunicador casco grupo bloqueado hablar ruta tengo instalar contactos",
    donde: { texto: "Ir al panel", ruta: "/junta" },
  },
  {
    pregunta: "Nos hablamos con los intercomunicadores del casco: ¿tenemos que configurar algo?",
    respuesta:
      "No. Quien lleva el club va a «Junta» → «Hablar en ruta» y toca «Usamos nuestros intercomunicadores». Con eso, en las salidas deja de salir lo de hablar en ruta (ni botón de llamada ni mensajes de voz de Jauría), y el paso de «Pon en marcha tu club» queda hecho. Si algún día queréis una llamada de WhatsApp o BT Talk, se pone en el mismo sitio.",
    palabras: "intercom intercomunicador intercomunicadores cardo sena midland casco emparejados hablar ruta radio no configurar nada quitar",
    donde: { texto: "Ir al panel", ruta: "/junta" },
  },
  {
    pregunta: "Tengo un problema en ruta, ¿cómo aviso?",
    respuesta:
      "En la salida, desde 2 horas antes hasta 14 después, pulsa «Tengo un problema en ruta» y toca lo que pasa (avería, pinchazo, caída…). Se escribe en las dudas de la salida con tu ubicación y les llega el aviso. Salen también tus coordenadas en grande, para decirlas si llamas; si no hay cobertura, lo escrito queda listo para WhatsApp. Tienes a mano WhatsApp y llamar a quien organiza (si enseña su teléfono) y el 112.",
    palabras: "problema averia pinchazo caida accidente emergencia sos ayuda ruta perdido gasolina 112",
  },
  {
    pregunta: "Necesito parar (gasolina, descansar…), ¿cómo lo digo sin llamar a nadie?",
    respuesta:
      "En la salida, mientras dura la ruta, pulsa «Pedir parada» y toca el motivo: gasolina, descansar, baño o beber y comer. Se escribe en las dudas de la salida y les llega el aviso a quienes van. No es una emergencia: para eso está «Tengo un problema en ruta».",
    palabras: "parar parada pedir gasolina reserva descansar cansado baño beber comer avisar ruta",
  },
  {
    pregunta: "¿Hay un resumen del año para la asamblea?",
    respuesta:
      "Sí: «Resumen del año» (en el menú o en el panel de la junta). Salidas, km, cuánta gente fue, socios nuevos, noticias, fotos, la salida con más gente y el podio del ranking; la junta ve también lo cobrado en cuotas. Se puede imprimir, guardar en PDF o compartir en una imagen con las cifras, sin nombres, para WhatsApp. El 1 de enero, a las 11, te avisa la campana de que ya está el del año que termina.",
    palabras: "resumen año anual asamblea memoria estadisticas imprimir pdf balance compartir imagen whatsapp enero",
    donde: { texto: "Ver el resumen", ruta: "/resumen" },
  },
];

/** Minúsculas y sin tildes, para buscar sin preocuparse de cómo se escribe. */
/** Un número como se lee en España, con punto de miles también en los de cuatro cifras (1.600). */
const conPuntos = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Las preguntas con lo que vale cada cosa en el ranking según los ajustes de la administración. */
/**
 * Los temas de la ayuda: con el buscador vacío, las preguntas salen agrupadas así (en este orden). Van por el texto
 * de la pregunta para no tocar cada entrada; la que no esté en ningún tema sale al final, en «Otras preguntas».
 */
export const TEMAS_DE_AYUDA: { tema: string; enGrupo?: string; preguntas: string[] }[] = [
  {
    tema: "Antes de salir",
    preguntas: [
      "¿Cómo creo una salida rápido?",
      "No tengo la ruta en GPX: ¿puedo dibujarla en el mapa?",
      "¿Puedo repetir una ruta que ya hicimos otra vez?",
      "¿Qué es «Prepara la salida»?",
      "¿Qué es «Antes de salir» y dónde está?",
      "¿Cómo digo quién abre, quién cierra y quién lleva el botiquín en una salida?",
      "¿Cómo paso una ruta de Kurviger, Google Maps o Calimoto a una salida?",
      "¿Cómo se calcula a qué hora pasamos por cada sitio y dónde paramos a comer?",
      "¿Cómo pongo las paradas de siempre sin escribirlas cada vez?",
      "¿Dónde están los botones para compartir una salida?",
      "¿Cómo comparto una salida como imagen en WhatsApp o en historias?",
      "¿De dónde sale el tiempo que veo en una salida?",
      "¿Qué es «Según la DGT» en una salida?",
      "¿Jauría avisa de los radares?",
      "¿De dónde salen las gasolineras y los precios de una salida?",
      "¿Cómo sé cuánto sube y baja una ruta?",
      "¿Por qué se ha cancelado sola una salida?",
      "Me ha llegado «Falta el punto en el mapa»: ¿qué hago?",
      "¿Cómo abro a todo el mundo una salida que ya está creada?",
      "¿Qué ve de nuestras salidas quien entra en la web del club?",
      "Ya tengo cuenta: ¿tengo que rellenar mis datos para ir a la salida de otro club?",
      "¿Puedo proponer yo una ruta?",
      "¿Las rutas libres dan puntos?",
      "¿Cómo comparto una salida en WhatsApp, Telegram o Facebook?",
      "¿Qué es «Me interesa» en una salida?",
      "¿Cómo me apunto a una salida?",
      "No me deja apuntarme a una salida",
      "¿Dónde es el punto de encuentro y cómo llego?",
      "¿Cómo descargo la ruta para mi GPS?",
      "¿Dónde veo las salidas pasadas?",
      "¿Hasta cuándo puedo subir fotos, votar o pasar lista?",
      "¿Cómo organizo una concentración o un evento con inscripción?",
      "¿Cómo me inscribo en un evento del club?",
      "No sabemos por dónde ir: ¿Jauría nos propone una ruta?",
      "¿Puedo buscar una ruta sin montar una salida, o pasársela a un amigo que no está en Jauría?",
      "¿Cómo sabe Jauría si una ruta tiene muchas curvas?",
      "¿Puedo ir a la salida de otro club sin hacerme de él?",
      "¿Pueden decir que van a una salida sin tener cuenta?",
    ],
  },
  {
    tema: "En ruta",
    preguntas: [
      "¿Puedo ver la salida si en la ruta no hay cobertura?",
      "¿Cómo me entero si alguien se queda atrás en la ruta?",
      "¿Cómo sé, en plena ruta, si falta alguien del grupo?",
      "¿Qué es el «Modo en ruta»?",
      "Me uno a la ruta por el camino: ¿cuenta?",
      "¿Para qué sirve «Ya estoy en casa»?",
      "¿Se sigue compartiendo mi ubicación con el móvil bloqueado?",
      "¿Para qué sirve «Estoy aquí»?",
      "¿Cómo aviso de gravilla, obras o un peligro en la carretera?",
      "¿Cómo comparto mi ubicación durante la salida?",
      "¿Cómo subo fotos de una salida?",
      "¿Qué es la moto del día?",
      "¿Cómo se pasa lista en una salida?",
      "¿Cómo hablo con el grupo durante la ruta?",
      "¿Puedo oír y hablar por la radio de Jauría con el móvil bloqueado?",
      "¿Podemos hablar en ruta con el móvil bloqueado (llamada de WhatsApp)?",
      "¿Podemos usar BT Talk (Midland) para hablar en ruta?",
      "Nos hablamos con los intercomunicadores del casco: ¿tenemos que configurar algo?",
      "Tengo un problema en ruta, ¿cómo aviso?",
      "Necesito parar (gasolina, descansar…), ¿cómo lo digo sin llamar a nadie?",
      "¿Qué son los cartelitos de colores y las sombras del mapa?",
    ],
  },
  {
    tema: "Ranking y logros",
    preguntas: [
      "¿Qué son los «Secretos de la manada»?",
      "¿Cómo subo de rango en el ranking?",
      "¿Qué es la racha del ranking?",
      "¿Qué son los logros y cómo se consiguen?",
      "¿Qué es la liga y el palmarés?",
      "¿Qué es la Liga de clubes y grupos?",
      "¿Qué es la clasificación de toda Jauría?",
      "¿Qué son los retos del mes?",
      "¿Cuántos rangos hay y cuántos puntos necesito?",
      "¿De dónde salen mis puntos?",
      "¿Cómo presumo de rango?",
      "¿Cómo funciona el ranking?",
    ],
  },
  {
    tema: "Chat, noticias y avisos",
    preguntas: [
      "Era simpatizante y me han hecho socio: ¿cómo me entero?",
      "¿Cómo respondo a un mensaje concreto del chat?",
      "¿Cómo sé si hay mensajes o noticias nuevas?",
      "¿Me avisa el móvil aunque tenga la app cerrada?",
      "¿Puedo comentar una noticia?",
      "¿Qué significa «Lo he leído» en las noticias?",
      "¿Cómo reacciono a un mensaje del chat?",
      "¿Cómo uso el chat?",
      "¿Quién es «Equipo de Jauría» en el chat?",
      "Alguien ha subido una foto o un mensaje que no toca, ¿qué hago?",
      "¿Cómo dejo de ver a alguien que me molesta?",
      "¿Qué correos me manda Jauría y cómo los quito?",
      "¿Me entero si cambian una salida a la que voy?",
    ],
  },
  {
    tema: "Tu perfil, tu moto y tu cuenta",
    preguntas: [
      "¿Puedo salir como «Socia» o «Presidenta» en vez de «Socio» o «Presidente»?",
      "¿Dónde pongo el teléfono de la grúa (asistencia en carretera) del seguro?",
      "¿Puedo llevar en el móvil la póliza del seguro y el permiso de circulación?",
      "¿Y si me roban la moto?",
      "¿Puedo llevarme mis datos?",
      "¿Para qué sirve el carné digital?",
      "¿Quién ve la matrícula de mi moto?",
      "¿Qué es «Mi taller»?",
      "Tengo más de una moto. ¿Puedo ponerlas todas?",
      "¿Cómo cambio mi foto, mi moto o mi mote?",
      "¿Quién ve mi teléfono y mi contacto de emergencia?",
      "¿Cómo cambio mi contraseña?",
      "No me llega un correo de Jauría, ¿qué hago?",
      "¿Puedo entrar con mi cuenta de Google?",
      "He olvidado mi contraseña",
      "¿Puedo pedir un código del móvil al entrar (verificación en dos pasos)?",
      "Me invitan a otro club o grupo y ya tengo cuenta, ¿me hago otra?",
      "Estoy en varios clubes, ¿cómo cambio de uno a otro?",
      "¿Cómo me salgo del club o borro mi cuenta?",
    ],
  },
  {
    tema: "El club, la junta y otros clubes",
    enGrupo: "El grupo y otros clubes",
    preguntas: [
      "He creado mi club o grupo: ¿cómo entro?",
      "Soy simpatizante: ¿cómo paso a ser socio?",
      "¿Dónde veo quién quiere entrar en el club?",
      "¿Podemos ser un club privado, que no vea nadie de fuera?",
      "¿De qué color se ve nuestro club o grupo en la app?",
      "¿Sale nuestro club en Google?",
      "¿Qué son las cifras que salen en nuestra web?",
      "¿Qué rutas salen en «Rutas que hemos hecho» de nuestra web?",
      "¿Cómo ponemos nuestra pegatina en el muro de Jauría?",
      "¿Cómo se lleva alguien nuestras salidas a su calendario?",
      "¿Cómo veo las rutas de otros clubes?",
      "¿Puedo enterarme de las rutas abiertas de mi provincia sin entrar en la app?",
      "¿Cómo invito a otro club a una salida?",
      "Otro club nos ha invitado a una salida: ¿cómo nos apuntamos?",
      "¿Dónde veo las concentraciones de otros clubes?",
      "¿Hay un mapa de clubes?",
      "¿Cómo traigo a un amigo al club?",
      "¿Cómo hago una encuesta?",
      "¿Cómo llevo las cuotas del club?",
      "¿Cómo llevo las cuentas del club?",
      "¿Cómo llevo el libro de actas?",
      "¿Qué es el libro de socios?",
      "Somos un grupo de amigos, no un motoclub. ¿Nos vale?",
      "¿Cómo invito a alguien al club?",
      "¿Cómo retira la junta una foto o un mote de un perfil?",
      "¿Qué son los descuentos?",
      "¿Dónde están los estatutos, las actas o el seguro del club?",
      "¿Cómo saco la lista de socios o las cuotas a Excel?",
      "¿Hay un resumen del año para la asamblea?",
      "¿Dónde está La Manada? ¿Y los comercios amigos?",
      "¿Cómo pongo la web del club paso a paso?",
      "¿Cómo enciendo o apago cosas del club (sede, nevera, material, normas, buzón, cuotas)?",
      "¿Cómo sé si la sede está abierta? ¿Cómo la abro?",
      "¿Cómo apunto lo que cojo de la nevera?",
      "¿Quién tiene la banderola? ¿Cómo me llevo material del club?",
      "¿Qué son los puntos de las normas? ¿Cuántos me quedan?",
      "¿De verdad el buzón es anónimo?",
    ],
  },
  {
    tema: "La app",
    preguntas: [
      "Me sale un cuentavueltas que dice «Al ralentí». ¿Qué pasa?",
      "¿Es segura la app de Android? ¿Por qué el móvil dice «app desconocida»?",
      "¿Cuánto cuesta Jauría?",
      "¿Qué seguirá siendo gratis si no pagamos?",
      "¿Cómo pagamos el plan y cómo sabe Jauría que hemos pagado?",
      "¿Cómo pagamos menos trayendo a otro club?",
      "¿Podemos ayudar a Jauría antes de mayo?",
      "¿Cómo actualizo la app de Android?",
      "¿Se puede ver en claro, con el fondo blanco?",
      "¿Dónde está la ayuda o el botón de claro y oscuro que había arriba?",
      "¿Cómo instalo la app en el móvil?",
      "Algo no funciona, ¿a quién aviso?",
    ],
  },
];

export function preguntasConAjustes(ajustes: AjustesManada): Pregunta[] {
  const { rangos, puntos } = ajustes;
  const valores: Record<string, string> = {
    ...Object.fromEntries(Object.entries(puntos).map(([clave, valor]) => [clave, conPuntos(valor)])),
    ultimo: rangos.at(-1)?.nombre ?? "el último rango",
    rangos: `${rangos.length}: ${rangos
      .map((r, i) => `${r.nombre} (${conPuntos(r.desde)}${i === 0 ? " puntos" : ""})`)
      .join(", ")
      .replace(/, ([^,]*)$/, " y $1")}`,
  };
  const rellenar = (texto: string) => texto.replace(/\{(\w+)\}/g, (todo, clave: string) => valores[clave] ?? todo);
  return PREGUNTAS.map((p) => ({ ...p, respuesta: rellenar(p.respuesta) }));
}

export function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Distancia entre dos palabras (letras que cambiar, quitar o poner), cortando en cuanto pasa de `tope`. */
function distancia(a: string, b: string, tope: number) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(previa[j]! + 1, fila[j - 1]! + 1, previa[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      menor = Math.min(menor, fila[j]!);
    }
    if (menor > tope) return tope + 1;
    previa = fila;
  }
  return previa[b.length]!;
}

/**
 * Cuánto se parece una palabra buscada a un texto (ya normalizado, con sus palabras en `palabras`):
 * 2 = sale tal cual; 1 = sale con alguna falta («contrasena» → «contraseña», «gpz» → no); 0 = no sale.
 * Así quien escribe con prisa o con faltas también encuentra la respuesta.
 */
export function parecido(texto: string, palabras: string[], buscada: string): number {
  if (texto.includes(buscada)) return 2;
  if (buscada.length < 4) return 0;
  const tope = buscada.length >= 7 ? 2 : 1;
  for (const p of palabras) {
    // Contra la palabra entera y contra su principio (mientras se escribe, la palabra está a medias).
    if (distancia(buscada, p, tope) <= tope) return 1;
    if (p.length > buscada.length && distancia(buscada, p.slice(0, buscada.length), tope) <= tope) return 1;
  }
  return 0;
}
