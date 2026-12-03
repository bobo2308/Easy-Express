import { useMemo, useState, type FormEvent } from "react";
import { createColis, listMyColis } from "../../api/colis";
import { signedUrls, uploadPhoto } from "../../api/storage";
import { getTarifEnVigueur } from "../../api/tarifs";
import { useAuth } from "../../auth/AuthContext";
import { useToast } from "../../components/Toast";
import { calc } from "../../lib/calc";
import { fc } from "../../lib/format";
import { useAsync } from "../../lib/hooks";

const nz = (s: FormDataEntryValue | null) => { const v = String(s ?? "").trim(); return v === "" ? null : Number(v); };

export default function Colis() {
  const { profile } = useAuth(), toast = useToast();
  const list = useAsync(async () => { const c = await listMyColis(); return { c, urls: await signedUrls("colis-photos", c.flatMap((x) => [x.photo_path, x.photo_reception_path].filter(Boolean) as string[])) }; }, []);
  const tarif = useAsync(getTarifEnVigueur, []);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [mode, setMode] = useState<"Aérien" | "Maritime">("Aérien"), [p, setP] = useState(""), [dim, setDim] = useState({ L: "", W: "", H: "" });
  const est = useMemo(() => {
    if (!tarif.data) return null;
    return calc(tarif.data.data, tarif.data.effective_date, { mode: mode === "Aérien" ? "air" : "mer", dep: "Chine", dest: "Togo", kg: p, L: dim.L, W: dim.W, H: dim.H, nb: "1", cat: "" });
  }, [tarif.data, mode, p, dim]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!profile) return;
    setBusy(true); setErr("");
    const form = e.currentTarget, f = new FormData(form);
    try {
      const file = f.get("photo") as File | null;
      const photo_path = file && file.size ? await uploadPhoto("colis-photos", profile.id, file) : null;   // dossier = identifiant du client
      const c = await createColis(profile.id, {
        fournisseur: String(f.get("fournisseur") ?? ""), suivi_fournisseur: String(f.get("suivi") ?? ""), lien: String(f.get("lien") ?? ""),
        description: String(f.get("description") ?? "").trim(), quantite: Math.max(1, Number(f.get("quantite")) || 1), categorie: String(f.get("categorie") ?? ""),
        poids_estime: nz(f.get("poids")), longueur_cm: nz(f.get("L")), largeur_cm: nz(f.get("W")), hauteur_cm: nz(f.get("H")), mode, photo_path,
      });
      toast(`Colis enregistré : ${c.id}`); form.reset(); setP(""); setDim({ L: "", W: "", H: "" }); list.reload();
    } catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); } finally { setBusy(false); }
  };
  return (
    <>
      <div className="card" style={{ marginTop: 12 }}>
        <h3>Enregistrer un colis</h3>
        <form onSubmit={submit}>
          <div className="grid">
            <div><label>Fournisseur</label><input name="fournisseur" /></div>
            <div><label>N° de suivi du fournisseur</label><input name="suivi" /></div>
            <div><label>Lien d’achat</label><input name="lien" type="url" /></div>
            <div><label>Catégorie</label><input name="categorie" placeholder="Vêtements, électronique…" /></div>
            <div><label>Quantité</label><input name="quantite" type="number" min="1" defaultValue={1} /></div>
            <div><label>Poids estimé (kg)</label><input name="poids" type="number" step="0.1" min="0" value={p} onChange={(e) => setP(e.target.value)} /></div>
          </div>
          <label>Dimensions (cm)</label>
          <div className="g3">{(["L", "W", "H"] as const).map((k, n) => <input key={k} name={k} type="number" min="0" placeholder={["Long.", "Larg.", "Haut."][n]} aria-label={["Longueur", "Largeur", "Hauteur"][n]} value={dim[k]} onChange={(e) => setDim({ ...dim, [k]: e.target.value })} />)}</div>
          <label>Mode de transport</label>
          <select value={mode} onChange={(e) => setMode(e.target.value as "Aérien" | "Maritime")}><option>Aérien</option><option>Maritime</option></select>
          <label>Description du produit</label><textarea name="description" required />
          <label>Photo du colis (facultatif)</label><input name="photo" type="file" accept="image/*" />
          <div className="note" style={{ marginTop: 8 }}>
            {est && est.ok ? `Estimation indicative : ${fc(est.total)}. Le tarif final est confirmé après pesée à l’entrepôt.`
              : est && !est.soft ? est.err : "Renseignez le poids (aérien) ou les dimensions (maritime) pour une estimation."}
          </div>
          {err && <p className="errbox" role="alert">{err}</p>}
          <p><button className="btn" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le colis"}</button></p>
        </form>
      </div>
      <h3 style={{ margin: "18px 0 10px" }}>Mes colis</h3>
      {list.loading && <p className="note">Chargement…</p>}{list.error && <div className="errbox">{list.error}</div>}
      {list.data?.c.map((c) => (
        <div key={c.id} className="card it">
          {c.photo_path && list.data!.urls[c.photo_path] && <img className="th" src={list.data!.urls[c.photo_path]} alt="Photo du colis" />}
          {c.photo_reception_path && list.data!.urls[c.photo_reception_path] && <img className="th" src={list.data!.urls[c.photo_reception_path]} alt="Photo à la réception en Chine" />}
          <div><b>{c.id}</b> <span className="tag">{c.statut}</span><br />{c.description}
            <div className="note">{c.mode} · Qté {c.quantite}{c.poids_estime ? ` · ${c.poids_estime} kg estimés` : ""}{c.poids_reel ? ` · poids réel ${c.poids_reel} kg` : ""}{c.volume_m3 ? ` · ${c.volume_m3} m³` : ""}</div>
            {c.frais_fcfa != null && <p>Frais de transport : <b>{fc(c.frais_fcfa)}</b></p>}</div>
        </div>))}
      {list.data && !list.data.c.length && <p className="note">Aucun colis enregistré.</p>}
    </>
  );
}
