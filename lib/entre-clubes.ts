// Salidas entre clubes (migración 121): un club invita a otros a una salida oficial y su gente se apunta de visita.

/** «abierta»: nadie ha invitado al club, pero alguien de allí va por su cuenta a una salida abierta (migración 175). */
export type EstadoInvitacion = "invitado" | "acepta" | "rechaza" | "abierta";

export const NOMBRE_ESTADO_INVITACION: Record<EstadoInvitacion, string> = {
  invitado: "sin contestar",
  acepta: "vienen",
  rechaza: "esta vez no",
  abierta: "por su cuenta",
};

/** Una salida de otro club tal como la ve la gente del club invitado (`salidas_conjuntas`). */
export type SalidaConjunta = {
  id: string;
  titulo: string;
  fecha: string;
  punto_encuentro: string;
  encuentro_lat: number | null;
  encuentro_lon: number | null;
  ruta: unknown;
  ruta_km: number | null;
  descripcion: string | null;
  plazas: number | null;
  estado: string;
  precio: number | null;
  pago: string | null;
  invitacion: EstadoInvitacion;
  anfitrion: { nombre: string; slug: string; color: string | null; logo: string | null };
  van: number;
  ocupadas: number | null;
  voy: boolean;
};

/** Un club que se puede invitar (`clubes_para_invitar`). */
export type ClubParaInvitar = { id: string; nombre: string; tipo: string; provincia: string | null; localidad: string | null; estado: EstadoInvitacion | null };
