import { supabase, unwrap } from "../lib/supabase";
import type { AdminStats, ColisAdmin, Profile } from "../lib/types";

export async function getStats(): Promise<AdminStats | null> {
  return unwrap(await supabase.from("admin_stats").select("*").maybeSingle()) as AdminStats | null;
}
export async function listClients(): Promise<Profile[]> {
  return unwrap(await supabase.from("profiles").select("*").eq("role", "client").order("nom")) as Profile[];
}

export interface Filtres { q: string; statut: string; mode: string }
/** Recherche par référence, description, fournisseur, suivi fournisseur, nom / téléphone / e-mail du client. */
export async function searchColis(f: Filtres): Promise<ColisAdmin[]> {
  let query = supabase.from("colis").select("*, historique_suivi(*), profiles(nom,tel,email)").order("created_at", { ascending: false }).limit(200);
  if (f.statut) query = query.eq("statut", f.statut);
  if (f.mode) query = query.eq("mode", f.mode);
  const q = f.q.trim().replace(/[,()%*]/g, " ").trim();
  if (q) {
    const p = (unwrap(await supabase.from("profiles").select("id").or(`nom.ilike.%${q}%,tel.ilike.%${q}%,email.ilike.%${q}%`)) as { id: string }[]).map((x) => x.id);
    const cols = ["id", "description", "fournisseur", "suivi_fournisseur"].map((c) => `${c}.ilike.%${q}%`);
    if (p.length) cols.push(`user_id.in.(${p.join(",")})`);
    query = query.or(cols.join(","));
  }
  return unwrap(await query) as ColisAdmin[];
}

/** Changement de statut atomique côté base : statut + événement daté + notification au client. Réservé à l'administrateur. */
export async function setStatut(colis: string, statut: string, commentaire: string, quand: string, photo: string | null): Promise<void> {
  unwrap(await supabase.rpc("admin_set_statut", {
    p_colis: colis, p_statut: statut, p_commentaire: commentaire || null,
    p_at: quand ? new Date(quand).toISOString() : new Date().toISOString(), p_photo: photo,
  }));
}
/** Poids réel / volume / frais / propriétaire. Une correction de poids est historisée et notifiée par la base. */
export async function updateColis(id: string, patch: { poids_reel?: number | null; volume_m3?: number | null; frais_fcfa?: number | null; user_id?: string | null }): Promise<void> {
  unwrap(await supabase.from("colis").update(patch).eq("id", id));
}
export interface Reception { user_id: string | null; fournisseur: string; suivi_fournisseur: string; description: string; quantite: number; mode: "Aérien" | "Maritime"; poids_reel: number | null; volume_m3: number | null; photo_reception_path: string | null }
/** Enregistre un colis reçu en Chine (éventuellement non encore attribué à un client). */
export async function registerReception(r: Reception): Promise<void> {
  unwrap(await supabase.from("colis").insert({ ...r, fournisseur: r.fournisseur || null, suivi_fournisseur: r.suivi_fournisseur || null, statut: "Colis reçu à l’entrepôt en Chine" }));
}
