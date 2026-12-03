import { useState, type FormEvent } from "react";
import { supabase, unwrap } from "../../lib/supabase";
import { useAuth } from "../../auth/AuthContext";
import { useToast } from "../../components/Toast";

export default function Profil() {
  const { profile, refreshProfile } = useAuth(), toast = useToast();
  const [err, setErr] = useState("");
  if (!profile) return null;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); const f = new FormData(e.currentTarget);
    try { unwrap(await supabase.from("profiles").update({ nom: String(f.get("nom")).trim(), tel: String(f.get("tel")).trim() }).eq("id", profile.id)); await refreshProfile(); toast("Profil mis à jour"); }
    catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  return (
    <form className="card" style={{ marginTop: 18 }} onSubmit={submit}>
      <h3>Mon profil</h3>
      <label>Nom</label><input name="nom" defaultValue={profile.nom} required />
      <label>Téléphone</label><input name="tel" type="tel" defaultValue={profile.tel ?? ""} />
      <label>E-mail</label><input value={profile.email ?? ""} disabled />
      {err && <p className="errbox">{err}</p>}
      <p><button className="btn">Enregistrer le profil</button></p>
    </form>
  );
}
