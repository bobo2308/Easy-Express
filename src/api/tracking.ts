import { supabase, unwrap } from "../lib/supabase";
import type { SuiviPublic } from "../lib/types";

/** Suivi public par numéro : la base ne renvoie que statut et dates, jamais de donnée personnelle. */
export async function trackPublic(ref: string): Promise<SuiviPublic | null> {
  return unwrap(await supabase.rpc("suivi_public", { p_ref: ref.trim() })) as SuiviPublic | null;
}
