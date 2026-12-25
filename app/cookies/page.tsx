import type { Metadata } from "next";
import { Apartado, PaginaLegal } from "@/components/pagina-legal";

export const metadata: Metadata = { title: "Cookies", description: "Las cookies y datos que guarda Jauría en tu navegador: solo las imprescindibles.", alternates: { canonical: "/cookies" } };

// Política de cookies. Jauría solo usa lo imprescindible para funcionar (sesión y preferencias), sin analítica ni
// publicidad: por eso no hay aviso de cookies que aceptar. Si algún día se añade analítica, hará falta el aviso.
export default function Cookies() {
  return (
    <PaginaLegal titulo="Cookies">
      <p className="text-xl leading-relaxed">
        Jauría solo guarda en tu navegador lo imprescindible para funcionar. No hay cookies de publicidad, de analítica ni de redes sociales, así que no hace falta
        que aceptes nada.
      </p>

      <Apartado titulo="Las que usamos">
        <ul>
          <li>
            <strong>Sesión</strong> (las que empiezan por «sb-»): mantienen tu sesión abierta para que no tengas que entrar cada vez. Duran hasta que sales o caduca
            la sesión.
          </li>
          <li>
            <strong>Aviso de una salida</strong>: si algo no ha salido bien en una salida (por ejemplo, al votar o borrar una foto), se guarda el aviso unos segundos
            para enseñártelo al volver a la pantalla. Se borra a los 30 segundos.
          </li>
          <li>
            <strong>Versión de la app de Android</strong> («jauria_apk»): solo si usas la app para descargar, el número de la versión que tienes, para avisarte
            si hay una más nueva. Dura un año.
          </li>
          <li>
            <strong>Tu último club</strong> («jauria_club»): el club o grupo que abriste la última vez, para que la app se abra directamente en él. Se borra al salir
            de tu cuenta o al irte del club; si no, dura un año.
          </li>
          <li>
            <strong>Que vas a una salida</strong> («jauria_voy_…», una por salida): solo si dices «Voy» desde un enlace sin tener cuenta, una clave para que veas que vas y puedas
            borrarte. Se quita al tocar «Ya no voy»; si no, dura 90 días.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Lo que se guarda en tu propio móvil">
        <p>Además de las cookies, la app recuerda algunas cosas solo en tu móvil (no se mandan a ningún sitio):</p>
        <ul>
          <li>Tus preferencias de avisos y si ya has visto la celebración de tu último rango.</li>
          <li>Lo que marcas en «Antes de salir» de cada salida (ruedas, luces, gasolina…).</li>
          <li>Si has dicho «Ahora no» al aviso de versión nueva de la app de Android, y cuándo: para no repetírtelo hasta el día siguiente.</li>
          <li>
            La hoja de ruta de las salidas a las que vas, para verla sin cobertura: la hora, el punto de encuentro, las paradas, la ruta y los teléfonos a los que
            llamar (los que ya ves en la app). Se guarda desde el día antes y se borra sola cuando la salida ha pasado.
          </li>
        </ul>
      </Apartado>

      <Apartado titulo="Cómo quitarlas">
        <p>
          Puedes borrar las cookies y los datos guardados desde los ajustes de tu navegador. Si borras las de sesión, tendrás que volver a entrar con tu email y tu
          contraseña.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
