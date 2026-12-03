import { supabase, unwrap } from "../lib/supabase";
import type { Colis, ColisAvecHistorique } from "../lib/types";

/** Mes colis (la base ne renvoie que ceux du client connecté) avec leur historique. */
export async function listMyColis(): Promise<ColisAvecHistorique[]> {
  const rows = unwrap(await supabase.from("colis").select("*, historique_suivi(*)").order("created_at", { ascending: false })) as ColisAvecHistorique[];
  return rows.map((c) => ({ ...c, historique_suivi: [...c.historique_suivi].sort((a, b) => a.evenement_at.localeCompare(b.evenement_at)) }));
}

export interface NouveauColis {
  fournisseur: string; suivi_fournisseur: string; lien: string; description: string; quantite: number; categorie: string;
  poids_estime: number | null; longueur_cm: number | null; largeur_cm: number | null; hauteur_cm: number | null;
  mode: "Aérien" | "Maritime"; photo_path: string | null;
}
/** Enregistre un colis. L'identifiant EE-xxxxxx, le statut initial et le premier événement sont créés par la base. */
export async function createColis(userId: string, c: NouveauColis): Promise<Colis> {
  const clean = { ...c, fournisseur: c.fournisseur || null, suivi_fournisseur: c.suivi_fournisseur || null, lien: c.lien || null, categorie: c.categorie || null };
  return unwrap(await supabase.from("colis").insert({ user_id: userId, ...clean }).select().single()) as Colis;
}
