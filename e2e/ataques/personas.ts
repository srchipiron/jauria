import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Las personas de `scripts/auditoria.sql` (tabla completa en .claude/skills/auditar/referencias/personas-y-bloques.md).
export const CONTRASENA = "Jauria-local-2026";

export const CLUB = "ca000000-0000-4000-8000-000000000001"; // Motoclub Sierra Alhamilla (/c/auditoria-club)
export const GRUPO = "ca000000-0000-4000-8000-000000000002"; // Los del Domingo (/c/auditoria-grupo)

export const PERSONAS = {
  presidencia: { email: "pres.club@aud.test", id: "a0000000-0000-4000-8000-000000000001", club: CLUB },
  junta: { email: "junta.club@aud.test", id: "a0000000-0000-4000-8000-000000000002", club: CLUB },
  jefeRuta: { email: "ruta.club@aud.test", id: "a0000000-0000-4000-8000-000000000003", club: CLUB },
  socio: { email: "socio.club@aud.test", id: "a0000000-0000-4000-8000-000000000004", club: CLUB },
  socia: { email: "socio2.club@aud.test", id: "a0000000-0000-4000-8000-000000000005", club: CLUB },
  aspirante: { email: "aspirante.club@aud.test", id: "a0000000-0000-4000-8000-000000000006", club: CLUB },
  simpatizante: { email: "simpatizante.club@aud.test", id: "a0000000-0000-4000-8000-000000000007", club: CLUB },
  loLleva: { email: "lleva.grupo@aud.test", id: "a0000000-0000-4000-8000-000000000011", club: GRUPO },
  organizaGrupo: { email: "organiza.grupo@aud.test", id: "a0000000-0000-4000-8000-000000000012", club: GRUPO },
  miembroGrupo: { email: "miembro.grupo@aud.test", id: "a0000000-0000-4000-8000-000000000013", club: GRUPO },
  miembro2Grupo: { email: "miembro2.grupo@aud.test", id: "a0000000-0000-4000-8000-000000000014", club: GRUPO },
  miembro3Grupo: { email: "miembro3.grupo@aud.test", id: "a0000000-0000-4000-8000-000000000015", club: GRUPO },
  // Administración de Jauría solo con la contraseña (sin el segundo paso): para la base es una cuenta normal.
  adminSinCodigo: { email: "admin@jauria.test", id: "", club: "" },
} as const;

export type Papel = keyof typeof PERSONAS;

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const opciones = { auth: { persistSession: false, autoRefreshToken: false } } as const;

/** Visitante sin cuenta: la clave pública y nada más. */
export function visitante(): SupabaseClient {
  return createClient(URL, ANON, opciones);
}

const sesiones = new Map<Papel, SupabaseClient>();

/** Un cliente de Supabase con la sesión de esa persona, como lo tendría su navegador (se reutiliza en la tanda). */
export async function como(papel: Papel): Promise<SupabaseClient> {
  const hecho = sesiones.get(papel);
  if (hecho) return hecho;
  const cliente = createClient(URL, ANON, opciones);
  const { error } = await cliente.auth.signInWithPassword({ email: PERSONAS[papel].email, password: CONTRASENA });
  if (error) throw new Error(`No entra ${papel} (${PERSONAS[papel].email}): ${error.message}`);
  sesiones.set(papel, cliente);
  return cliente;
}
