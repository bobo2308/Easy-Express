import { supabase } from "../lib/supabase";

/** Seul le numéro WhatsApp est public (vue contact_public). */
export async function getWhatsapp(): Promise<string> {
  const r = await supabase.from("contact_public").select("whatsapp").maybeSingle();
  return (r.data as { whatsapp: string | null } | null)?.whatsapp ?? "";
}
export const waLink = (num: string, text?: string) => `https://wa.me/${num.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** Numéro WhatsApp du client : 8 chiffres = numéro togolais (+228). */
export const clientNumber = (tel: string | null | undefined) => { const d = String(tel ?? "").replace(/\D/g, ""); return d.length === 8 ? `228${d}` : d; };
