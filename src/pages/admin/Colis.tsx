import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { MessageCircle, Plus } from "lucide-react";
import { listClients, registerReception, searchColis, setStatut, updateColis } from "../../api/admin";
import { clientNumber, waLink } from "../../api/contact";
import { uploadPhoto } from "../../api/storage";
import { useToast } from "../../components/Toast";
import { useAsync } from "../../lib/hooks";
import { STATUTS } from "../../lib/status";
import { fc, fd, nowLocal } from "../../lib/format";
import type { ColisAdmin, Profile } from "../../lib/types";

const nz = (v: FormDataEntryValue | null) => { const s = String(v ?? "").trim(); return s === "" ? null : Number(s); };
const file = (f: FormData, k: string) => { const x = f.get(k) as File | null; return x && x.size ? x : null; };

function Card({ c, clients, onDone }: { c: ColisAdmin; clients: Profile[]; onDone: () => void }) {
  const toast = useToast();
  const [err, setErr] = useState("");
  const events = [...c.historique_suivi].sort((a, b) => a.evenement_at.localeCompare(b.evenement_at));
  const prenom = c.profiles?.nom.split(" ")[0] ?? "";
  const num = clientNumber(c.profiles?.tel);

  const statut = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); const f = new FormData(e.currentTarget);
    try {
      const photo = file(f, "photo");
      const path = photo ? await uploadPhoto("colis-photos", c.user_id ?? "admin", photo) : null;
      await setStatut(c.id, String(f.get("s")), String(f.get("c") ?? ""), String(f.get("dt")), path);
      toast("Statut mis à jour, client notifié"); onDone();
    } catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  const fiche = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); const f = new FormData(e.currentTarget);
    try { await updateColis(c.id, { poids_reel: nz(f.get("po")), volume_m3: nz(f.get("vo")), frais_fcfa: nz(f.get("fr")), user_id: String(f.get("cl")) || null }); toast("Colis mis à jour"); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  return (
    <div className="card">
      <b>{c.id}</b> <span className="tag">{c.statut}</span>
      <div>{c.description}</div>
      <div className="note">{c.profiles ? `${c.profiles.nom}${c.profiles.tel ? ` · ${c.profiles.tel}` : ""}` : "Non attribué"} · {c.mode}{c.fournisseur ? ` · fournisseur ${c.fournisseur}` : ""}{c.suivi_fournisseur ? ` · suivi ${c.suivi_fournisseur}` : ""}{c.poids_reel ? ` · ${c.poids_reel} kg` : c.poids_estime ? ` · ~${c.poids_estime} kg` : ""}{c.frais_fcfa != null ? ` · frais ${fc(c.frais_fcfa)}` : ""}</div>
      <div className="row" style={{ marginTop: 8 }}>
        {num && <a className="btn o s" target="_blank" rel="noreferrer" href={waLink(num, `Bonjour ${prenom}, votre colis ${c.id} (${c.description}) : ${c.statut}. Easy Express`)}><MessageCircle size={16} />Prévenir le client</a>}
      </div>
      <details style={{ marginTop: 8 }}><summary className="btn o s">Statut et suivi</summary>
        <form onSubmit={statut} className="sub">
          <label>Nouveau statut</label><select name="s" defaultValue={c.statut}>{STATUTS.map((s) => <option key={s}>{s}</option>)}</select>
          <label>Date et heure de l’événement</label><input name="dt" type="datetime-local" defaultValue={nowLocal()} max={nowLocal()} />
          <label>Photo ou justificatif (facultatif)</label><input name="photo" type="file" accept="image/*" />
          <label>Commentaire visible par le client</label><input name="c" />
          <p><button className="btn s">Enregistrer le statut</button></p>
        </form>
        <ul className="note" style={{ paddingLeft: 18 }}>{events.map((h) => <li key={h.id}>{fd(h.evenement_at)} · {h.statut}{h.commentaire ? ` · ${h.commentaire}` : ""}</li>)}</ul>
      </details>
      <details><summary className="btn o s" style={{ marginTop: 6 }}>Poids, frais, client</summary>
        <form onSubmit={fiche} className="sub">
          <label>Client</label><select name="cl" defaultValue={c.user_id ?? ""}><option value="">Non attribué</option>{clients.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
          <div className="grid">
            <div><label>Poids réel (kg)</label><input name="po" type="number" step="0.01" min="0" defaultValue={c.poids_reel ?? ""} /></div>
            <div><label>Volume (m³)</label><input name="vo" type="number" step="0.001" min="0" defaultValue={c.volume_m3 ?? ""} /></div>
            <div><label>Frais de transport (FCFA)</label><input name="fr" type="number" min="0" defaultValue={c.frais_fcfa ?? ""} /></div>
          </div>
          <p className="note">Une correction de poids est historisée et notifiée au client par la base.</p>
          <p><button className="btn s">Enregistrer</button></p>
        </form>
      </details>
      {err && <p className="errbox" role="alert">{err}</p>}
    </div>
  );
}

function Reception({ clients, onDone }: { clients: Profile[]; onDone: () => void }) {
  const toast = useToast();
  const [err, setErr] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); const form = e.currentTarget, f = new FormData(form), uid = String(f.get("cl")) || null;
    try {
      const photo = file(f, "photo");
      const path = photo ? await uploadPhoto("colis-photos", uid ?? "admin", photo) : null;
      await registerReception({ user_id: uid, fournisseur: String(f.get("fo")), suivi_fournisseur: String(f.get("ns")), description: String(f.get("d")).trim(), quantite: Math.max(1, Number(f.get("q")) || 1), mode: String(f.get("m")) as "Aérien" | "Maritime", poids_reel: nz(f.get("po")), volume_m3: nz(f.get("vo")), photo_reception_path: path });
      toast("Colis reçu enregistré"); form.reset(); onDone();
    } catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  return (
    <details className="card"><summary className="btn s"><Plus size={16} />Enregistrer un colis reçu en Chine</summary>
      <form onSubmit={submit}>
        <label>Client</label><select name="cl"><option value="">Non attribué</option>{clients.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select>
        <div className="grid">
          <div><label>Fournisseur</label><input name="fo" /></div><div><label>N° de suivi fournisseur</label><input name="ns" /></div>
          <div><label>Quantité</label><input name="q" type="number" min="1" defaultValue={1} /></div><div><label>Poids (kg)</label><input name="po" type="number" step="0.01" min="0" /></div>
          <div><label>Volume (m³)</label><input name="vo" type="number" step="0.001" min="0" /></div><div><label>Transport</label><select name="m"><option>Aérien</option><option>Maritime</option></select></div>
        </div>
        <label>Description</label><textarea name="d" required />
        <label>Photo à la réception</label><input name="photo" type="file" accept="image/*" />
        {err && <p className="errbox" role="alert">{err}</p>}
        <p><button className="btn">Enregistrer la réception</button></p>
      </form>
    </details>
  );
}

export default function AdminColis() {
  const [sp] = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? ""), [qd, setQd] = useState(q), [st, setSt] = useState(sp.get("statut") ?? ""), [mode, setMode] = useState("");
  useEffect(() => { const t = setTimeout(() => setQd(q), 300); return () => clearTimeout(t); }, [q]);
  const list = useAsync(() => searchColis({ q: qd, statut: st, mode }), [qd, st, mode]);
  const clients = useAsync(listClients, []);
  return (
    <>
      <div style={{ marginTop: 12 }}><Reception clients={clients.data ?? []} onDone={list.reload} /></div>
      <div className="card fbar">
        <input type="search" placeholder="Référence, client, téléphone, fournisseur…" aria-label="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Statut" value={st} onChange={(e) => setSt(e.target.value)}><option value="">Tous les statuts</option>{STATUTS.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Transport" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Aérien et maritime</option><option>Aérien</option><option>Maritime</option></select>
      </div>
      {list.error && <div className="errbox">{list.error}</div>}
      <p className="note">{list.loading ? "Chargement…" : `${list.data?.length ?? 0} colis${list.data?.length === 200 ? " (200 premiers : affinez la recherche)" : ""}`}</p>
      {list.data?.map((c) => <Card key={c.id} c={c} clients={clients.data ?? []} onDone={list.reload} />)}
    </>
  );
}
