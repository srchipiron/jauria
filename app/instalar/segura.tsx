import { APK_FIRMA, APK_PERMISOS, APK_SHA256, CODIGO, CODIGO_APP, DEPENDENCIAS_APP, MONTAJES } from "@/lib/apk";

// «Por qué es segura» (8/12/2026, pedido por el dueño: «pon que es totalmente segura y demuéstralo de alguna forma»).
// Todo lo que se dice aquí se puede comprobar: los permisos, la firma y la huella salen de la APK ya montada
// (`public/descargas/version.json`, lo escribe .github/workflows/apk.yml) y el código es público en GitHub.

/** Qué es cada permiso, en palabras normales. Uno que no esté aquí sale con su nombre tal cual. */
const PERMISOS: Record<string, { nombre: string; para: string }> = {
  "android.permission.ACCESS_FINE_LOCATION": {
    nombre: "Ubicación",
    para: "Solo cuando en una salida pulsas «Compartir mi ubicación». Mientras la manda sale siempre un aviso fijo en el móvil, y la paras cuando quieras. No pide la ubicación «todo el tiempo».",
  },
  "android.permission.ACCESS_COARSE_LOCATION": {
    nombre: "Ubicación aproximada",
    para: "La misma de arriba: Android la pide junto a la exacta, por si prefieres darla solo aproximada.",
  },
  "android.permission.FOREGROUND_SERVICE": {
    nombre: "Seguir funcionando con el móvil bloqueado",
    para: "Lo que deja mandar tu ubicación con la pantalla apagada. Android obliga a enseñar el aviso fijo mientras tanto.",
  },
  "android.permission.FOREGROUND_SERVICE_LOCATION": {
    nombre: "Lo mismo, para la ubicación",
    para: "Android pide decir para qué es lo de seguir funcionando: para la ubicación de la salida, y nada más.",
  },
  "android.permission.RECORD_AUDIO": {
    nombre: "Micrófono",
    para: "Solo para la radio de la ruta con el móvil bloqueado: graba únicamente mientras hablas tú, después de pulsar «Hablar» o el botón del casco.",
  },
  "android.permission.MODIFY_AUDIO_SETTINGS": {
    nombre: "Elegir por dónde suena",
    para: "Para que la radio use el micrófono y los altavoces del intercomunicador del casco.",
  },
  "android.permission.FOREGROUND_SERVICE_MICROPHONE": {
    nombre: "Hablar por la radio con el móvil bloqueado",
    para: "Va con el del micrófono: Android obliga a enseñar un aviso fijo mientras la radio está encendida.",
  },
  "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK": {
    nombre: "Oír la radio con el móvil bloqueado",
    para: "Para que suenen las voces de tu grupo con la pantalla apagada, con el mismo aviso fijo.",
  },
  "android.permission.CAMERA": {
    nombre: "Cámara",
    para: "Solo para «Escanear» el código de barras en la nevera de la sede, cuando lo pulsas.",
  },
  "android.permission.POST_NOTIFICATIONS": {
    nombre: "Avisos",
    para: "Para que te lleguen los de tu club (salida nueva, te han escrito…). Android te pregunta y puedes decir que no.",
  },
  "android.permission.INTERNET": { nombre: "Internet", para: "Para abrir Jauría, que está en internet." },
  "android.permission.REQUEST_INSTALL_PACKAGES": {
    nombre: "Instalar sus propias actualizaciones",
    para: "Cuando hay app nueva, «Actualizar» la baja de nuestra web y abre el instalador de Android, que te pregunta antes de ponerla. Solo la de Jauría.",
  },
};

/** En el orden de arriba (la ubicación primero); los que no conocemos, al final. */
const orden = (nombre: string) => {
  const i = Object.keys(PERMISOS).indexOf(nombre);
  return i === -1 ? 99 : i;
};

