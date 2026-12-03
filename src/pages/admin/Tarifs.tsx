import { useEffect, useState, type FormEvent } from "react";
import { listTarifVersions, saveTarifVersion } from "../../api/tarifs";
import { useToast } from "../../components/Toast";
import { MODES, TARIF_VIDE, type ModeKey, type ModeTarif, type TarifData } from "../../lib/calc";
import { fd, fdd } from "../../lib/format";
import { useAsync } from "../../lib/hooks";
import { tarifDiff } from "../../lib/tarifDiff";

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const lines = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);

export default function Tarifs() {
  const toast = useToast();
  const q = useAsync(listTarifVersions, []);
  const [d, setD] = useState<TarifData>(structuredClone(TARIF_VIDE)), [du, setDu] = useState(today()), [note, setNote] = useState(""), [err, setErr] = useState("");
  const versions = q.data ?? [];
  // Le formulaire reprend la dernière version enregistrée (et sa date si elle est programmée)
  useEffect(() => { if (versions[0]) { setD(structuredClone(versions[0].data)); if (versions[0].effective_date > today()) setDu(versions[0].effective_date); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const mode = (k: ModeKey, p: Partial<ModeTarif>) => setD({ ...d, modes: { ...d.modes, [k]: { ...d.modes[k], ...p } } });

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (du < today()) return setErr("Choisissez une date d’entrée en vigueur (aujourd’hui ou plus tard).");
    for (const k of Object.keys(MODES) as ModeKey[]) for (const f of ["prix", "minFact", "minQty", "div"] as const) { const v = d.modes[k][f]; if (v !== "" && !(Number(v) >= 0)) return setErr(`Valeur invalide : ${MODES[k]}`); }
    if (d.frais.some((x) => x.val !== "" && !(Number(x.val) >= 0))) return setErr("Valeur invalide dans les frais supplémentaires.");
    if (!d.dep.length || !d.dest.length) return setErr("Indiquez au moins un pays de départ et une destination.");
    const clean = { ...d, frais: d.frais.filter((x) => x.nom || x.val !== "") };
    if (versions[0] && JSON.stringify(versions[0].data) === JSON.stringify(clean) && versions[0].effective_date === du) return setErr("Aucune modification à enregistrer.");
    try { await saveTarifVersion(du, clean, note); toast(du > today() ? "Nouvelle version programmée" : "Nouvelle version en vigueur"); setNote(""); q.reload(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  const enVigueur = versions.filter((v) => v.effective_date <= today()).sort((a, b) => b.effective_date.localeCompare(a.effective_date) || b.created_at.localeCompare(a.created_at))[0];
  return (
    <>
      <div className="card" style={{ marginTop: 18 }}><h3>Tarifs de transport</h3>
        <p className="note">{enVigueur ? `Tarifs en vigueur depuis le ${fdd(enVigueur.effective_date)}.` : "Aucun tarif en vigueur : le calculateur affiche « tarifs non configurés »."} Le calculateur utilise uniquement les valeurs saisies ici. Chaque enregistrement crée une nouvelle version et conserve l’historique.</p></div>
      <form onSubmit={submit}>
        {(Object.keys(MODES) as ModeKey[]).map((k) => { const m = d.modes[k]; return (
          <div className="card" key={k}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}><h3>{MODES[k]}</h3><label style={{ display: "flex", gap: 8, alignItems: "center", margin: 0 }}><input type="checkbox" checked={m.actif} onChange={(e) => mode(k, { actif: e.target.checked })} />Activé</label></div>
            <div className="grid">
              <div><label>Prix (FCFA)</label><input type="number" step="0.01" min="0" inputMode="decimal" value={m.prix} onChange={(e) => mode(k, { prix: e.target.value })} /></div>
              <div><label>Facturé au</label><select value={m.unite} onChange={(e) => mode(k, { unite: e.target.value as "kg" | "m3" })}><option value="kg">kilogramme (kg)</option><option value="m3">mètre cube (m³)</option></select></div>
              <div><label>Minimum de facturation (FCFA)</label><input type="number" step="0.01" min="0" value={m.minFact} onChange={(e) => mode(k, { minFact: e.target.value })} /></div>
              <div><label>Quantité minimale (kg ou m³)</label><input type="number" step="0.001" min="0" value={m.minQty} onChange={(e) => mode(k, { minQty: e.target.value })} /></div>
              <div><label>Diviseur volumétrique (cm³ par kg)</label><input type="number" step="1" min="0" placeholder="Selon votre transporteur" value={m.div} onChange={(e) => mode(k, { div: e.target.value })} /></div>
              <div><label>Délai indicatif</label><input placeholder="Ex. 7 à 12 jours" value={m.delai} onChange={(e) => mode(k, { delai: e.target.value })} /></div>
            </div>
          </div>); })}
        <div className="card"><h3>Frais supplémentaires</h3><p className="note">Appliqués à toutes les estimations (frais de dossier, assurance en pourcentage du fret…).</p>
          {d.frais.map((x, i) => (
            <div className="sub" key={i}><div className="grid">
              <div><label>Intitulé</label><input value={x.nom} onChange={(e) => setD({ ...d, frais: d.frais.map((y, j) => (j === i ? { ...y, nom: e.target.value } : y)) })} /></div>
              <div><label>Type</label><select value={x.type} onChange={(e) => setD({ ...d, frais: d.frais.map((y, j) => (j === i ? { ...y, type: e.target.value as "fixe" | "pct" } : y)) })}><option value="fixe">Montant fixe (FCFA)</option><option value="pct">Pourcentage du fret (%)</option></select></div>
              <div><label>Valeur</label><input type="number" step="0.01" min="0" value={x.val} onChange={(e) => setD({ ...d, frais: d.frais.map((y, j) => (j === i ? { ...y, val: e.target.value } : y)) })} /></div>
            </div><button type="button" className="btn d s" onClick={() => setD({ ...d, frais: d.frais.filter((_, j) => j !== i) })}>Retirer</button></div>))}
          <button type="button" className="btn o s" onClick={() => setD({ ...d, frais: [...d.frais, { nom: "", type: "fixe", val: "" }] })}>+ Ajouter un frais</button></div>
        <div className="card"><h3>Destinations et marchandises</h3><div className="grid">
          {([["dep", "Pays de départ (un par ligne)"], ["dest", "Destinations (une par ligne)"], ["ok", "Catégories autorisées (une par ligne)"], ["ko", "Catégories interdites (une par ligne)"]] as const).map(([k, l]) => (
            <div key={k}><label>{l}</label><textarea rows={3} value={d[k].join("\n")} onChange={(e) => setD({ ...d, [k]: lines(e.target.value) })} /></div>))}
        </div></div>
        <div className="card"><h3>Enregistrer</h3><div className="grid">
          <div><label>Date d’entrée en vigueur</label><input type="date" min={today()} value={du} onChange={(e) => setDu(e.target.value)} required /></div>
          <div><label>Motif (facultatif)</label><input value={note} onChange={(e) => setNote(e.target.value)} /></div></div>
          {err && <p className="errbox" role="alert">{err}</p>}
          <p><button className="btn">Enregistrer une nouvelle version</button></p></div>
      </form>
      <h3 style={{ margin: "18px 0 10px" }}>Historique des tarifs</h3>
      {versions.map((v, i) => { const prev = versions[i + 1]; const st = enVigueur && v.id === enVigueur.id ? "En vigueur" : v.effective_date > today() ? "Programmée" : "Remplacée"; return (
        <div className="card" key={v.id}><span className={`tag ${st === "Programmée" ? "w" : ""}`}>{st}</span> <b>Depuis le {fdd(v.effective_date)}</b>
          <div className="note">Enregistré le {fd(v.created_at)}{v.note ? ` · ${v.note}` : ""}</div>
          <ul className="note" style={{ margin: "8px 0 0", paddingLeft: 18 }}>{tarifDiff(v.data, prev ? prev.data : null).map((x) => <li key={x}>{x}</li>)}</ul></div>); })}
      {q.data && !versions.length && <p className="note">Aucune version enregistrée.</p>}
    </>
  );
}
