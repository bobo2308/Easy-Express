import { supabase, unwrap } from "../lib/supabase";
import type { CalcInput, CalcResult } from "../lib/calc";
import type { DevisFret } from "../lib/types";

const n = (s: string) => (s.trim() === "" ? null : Number(s));

/** Enregistre la demande avec l'estimation figée au moment de la demande. */
export async function createDevisFret(userId: string, i: CalcInput, r: CalcResult): Promise<void> {
  unwrap(await supabase.from("demandes_devis_fret").insert({
    user_id: userId, mode: i.mode, depart: i.dep, destination: i.dest,
    poids_kg: n(i.kg), longueur_cm: n(i.L), largeur_cm: n(i.W), hauteur_cm: n(i.H),
    nb_colis: Math.max(1, Math.floor(Number(i.nb)) || 1), categorie: i.cat.trim() || null,
    resultat: { label: r.label, total: r.total, taxable: r.taxable, volCh: r.volCh, unit: r.unit, fret: r.fret, fees: r.fees, tarifs_depuis: r.du },
  }));
}
export async function listDevisFret(): Promise<DevisFret[]> {
  return unwrap(await supabase.from("demandes_devis_fret").select("*, profiles(nom,tel)").order("created_at", { ascending: false })) as DevisFret[];
}
export async function marquerTraite(id: string): Promise<void> {
  unwrap(await supabase.from("demandes_devis_fret").update({ statut: "Traitée" }).eq("id", id));
}
