import { supabase, unwrap } from "../lib/supabase";
import type { TarifData } from "../lib/calc";
import type { TarifVersion } from "../lib/types";

/** Tarif en vigueur aujourd'hui (lecture publique). null tant que l'administrateur n'a rien enregistré. */
export async function getTarifEnVigueur(): Promise<TarifVersion | null> {
  return unwrap(await supabase.from("tarif_en_vigueur").select("*").maybeSingle()) as TarifVersion | null;
}
export async function listTarifVersions(): Promise<TarifVersion[]> {
  return unwrap(await supabase.from("tarif_versions").select("*").order("created_at", { ascending: false })) as TarifVersion[];
}
/** Ajoute une nouvelle version (l'historique n'est jamais modifié). */
export async function saveTarifVersion(effective_date: string, data: TarifData, note: string): Promise<void> {
  unwrap(await supabase.from("tarif_versions").insert({ effective_date, data, note: note || null }));
}
