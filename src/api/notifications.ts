import { supabase, unwrap } from "../lib/supabase";
import type { Notification } from "../lib/types";

export async function listNotifications(): Promise<Notification[]> {
  return unwrap(await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100)) as Notification[];
}
export async function countUnread(): Promise<number> {
  const r = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("lu", false);
  if (r.error) throw new Error(r.error.message);
  return r.count ?? 0;
}
export async function markRead(id: string): Promise<void> { unwrap(await supabase.from("notifications").update({ lu: true }).eq("id", id)); }
export async function markAllRead(): Promise<void> { unwrap(await supabase.from("notifications").update({ lu: true }).eq("lu", false)); }