function permiso(nombre: string) {
  if (PERMISOS[nombre]) return PERMISOS[nombre];
  // Uno que pone por su cuenta una librería básica de Android (androidx): solo deja que la app se hable a sí misma.
  if (nombre.endsWith(".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION")) {
    return { nombre: "Uno interno de Android", para: "Lo pone una librería básica de Google: solo deja que la app se hable a sí misma. No toca nada tuyo." };
  }
  return { nombre, para: "" };
}

function Enlace({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
      {children}
    </a>
  );
}

export function PorQueEsSegura() {
  return (
    <section id="segura" className="flex scroll-mt-6 flex-col gap-5">
      <div>
        <h2 className="text-xl font-bold">Por qué es segura</h2>
        <p className="mt-1 text-muted-foreground">No hace falta creernos: todo lo que pone aquí se puede comprobar.</p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Qué permisos pide, y para qué</h3>
        <p className="text-sm text-muted-foreground">Esta lista sale de la propia app al montarla, no la escribimos a mano.</p>
        <ul className="divide-y divide-tono/10 border-y border-tono/10">
          {[...APK_PERMISOS].sort((a, b) => orden(a) - orden(b)).map((nombre) => {
            const { nombre: titulo, para } = permiso(nombre);
            return (
              <li key={nombre} className="py-3">
                <p className="font-semibold">{titulo}</p>
                {para ? <p className="text-sm text-muted-foreground">{para}</p> : null}
              </li>
            );
          })}
        </ul>
        <p className="leading-relaxed">
          <strong>Lo que no pide:</strong> tus contactos, SMS, llamadas ni tus fotos o archivos. Cuando subes una foto, la eliges tú y solo llega esa. La
          cámara y el micrófono los pregunta Android la primera vez que los usas, y puedes decir que no.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Sin anuncios ni rastreadores</h3>
        <p className="leading-relaxed">
          Además de lo nuestro, solo lleva las librerías de Google para abrir una web como app (androidbrowserhelper), la de la ubicación del móvil (para darle tu posición a la web cuando la pide, como «Estoy aquí») y las básicas de Android (androidx). Ni
          publicidad ni analítica de nadie: está a la vista en <Enlace href={DEPENDENCIAS_APP}>sus dependencias</Enlace>.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Cómo se hace</h3>
        <p className="leading-relaxed">
          El código de Jauría es público (<Enlace href={CODIGO}>en GitHub</Enlace>). La app la monta GitHub sola, a partir de{" "}
          <Enlace href={CODIGO_APP}>ese código</Enlace>, sin que nadie la toque por el camino: cada montaje queda apuntado, con su registro, en{" "}
          <Enlace href={MONTAJES}>la lista de montajes</Enlace>.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Siempre la misma firma</h3>
        <p className="leading-relaxed">
          Toda app de Android va firmada. La nuestra, siempre con la misma clave: por eso cada versión nueva se pone encima de la anterior, y una app falsa no
          podría ponerse encima de la tuya ni llevar esta huella.
        </p>
        <dl className="flex flex-col gap-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Huella de la firma (SHA-256)</dt>
            <dd className="font-mono break-all">{APK_FIRMA}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Huella del archivo que bajas de aquí (SHA-256)</dt>
            <dd className="font-mono break-all">{APK_SHA256}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">
          Para comprobarlo en un ordenador: <code className="font-mono">sha256sum</code> del archivo tiene que dar la huella del archivo, y{" "}
          <code className="font-mono">apksigner verify --print-certs</code> (o <code className="font-mono">keytool -printcert -jarfile</code>) la de la firma.
          Las dos salen también en el registro de cada montaje.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Por qué Android dice «app desconocida»</h3>
        <p className="leading-relaxed">
          Porque no viene de Google Play, no porque tenga nada. Android avisa de toda app que se instala desde un archivo, y Play Protect dice «app no
          reconocida» de las que no conoce de su tienda. Los pasos para seguir están arriba, en «Cómo se instala el archivo».
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Se quita cuando quieras</h3>
        <p className="leading-relaxed">
          Se desinstala como cualquier app y no pierdes nada: tu cuenta, tus salidas, tus puntos y todo lo tuyo están en Jauría, no en el móvil.
        </p>
      </div>
    </section>
  );
}
