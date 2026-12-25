import { esClub, type TipoClub } from "@/lib/tipos";

export type FormaDeInvitar = {
  como: "grupo" | "persona" | "delante";
  /** Lo que se lee al elegir. */
  opcion: string;
  ayuda: string;
  /** El título de su pantalla. */
  titulo: string;
};

/** Las tres maneras de meter gente: las usan «Mete a tu gente» (`/junta/invitar`) y el panel. */
export const formasDeInvitar = (tipo: TipoClub | null | undefined): FormaDeInvitar[] => [
  { como: "grupo", opcion: "A todo el grupo de WhatsApp", ayuda: "Un mensaje ya escrito, con un enlace que vale para todos.", titulo: "El mensaje para el grupo" },
  {
    como: "persona",
    opcion: "A una persona",
    ayuda: esClub(tipo) ? "Una invitación a su nombre. Tú eliges si entra como socio, aspirante…" : "Una invitación a su nombre, solo para ella.",
    titulo: "Invitar a una persona",
  },
  { como: "delante", opcion: "A quien tengo delante", ayuda: "Un código grande para que lo enfoque con su móvil.", titulo: "Enséñale este código" },
];
