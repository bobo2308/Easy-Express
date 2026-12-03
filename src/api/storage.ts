import { supabase } from "../lib/supabase";

export type Bucket = "colis-photos" | "preuves-paiement";

/** Réduit la photo avant l'envoi (rapide sur mobile, économise le stockage). */
export async function compressImage(file: File, max = 1000): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("Image illisible"))), "image/jpeg", 0.7));
}

/** Envoie une photo dans <dossier>/<uuid>.jpg. Le dossier doit être l'identifiant du client (règle de sécurité). */
export async function uploadPhoto(bucket: Bucket, folder: string, file: File): Promise<string> {
  const blob = await compressImage(file);
  const path = `${folder}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
  return path;
}

/** Adresses temporaires (1 h) pour afficher des fichiers privés. */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter(Boolean))];
  if (!list.length) return {};
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(list, 3600);
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const x of data ?? []) if (x.path && x.signedUrl) out[x.path] = x.signedUrl;
  return out;
}
