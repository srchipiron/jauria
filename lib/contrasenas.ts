import "server-only";
import { createHash } from "node:crypto";

// Contraseñas flojas fuera. Supabase guarda cada contraseña con su huella (bcrypt) y nunca en claro; aquí se mira,
// antes de guardarla, que no sea de las que un ladrón prueba primero:
//   · las más usadas (lista corta, sin conexión) y las que no son más que una letra o un número repetido;
//   · las que llevan dentro el nombre de usuario del email (lo de antes de la @);
//   · las que salen en filtraciones conocidas (Have I Been Pwned). Solo se mandan los 5 primeros signos de su huella
//     SHA-1: el servicio nunca ve la contraseña ni puede saber cuál es. Si no contesta en 2,5 s, no se frena a nadie.
// La comprobación de verdad del mínimo de 8 la repite Supabase.

const MINIMO = 8;
const MAXIMO = 72; // bcrypt no mira más allá.

const COMUNES = new Set(
  [
    "12345678", "123456789", "1234567890", "12341234", "11111111", "00000000", "87654321", "123123123", "qwertyui",
    "qwerty123", "qwertyuiop", "asdfghjk", "password", "password1", "password123", "passw0rd", "contrasena",
    "contraseña", "contrasena1", "iloveyou", "abcd1234", "abc12345", "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "superman",
    "princesa", "barcelona", "realmadrid", "atletico", "sevilla1", "valencia", "tequiero", "estrella", "mariposa",
    "motorista", "motorbike", "motocicleta", "harley1903", "harleydavidson", "yamaha123", "kawasaki", "ducati123",
    "hondacbr", "suzuki123", "bmwmotorrad", "motero123", "motoclub", "ruteros", "welcome1", "bienvenido", "admin123",
    "administrador", "letmein1", "monkey123", "dragon123", "football", "baseball", "trustno1", "sunshine",
  ].map((c) => c.toLowerCase()),
);

/** Si la contraseña no vale, el motivo (para enseñarlo tal cual); si vale, null. */
export async function contrasenaFloja(contrasena: string, email?: string | null): Promise<string | null> {
  if (contrasena.length < MINIMO) return "La contraseña tiene que tener al menos 8 caracteres.";
  // El tope es de 72 bytes, y una «ñ» o una letra con tilde ocupan dos.
  if (Buffer.byteLength(contrasena, "utf8") > MAXIMO) return "La contraseña es demasiado larga: como mucho 72 caracteres (las tildes y las eñes cuentan doble).";
  const llana = contrasena.toLowerCase();
  if (new Set(llana).size <= 2 || COMUNES.has(llana) || /^(?:0123456789|1234567890|abcdefgh)/.test(llana)) {
    return "Esa contraseña es de las primeras que prueba cualquiera. Elige otra (por ejemplo, tres palabras que te acuerdes).";
  }
  const usuario = (email ?? "").toLowerCase().split("@")[0] ?? "";
  if (usuario.split(/[.\s_+-]+/).some((t) => t.length >= 4 && !/^\d+$/.test(t) && llana.includes(t))) {
    return "La contraseña no puede llevar dentro tu email. Elige otra.";
  }
  if (await filtrada(contrasena)) {
    return "Esa contraseña aparece en filtraciones de otras webs: los ladrones la prueban primero. Elige otra que no uses en ningún sitio.";
  }
  return null;
}

async function filtrada(contrasena: string): Promise<boolean> {
  // En las pruebas sin red (o si se apaga a propósito) no se pregunta fuera.
  if (process.env.JAURIA_SIN_FILTRACIONES === "1") return false;
  const huella = createHash("sha1").update(contrasena, "utf8").digest("hex").toUpperCase();
  try {
    const r = await fetch(`https://api.pwnedpasswords.com/range/${huella.slice(0, 5)}`, {
      headers: { "Add-Padding": "true", "User-Agent": "jauria-app" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!r.ok) return false;
    const resto = huella.slice(5);
    for (const linea of (await r.text()).split("\n")) {
      const [sufijo, veces] = linea.trim().split(":");
      if (sufijo === resto && Number(veces) > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}
