import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Faux tant que le fichier .env n'est pas rempli : l'application affiche alors un message d'aide. */
export const configOk = Boolean(url && key);

export const supabase = createClient(url ?? "http://localhost:54321", key ?? "missing-key", {
  // La session est conservée dans le navigateur : l'utilisateur reste connecté d'une visite à l'autre.
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Transforme la réponse de Supabase en valeur, ou lève une erreur lisible. */
export function unwrap<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
