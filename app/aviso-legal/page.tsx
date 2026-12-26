import type { Metadata } from "next";
import Link from "next/link";
import { Apartado, PaginaLegal } from "@/components/pagina-legal";
import { dato, TITULAR } from "@/lib/legal";

export const metadata: Metadata = { title: "Aviso legal", description: "Quién presta el servicio de Jauría y en qué condiciones se usa.", alternates: { canonical: "/aviso-legal" } };

// Aviso legal (Ley 34/2002 de servicios de la sociedad de la información). Borrador: lo revisa un profesional.
export default function AvisoLegal() {
  return (
    <PaginaLegal titulo="Aviso legal">
      <Apartado titulo="Quién presta el servicio">
        <ul>
          <li>
            <strong>Titular:</strong> {dato(TITULAR.nombre)}
          </li>
          <li>
            <strong>NIF:</strong> {dato(TITULAR.nif)}
          </li>
          <li>
            <strong>Domicilio:</strong> {dato(TITULAR.domicilio)}
          </li>
          <li>
            <strong>Contacto:</strong> {dato(TITULAR.email)}
          </li>
          {TITULAR.registro ? (
            <li>
              <strong>Registro Mercantil:</strong> {TITULAR.registro}
            </li>
          ) : null}
        </ul>
      </Apartado>

      <Apartado titulo="Qué es Jauría">
        <p>
          Jauría es una aplicación web para que motoclubs y grupos de moteros organicen sus salidas, se comuniquen y lleven el club: salidas con «me apunto», mapa y
          ruta, chat, noticias, encuestas, cuotas, carné de socio y el ranking (puntos y rangos). Cada club o grupo la administra por su cuenta.
        </p>
      </Apartado>

      <Apartado titulo="Condiciones de uso">
        <ul>
          <li>Se entra con una invitación del club. Cada persona es responsable de lo que publica (mensajes, fotos, rutas) y de mantener segura su contraseña.</li>
          <li>
            No está permitido publicar contenido ilegal, ofensivo, que vulnere derechos de otras personas (por ejemplo, fotos de alguien sin su permiso) o que no tenga
            que ver con el club. Cualquiera puede reportarlo desde la propia app; la junta del club y la administración de Jauría pueden retirarlo, suspender la
            cuenta o darla de baja.
          </li>
          <li>
            Las rutas, puntos de encuentro y datos prácticos de las salidas los pone cada club o cada socio. Jauría no organiza las salidas ni responde de ellas: cada
            persona conduce bajo su responsabilidad y respetando las normas de tráfico. Las rutas libres que propone un socio están marcadas como «no oficiales»: el
            club tampoco las organiza.
          </li>
          <li>
            La ubicación en directo y «Estoy aquí» son ayudas: no sustituyen a la atención en la carretera ni a los servicios de emergencia. No uses el móvil mientras
            conduces.
          </li>
          <li>Jauría puede pararse un rato para actualizarse («Al ralentí») y no garantiza que funcione sin interrupciones.</li>
        </ul>
      </Apartado>

      <Apartado titulo="Propiedad intelectual">
        <p>
          La marca, el diseño y el código de Jauría son de su titular. Los logos, fotos y textos que sube cada club o socio siguen siendo suyos; al subirlos, nos dan
          permiso para guardarlos y enseñarlos dentro del servicio, solo para lo que se han subido.
        </p>
        <p>
          Los mapas se hacen con datos de OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL) y Protomaps. La lista de pueblos y ciudades sale de
          GeoNames (geonames.org), con licencia Creative Commons Atribución 4.0. El relieve y la foto aérea (PNOA) del mapa son del Instituto Geográfico Nacional (© IGN,
          servicios.idee.es e ign.es), con licencia Creative Commons Atribución 4.0. Al dibujar una ruta, el camino por carretera lo calcula el servidor de
          rutas de FOSSGIS (routing.openstreetmap.de, OSRM; y valhalla1.openstreetmap.de, Valhalla, si se pide sin autovías o volver por otra carretera), con datos de OpenStreetMap.
        </p>
      </Apartado>

      <Apartado titulo="Datos personales y cookies">
        <p>
          Lo que hacemos con tus datos está en la{" "}
          <Link href="/privacidad" className="font-semibold text-primary underline">
            política de privacidad
          </Link>
          , y las cookies que usamos, en la{" "}
          <Link href="/cookies" className="font-semibold text-primary underline">
            política de cookies
          </Link>
          .
        </p>
      </Apartado>

      <Apartado titulo="Ley aplicable">
        <p>Este aviso se rige por la ley española. Para cualquier conflicto, y si la ley lo permite, los juzgados del domicilio del titular.</p>
      </Apartado>
    </PaginaLegal>
  );
}
