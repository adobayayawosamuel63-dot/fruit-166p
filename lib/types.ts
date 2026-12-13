export type Role = "admin" | "user";
export type Genre = "Homme" | "Femme";
export type Presence = "À venir" | "Réalisé" | "Raté";
export type StatutGlobal =
  | "En préparation"
  | "En attente"
  | "Fixé"
  | "Need to fix"
  | "Prêt à rentrer";

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  email?: string;
}

export interface Rdv {
  id: string;
  fruit_id: string;
  numero_rdv: number;
  /** YYYY-MM-DD */
  date_rdv: string;
  /** HH:MM */
  heure_rdv: string;
  lieu: string;
  type_evenement: string;
  est_confirme: boolean;
  statut_presence: Presence;
  /** Motif libre saisi lorsqu'un RDV est marqué « Raté » (facultatif). */
  note?: string;
  created_at: string;
}

export interface Fruit {
  id: string;
  vrai_nom: string;
  nom_symbolique: string;
  genre: Genre;
  parrain_nom: string;
  /** YYYY-MM-DD — date de la rencontre (modifiable). */
  date_rencontre?: string;
  /** HH:MM — heure de la rencontre. */
  heure_rencontre?: string;
  owner_id: string | null;
  owner_nom: string;
  niveau: number;
  fiche_remplie: boolean;
  gs_rempli: boolean;
  fiche_info_validee: boolean;
  created_at: string;
  rdvs: Rdv[];
}

export interface NewFruitInput {
  vrai_nom: string;
  nom_symbolique: string;
  genre: Genre;
  parrain_nom: string;
  /** YYYY-MM-DD */
  date_rencontre: string;
  /** HH:MM */
  heure_rencontre: string;
  /** Prochain rendez-vous créé en même temps que la fiche (facultatif). */
  rdv?: NewRdvInput;
}

export interface NewRdvInput {
  date_rdv: string;
  heure_rdv: string;
  lieu: string;
  type_evenement: string;
}

export interface Snapshot {
  fruits: Fruit[];
  eventTypes: string[];
}
