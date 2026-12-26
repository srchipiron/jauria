import type { Metadata } from "next";
import Link from "next/link";
import { Apartado, PaginaLegal } from "@/components/pagina-legal";
import { dato, TITULAR } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacidad", description: "Qué datos guarda Jauría, para qué, quién los ve, cuánto tiempo y cómo borrarlos.", alternates: { canonical: "/privacidad" } };

// Política de privacidad (RGPD y LOPDGDD), escrita a partir de lo que de verdad guarda la app. Borrador: lo revisa un
// profesional. Si cambia lo que se guarda (una tabla nueva con datos de personas), hay que contarlo aquí.
export default function Privacidad() {
  return (
    <PaginaLegal titulo="Privacidad">
      <p className="text-xl leading-relaxed">
        En corto: guardamos lo justo para que tu club funcione, cada club ve solo lo suyo, no vendemos nada a nadie, no hay publicidad ni seguimiento, y puedes
        borrar tu cuenta tú mismo desde «Perfil».
      </p>

      <Apartado titulo="Quién es responsable de tus datos">
        <ul>
          <li>
            <strong>Tu cuenta de Jauría</strong> (email, contraseña y perfil): {dato(TITULAR.nombre)}. Contacto: {dato(TITULAR.email)}. El resto de sus
            datos están en el{" "}
            <Link href="/aviso-legal" className="font-semibold text-primary underline">
              aviso legal
            </Link>
            .
          </li>
          <li>
            <strong>Lo que pasa dentro de tu club</strong> (quién es socio, salidas, cuotas, chat, fotos): el responsable es <strong>tu club</strong>, que usa Jauría
            para llevarlo. Jauría trata esos datos por encargo del club y solo para prestarle el servicio, con un contrato de encargado del tratamiento firmado con
            cada club.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Qué datos guardamos">
        <ul>
          <li>
            <strong>Cuenta:</strong> email, nombre y contraseña (guardada cifrada: nadie puede leerla, tampoco nosotros). Si entras con Google, Google nos confirma tu correo y nos pasa tu nombre y tu foto de Google; solo usamos el correo para saber qué cuenta de Jauría es la tuya y no guardamos ninguna contraseña de Google. Si activas la verificación en dos pasos, también la clave que comparte tu app de códigos del móvil, solo para comprobar las 6 cifras al entrar; si la quitas, se borra.
          </li>
          <li>
            <strong>Si creas un club o grupo</strong> desde «Crea tu club o grupo»: su nombre y su pueblo, tu nombre, tu email y, si lo pones, tu teléfono, para
            mandarte el correo con el que se crea y para escribirte. Para frenar abusos guardamos también una huella cifrada de tu conexión (no guardamos tu IP):
            desde una misma conexión se pueden pedir como mucho tres al día. Si alguien lo usa para crear uno falso u ofensivo, guardamos
            ese email para que no pueda volver a pedirlo y esa conexión no puede pedir otro durante una semana.
          </li>
          <li>
            <strong>Perfil</strong>, que ven los compañeros de tus clubes: nombre, mote, moto y su tipo, localidad, «sobre mí», tu foto y tus motos (nombre, tipo y foto de cada una). Todo es
            opcional menos el nombre.
          </li>
          <li>
            <strong>La matrícula de tu moto</strong>, si la pones (es opcional): la ves tú y quien organiza las salidas a las que te apuntas, por si hace falta para una reserva, un
            aparcamiento o un percance. No la ven tus compañeros ni sale en ningún sitio público.
          </li>
          <li>
            <strong>Las rutas que guardas</strong> con «Guardar para hacerla otro día»: solo las ves tú, ni el club de la ruta sabe quién la guardó. Se
            borran al quitarlas o al borrar tu cuenta.
          </li>
          <li>
            <strong>Mi taller</strong>, que solo ves tú: lo que apuntas del mantenimiento de tus motos (qué, cuándo, kilómetros, taller y coste) y las fechas que vencen (ITV, seguro, impuesto y cuándo caduca tu carné), con el teléfono de asistencia en carretera de tu seguro si lo pones, y los papeles de la moto que subas (póliza, permiso de circulación…), que se guardan aparte y solo se abren desde tu sesión, sin enlace público. No
            lo ve nadie de tu club ni se usa para nada más. Se borra al quitar la moto o al borrar tu cuenta, ficheros incluidos.
          </li>
          <li>
            <strong>Datos reservados:</strong> tu teléfono y un contacto de emergencia. El teléfono solo lo ven quienes organizan el club (junta y jefes de ruta), y
            el resto solo si tú decides enseñarlo. El contacto de emergencia solo lo ven quienes organizan.
          </li>
          <li>
            <strong>Tu actividad en el club:</strong> tu cargo, las salidas a las que te apuntas y si fuiste, lo que escribes en el chat y en los comentarios (y las
            reacciones que pones a los mensajes, que ven quienes leen ese chat), las fotos que subes, tus votos en encuestas y en la moto del día, las noticias que marcas como leídas y si estás al día en las cuotas (lo marca el tesorero:
            en Jauría no se cobra ni se guardan datos del banco). Si apuntas la ficha antirrobo de una moto (bastidor, color, señas), solo la ves tú; si marcas que te la han robado, esos datos, la matrícula, la foto de la moto y el teléfono que pongas salen en un cartel que ve cualquiera con el enlace, hasta que la marcas como recuperada. Si tu club lleva sus cuentas en Jauría, la junta puede guardar la foto de un ticket o una factura; solo la ve quien lleva las cuentas. Con todo ello se calculan tus puntos del ranking. Mientras escribes en un chat, quienes lo
            tienen abierto ven «Fulano está escribiendo…»; eso no se guarda en ningún sitio.
          </li>
          <li>
            <strong>Carné de socio:</strong> un enlace con QR que enseña tu nombre, mote, foto, club, cargo, desde cuándo eres socio y si estás al día. Nada más (ni
            teléfono ni email). Si dejas el club, el enlace deja de valer.
          </li>
          <li>
            <strong>Ubicación en directo</strong>, solo si pulsas «Compartir mi ubicación» en una salida: tu última posición, mientras tengas la pantalla de la
            salida abierta y solo alrededor de la hora de la salida. La ven quienes van a esa salida y quienes la organizan. Se deja de enseñar a las 3 horas, se
            borra en cuanto dejas de compartir y, en cualquier caso, a las 6 horas como mucho. Con la app de Android, «Compartir mi ubicación» lo hace la app, que la sigue mandando con la pantalla apagada (cada 20 segundos, con un aviso fijo en el móvil y un botón «Parar») hasta que
            acaba la salida, pulsas «Ya estoy en casa» o la paras. Para eso guarda en el móvil un pase que vale solo para ti y para esa salida; nunca se
            usa fuera de ella.
          </li>
          <li>
            <strong>«Estoy aquí»:</strong> al pulsarlo, el móvil comprueba con tu posición que estás en el punto de encuentro. <strong>La posición no se guarda</strong>
            : solo queda que llegaste y a qué hora. Hay una excepción: si creaste tú la salida y no tenía el punto de encuentro en el mapa, el sitio donde lo pulsas queda como
            punto de encuentro (te lo preguntamos antes).
          </li>
          <li>
            <strong>Si pides entrar en un club</strong> («Quiero unirme»): tu nombre, email y, si los pones, teléfono, moto y mensaje. Los ve la junta de ese club. Se
            borran al descartarlos y, una vez atendidos, a los 90 días.
          </li>
          <li>
            <strong>Si te invitan a un club o grupo:</strong> tu nombre (y tu email, si lo ponen) en la invitación y si ya has abierto el
            enlace, solo «sí» o «no»: ni cuándo ni desde dónde. Lo ve la junta mientras la invitación está sin usar.
          </li>
          <li>
            <strong>Si dices «Voy» a una salida desde un enlace, sin cuenta</strong>: el nombre que escribas. Lo ve la gente de ese club o grupo y se borra una semana
            después de la salida. Puedes quitarlo antes con «Ya no voy», y quien lleva la salida también.
          </li>
          <li>
            <strong>Si te inscribes en un evento</strong> (una concentración o una salida con inscripción): tu nombre y, si eres de fuera del club, el teléfono o
            email, tu moto y tu club si los pones, la talla de camiseta, si te quedas a comer, cuántos vienen contigo, tu nota y si has pagado. Lo ve solo la
            organización del club. Si dejas tu email, te escribimos el día antes y si la salida cambia o se cancela. Se borra solo seis meses después del evento.
          </li>
          <li>
            <strong>Si te apuntas a una salida de otro club</strong> (porque tu club ha aceptado su invitación o porque es una salida abierta y tocas «Voy»): el club que la organiza ve tu nombre, tu
            club y tu moto, y cuentas en sus plazas. No ve tu teléfono ni tus otros datos. Si tu club dice al final que no va, dejas de estar apuntado.
          </li>
          <li>
            <strong>«Tengo un problema en ruta»:</strong> si lo pulsas, se escribe un mensaje con tu ubicación en las dudas de esa salida, que ven los del club.
            Tu posición no se guarda aparte.
          </li>
          <li>
            <strong>Avisos de peligro en la carretera:</strong> si marcas uno (gravilla, obras, animales…), se guarda el punto del mapa que elijas (o
            donde estés, si pulsas «Donde estoy»), qué hay, tu nota, la foto si pones una, quién lo puso y quién ha dicho «Sigue ahí» o «Ya no está». Lo ven
            los de tu club. Deja de verse al caducar (de 24 a 72 horas) y se borra, con su foto, uno o dos días después. Puedes quitarlo tú antes.
          </li>
          <li>
            <strong>Si tu club usa la sede, la nevera, el material, las normas o el buzón</strong> (los enciende quien lleva el club):
            <ul>
              <li>
                <strong>Sede:</strong> quién la abrió y quién la cerró, y cuándo, y si tocas «Estoy en la sede», a qué hora entraste y saliste. Lo
                ven los del club y se borra al año. También quién tiene llave, que lo decide la junta.
              </li>
              <li>
                <strong>Nevera:</strong> lo que apuntas que coges (qué, cuántos, a qué precio y cuándo) y si está pagado. Lo ves tú y la junta. Si escaneas un código, la cámara solo lee el código: no se guarda ninguna imagen. Lo pagado
                se borra a los dos años.
              </li>
              <li>
                <strong>Material:</strong> lo que te llevas del club (qué, cuántos y desde cuándo) y cuándo lo devuelves. Lo ven los del club, para
                saber quién lo tiene. Lo devuelto se borra a los dos años.
              </li>
              <li>
                <strong>Normas:</strong> cuándo tocaste «Las he leído», las faltas que te apunta la junta (qué norma, cuántos puntos, su nota y quién la
                puso) y tu versión si la das. Las ves tú y la junta, nadie más; las faltas dejan de contar al año y se borran al segundo.
              </li>
              <li>
                <strong>Buzón anónimo:</strong> lo que escribes y la respuesta. Guardamos que lo escribiste tú solo para enseñarte la respuesta y frenar
                abusos (5 al día); nadie del club puede verlo, ni la junta. Se borra a los dos años.
              </li>
            </ul>
          </li>
          <li>
            <strong>Mensajes de voz de la salida:</strong> solo si mantienes pulsado el botón de hablar en una salida. Se graba tu voz mientras lo
            pulsas (como mucho 30 segundos) y queda como un mensaje en las dudas de esa salida, que ven los del club. Puedes borrarlo tú; al borrarlo se borra
            también el audio. Con la radio de la app de Android encendida, igual: solo se graba entre que pulsas «Hablar» (o el botón del casco) y lo
            vuelves a pulsar, y el aviso fijo del móvil dice siempre que la radio está encendida.
          </li>
          <li>
            <strong>Avisos, reportes y bloqueos:</strong> lo que escribes al avisar de un problema, los reportes que haces o recibes (las ve la junta y la
            administración, nunca la persona reportada) y a quién has bloqueado (solo lo sabes tú).
          </li>
          <li>
            <strong>Uso de la app:</strong> qué pantallas abres y cuánto tardan en cargar, hasta dónde bajas en la portada, si empiezas a rellenar «Crea tu club o grupo» (no lo que escribes), los fallos que salen, cuánto se usan los mensajes de voz y la ubicación en
            directo, la versión de la app, el tipo de dispositivo (móvil Android, iPhone u ordenador, y si la tienes instalada) y, si llegas desde otra web, solo el nombre de esa web (por ejemplo, un foro). Nunca tus mensajes, tus
            fotos ni dónde estás. Se guarda 90 días y lo puedes apagar en «Perfil» → «Ayudar a mejorar Jauría».
          </li>
          <li>
            <strong>Correos que te mandamos:</strong> tu email se usa para mandarte la invitación de tu club, la bienvenida, las salidas nuevas, canceladas o que cambian,
            el recordatorio del día antes, lo que vence en «Mi taller», las respuestas a tus avisos, si llevas el club, cuándo vence su plan y, si lo acabáis de crear y no arranca, dos avisos con el siguiente paso (a los 3 y a los 10 días); si puedes crear salidas y tu club lleva días sin ninguna por delante, un aviso para poner la próxima (como mucho uno al mes); y, como mucho una vez al mes y solo si llevas días sin entrar, las novedades de tu club. Guardamos qué correo se mandó y cuándo (90 días), para no repetirlo. Eliges cuáles
            quieres en «Avisos» → «Por correo» o con el enlace «No quiero recibir estos correos» de cada uno. Se mandan por Brevo (Sendinblue SAS, Francia), que anota si el correo llega, si se abre y si tocas un enlace.{process.env.BREVO_API_CLAVE ? " Si los apagas, se lo decimos también a Brevo, para que no te salga ninguno desde allí. Si borras tu cuenta, tu email se borra también de allí." : null}
          </li>
          <li>
            <strong>Avisos con la app cerrada:</strong> si los pides en «Avisos» y das permiso, guardamos la dirección que tu móvil nos da para avisarle (la pone
            el servicio de avisos de tu móvil: Google, Apple o Mozilla). El aviso que mandamos solo dice de qué club es: lo que pone lo pregunta tu móvil a Jauría
            con tu sesión, así que ese servicio no ve tus mensajes. Se borra al quitar el permiso en el móvil, al borrar tu cuenta o si el servicio dice que ya no
            existe.
          </li>
          <li>
            <strong>Pagos del plan:</strong> si llevas el club, lo que ha pagado el club a Jauría (importe, cómo y cuándo) y, si pulsas «Ya hemos pagado», que
            lo dijiste tú y cuándo. No guardamos datos de tarjetas ni de cuentas: el pago se hace por Bizum o Revolut, fuera de la app. Lo ve quien lleva el club
            y la administración de Jauría, y se guarda mientras exista el club.
          </li>
          <li>
            <strong>Datos técnicos:</strong> los que se registran al usar cualquier web (dirección IP, tipo de navegador, fecha), para la seguridad del servicio.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Para qué y con qué base">
        <ul>
          <li>
            <strong>Prestarte el servicio</strong> (que tu club funcione en la app): es lo que pides al crear tu cuenta o aceptar la invitación de tu club.
          </li>
          <li>
            <strong>La ubicación en directo, «Estoy aquí», los avisos de peligro y los mensajes de voz</strong>: con tu consentimiento, que das al pulsarlos y el móvil te pide permiso
            (de ubicación o de micrófono). Puedes retirarlo cuando quieras: deja de compartir o quita el permiso en tu móvil.
          </li>
          <li>
            <strong>La seguridad</strong> (evitar abusos, frenar robots, atender reportes): por interés legítimo en que el servicio sea seguro para todos.
          </li>
          <li>
            <strong>Mejorar la app</strong> (saber qué pantallas se usan, cuáles van lentas y qué falla): por interés legítimo en mejorar el servicio. Se
            guarda 90 días y puedes apagarlo cuando quieras en «Perfil» → «Ayudar a mejorar Jauría». Se mide con la propia app, sin servicios de fuera.
          </li>
          <li>
            <strong>Los correos de avisos</strong> (salidas, recordatorios, bienvenida): parte del servicio que pides al entrar en tu club; los puedes apagar
            uno a uno o todos cuando quieras, desde la app o desde cada correo.
          </li>
          <li>
            <strong>Cumplir la ley</strong> cuando nos lo pida una autoridad competente.
          </li>
        </ul>
        <p>No usamos tus datos para publicidad, no hacemos perfiles comerciales y no se los vendemos ni cedemos a nadie.</p>
      </Apartado>

      <Apartado titulo="Cuánto tiempo">
        <ul>
          <li>Mientras tengas tu cuenta. Si dejas un club, dejas de salir en él y quedas fuera de sus próximas salidas.</li>
          <li>
            Si <strong>borras tu cuenta</strong> (en «Perfil» → «Tu cuenta» → «Borrar mi cuenta»), se borran tu cuenta, tu perfil, tus fotos y lo que depende de ellos, al momento.
          </li>
          <li>
            Si tu club es una asociación, la ley le obliga a llevar un <strong>libro de socios</strong>: tu nombre, tu número de socio, el día de tu alta y el de tu
            baja. Ese apunte (solo eso) se queda en el club aunque te vayas o borres tu cuenta, y solo lo ve su junta. Las actas de las reuniones también son del
            club y pueden nombrarte si estuviste.
          </li>
          <li>Las excepciones que tienen su propio plazo (ubicación, solicitudes, inscripciones, uso de la app, sede, nevera, material, normas y buzón) están explicadas arriba.</li>
        </ul>
      </Apartado>

      <Apartado titulo="Quién nos ayuda a prestar el servicio">
        <p>Empresas que tratan los datos por nuestra cuenta, con contrato y solo para esto:</p>
        <ul>
          <li>
            <strong>Supabase</strong>: base de datos y cuentas, en servidores de Irlanda (Unión Europea).
          </li>
          <li>
            <strong>Vercel</strong>: aloja la web, que funciona en Dublín (Unión Europea). Es una empresa de Estados Unidos: si hubiera algún envío fuera de la UE,
            está cubierto por las garantías del RGPD (cláusulas contractuales tipo y Marco de Privacidad de Datos UE-EE. UU.).
          </li>
          <li>
            <strong>Brevo</strong>: envía los correos (recuperar la contraseña, cambiar el email). Francia (Unión Europea).
          </li>
          <li>
            <strong>Cloudflare</strong>: gestiona el dominio de Jauría y guarda las fotos, los papeles y los audios de la radio. Es una empresa de Estados Unidos: si
            hubiera algún envío fuera de la UE, está cubierto por las mismas garantías.
          </li>
          <li>
            <strong>Have I Been Pwned</strong>: al ponerte una contraseña, comprobamos si ha salido en filtraciones de otras webs. Solo le mandamos los 5 primeros
            signos de su huella (un código que sale de la contraseña y del que no se puede sacar la contraseña): nunca la contraseña ni tu email.
          </li>
          <li>
            <strong>Mapas</strong>: el mapa de España lo guardamos en nuestro propio almacén (Cloudflare), hecho con los datos libres de OpenStreetMap y
            Protomaps, y el relieve y la foto aérea, del Instituto Geográfico Nacional, también pasan por nuestro almacén. Si en algún momento no está disponible, tu
            navegador pide las imágenes del mapa a los servidores de OpenStreetMap y el relieve y la foto aérea a los del Instituto Geográfico Nacional, que reciben tu
            dirección IP como en cualquier web.
          </li>
          <li>
            <strong>Dibujar una ruta</strong>: al dibujar la ruta de una salida tocando el mapa, o al pedir que te proponga una vuelta (también en «Rutas cerca de ti», sin cuenta), tu navegador manda los puntos que tocas (solo las
            coordenadas, sin tu nombre ni el del club) a los servidores de rutas de FOSSGIS (asociación alemana de OpenStreetMap), que devuelven el camino por
            carretera. Reciben tu dirección IP y guardan la petición en su registro, como cualquier web. Lo mismo pasa al traer una ruta con un enlace de Kurviger o de Google Maps: además, si el enlace es de los
            cortos, nuestro servidor pregunta a dónde lleva para leer los puntos (también al pegar el enlace de un sitio). Ni a Kurviger ni a Google les llega ningún dato tuyo ni tu dirección IP.
          </li>
          <li>
            <strong>El tiempo</strong>: la previsión de las salidas la pide nuestro servidor a Open-Meteo (Suiza) solo con coordenadas del punto de
            encuentro o del trazado de la ruta y la fecha. No le llega ningún dato tuyo, ni tu dirección IP.
          </li>
          <li>
            <strong>Cortes y obras de la DGT</strong>: nuestro servidor descarga la lista pública de incidencias, de tramos de riesgo para motos y de radares fijos de
            la DGT (la misma para todo el mundo) y la compara aquí con la ruta. A la DGT no le llega nada de vosotros: ni la ruta, ni tu dirección IP.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Cómo lo protegemos">
        <ul>
          <li>Todas las conexiones van cifradas.</li>
          <li>Cada club solo puede ver sus propios datos: lo comprueba la propia base de datos, no solo la pantalla.</li>
          <li>
            Tú también puedes proteger tu cuenta con la verificación en dos pasos (el código de 6 cifras de una app del móvil): se activa en
            «Perfil» → «Tu cuenta». Quien administra Jauría entra siempre así, y lo que cambia queda anotado.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Tus derechos">
        <p>
          Puedes pedir ver tus datos, corregirlos, borrarlos, llevártelos, limitar su uso u oponerte a él. Casi todo lo puedes hacer tú desde «Perfil»: corregir y, en «Tu cuenta», llevártelo con
          «Descargar mis datos» (un archivo con todo lo tuyo, que abre Excel y otras apps) y borrar la cuenta. Para lo demás, escribe a {dato(TITULAR.email)}. Si algo es de tu club (por ejemplo, tu cargo o tus cuotas), también puedes pedírselo a su
          junta.
        </p>
        <p>
          Si crees que no hemos tratado bien tus datos, puedes reclamar ante la Agencia Española de Protección de Datos (
          <a href="https://www.aepd.es" className="font-semibold text-primary underline" rel="noreferrer" target="_blank">
            aepd.es
          </a>
          ).
        </p>
      </Apartado>

      <Apartado titulo="Menores">
        <p>Jauría no está pensada para menores de 14 años. Si eres menor de 14, no la uses sin el permiso de tus padres o tutores.</p>
      </Apartado>

      <Apartado titulo="Cookies">
        <p>
          Solo usamos las imprescindibles para que funcione (por ejemplo, la de tu sesión). Están en la{" "}
          <Link href="/cookies" className="font-semibold text-primary underline">
            política de cookies
          </Link>
          .
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
