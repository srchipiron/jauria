import type { Metadata } from "next";
import Link from "next/link";
import { Apartado, PaginaLegal } from "@/components/pagina-legal";

export const metadata: Metadata = {
  title: "Borrar tu cuenta",
  robots: { index: false, follow: true },
  description: "Cómo borrar tu cuenta de Jauría y tus datos, desde la app o pidiéndolo por correo.",
};

// Página pública para borrar la cuenta. Las tiendas (Google Play y App Store) piden una dirección web donde cualquiera
// pueda ver cómo borrar su cuenta y sus datos, también sin tener la app instalada.
export default function BorrarCuenta() {
  return (
    <PaginaLegal titulo="Borrar tu cuenta">
      <p className="text-xl leading-relaxed">Puedes borrar tu cuenta de Jauría cuando quieras. Es gratis y no hay que dar explicaciones.</p>

      <Apartado titulo="Desde la app (lo más rápido)">
        <ol className="list-decimal pl-6">
          <li>Entra en Jauría con tu cuenta.</li>
          <li>Ve a «Perfil» → «Tu cuenta» y baja hasta el final. Si ya no estás en ningún club ni grupo, al entrar llegas directamente a «Tu cuenta».</li>
          <li>Si quieres guardar lo tuyo (Mi taller, salidas, puntos…), toca antes «Descargar mis datos».</li>
          <li>
            Pulsa «Borrar mi cuenta», escribe tu contraseña (si entras con Google, basta con haber entrado hace poco) y confirma. Si eres la única persona que lleva tu club o grupo, antes tendrás que pasárselo a otra.
          </li>
        </ol>
      </Apartado>

      <Apartado titulo="Sin la app">
        <p>
          Escríbenos a <a href="mailto:hola@jauria.club?subject=Borrar%20mi%20cuenta" className="font-semibold text-primary underline">hola@jauria.club</a>{" "}
          desde el email con el que entras en Jauría, con el asunto «Borrar mi cuenta». La borramos en un plazo de 30 días como mucho y te contestamos cuando
          esté hecho.
        </p>
      </Apartado>

      <Apartado titulo="Qué se borra y qué no">
        <ul>
          <li>Se borran tu cuenta, tu perfil (nombre, mote, moto, fotos, teléfono y contacto de emergencia), tus mensajes, tus mensajes de voz y tus fotos.</li>
          <li>Tus posiciones de la ubicación en directo ya se borran solas a las pocas horas.</li>
          <li>
            Lo que es del club y no tuyo se queda en el club, sin tu nombre: por ejemplo, que una salida se celebró. Los pagos de cuotas o de inscripciones que el
            club tenga apuntados los guarda el club el tiempo que le obligue la ley.
          </li>
          <li>
            Si tu club es una asociación, en su libro de socios se quedan tu nombre y las fechas de tu alta y tu baja, porque la ley le obliga a guardarlo. Solo lo
            ve su junta.
          </li>
        </ul>
        <p>
          Todo lo que guardamos y cuánto tiempo está en la <Link href="/privacidad" className="font-semibold text-primary underline">política de privacidad</Link>.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
