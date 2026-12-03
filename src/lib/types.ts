import type { TarifData } from "./calc";

export type Role = "client" | "admin";
export interface Profile { id: string; nom: string; tel: string | null; email: string | null; role: Role; created_at: string }

export interface HistoriqueRow { id: number; colis_id: string; statut: string; commentaire: string | null; evenement_at: string; photo_path: string | null }
export interface Colis {
  id: string; user_id: string | null; envoi_id: string | null;
  fournisseur: string | null; suivi_fournisseur: string | null; lien: string | null;
  description: string; quantite: number; categorie: string | null;
  poids_estime: number | null; longueur_cm: number | null; largeur_cm: number | null; hauteur_cm: number | null;
  mode: "Aérien" | "Maritime"; statut: string;
  poids_reel: number | null; volume_m3: number | null; frais_fcfa: number | null;
  photo_path: string | null; photo_reception_path: string | null; created_at: string;
}
export interface ColisAvecHistorique extends Colis { historique_suivi: HistoriqueRow[] }
export interface ColisAdmin extends ColisAvecHistorique { profiles: Pick<Profile, "nom" | "tel" | "email"> | null }

export interface Notification { id: string; user_id: string; type: string; message: string; lu: boolean; ref: string | null; lien: string | null; created_at: string }
export interface TarifVersion { id: string; effective_date: string; data: TarifData; note: string | null; created_by: string | null; created_at: string }
export interface DevisFret {
  id: string; user_id: string; mode: string; depart: string; destination: string;
  poids_kg: number | null; longueur_cm: number | null; largeur_cm: number | null; hauteur_cm: number | null;
  nb_colis: number; categorie: string | null; resultat: { label?: string; total?: number; taxable?: number; volCh?: number; unit?: string };
  statut: "Nouvelle demande" | "Traitée"; created_at: string;
  profiles?: { nom: string; tel: string | null } | null;   // renseigné pour l'administrateur
}
export interface AdminStats {
  clients: number; colis_total: number; en_attente_reception: number; en_transit: number; arrives_togo: number;
  expeditions_actives: number; demandes_achat: number; achats_a_chiffrer: number; devis_fret_nouveaux: number;
  paiements_en_attente: number; montant_en_attente: number; encaisse: number; facture: number;
}
export interface SuiviPublic {
  reference: string; mode: string; statut: string;
  expedition: { reference: string; depart: string | null; arrivee_estimee: string | null } | null;
  evenements: { statut: string; date: string }[];
}
