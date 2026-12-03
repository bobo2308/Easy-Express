import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Plane, Layers, Ship, Package } from "lucide-react";
import { getTarifEnVigueur } from "../api/tarifs";
import { getWhatsapp, waLink } from "../api/contact";
import { calc, MODES, type CalcInput, type CalcResult, type ModeKey } from "../lib/calc";
import { fc, fdd, num } from "../lib/format";
import { useAsync } from "../lib/hooks";

const ICON = { air: Plane, airg: Layers, mer: Ship, merg: Package } as const;
const VIDE: CalcInput = { mode: "air", dep: "Chine", dest: "Togo", kg: "", L: "", W: "", H: "", nb: "1", cat: "" };

/** Calculateur de fret : recalcule à chaque saisie avec les tarifs enregistrés par l'administrateur. */
export default function Calculator({ onQuote }: { onQuote?: (i: CalcInput, r: CalcResult) => Promise<void> }) {
  const tarif = useAsync(getTarifEnVigueur, []);
  const wa = useAsync(getWhatsapp, []);
  const [i, setI] = useState<CalcInput>(VIDE);
  const [msg, setMsg] = useState("");
  const t = tarif.data;
  useEffect(() => {   // si le mode choisi est désactivé, on passe au premier mode actif
    if (t && !t.data.modes[i.mode].actif) { const f = (Object.keys(MODES) as ModeKey[]).find((k) => t.data.modes[k].actif); if (f) setI((x) => ({ ...x, mode: f })); }
  }, [t, i.mode]);
  const out = useMemo(() => (t ? calc(t.data, t.effective_date, i) : null), [t, i]);
  const set = (k: keyof CalcInput) => (e: { target: { value: string } }) => setI((x) => ({ ...x, [k]: e.target.value }));

  if (tarif.loading) return <div className="card">Chargement des tarifs…</div>;
  if (tarif.error) return <div className="card errbox">Impossible de charger les tarifs : {tarif.error}</div>;
  if (!t) return <div className="card"><p>Les tarifs ne sont pas encore publiés par Easy Express. Contactez-nous pour un devis.</p>{wa.data && <a className="btn o" href={waLink(wa.data)} target="_blank" rel="noreferrer"><MessageCircle size={18} />Contacter EASY EXPRESS</a>}</div>;

  const d = t.data;
  return (
    <div className="card">
      <b>Mode de transport</b>
      <div className="seg" style={{ marginTop: 8 }}>
        {(Object.keys(MODES) as ModeKey[]).map((k) => { const Ic = ICON[k]; return (
          <button key={k} type="button" className={k === i.mode ? "on" : ""} disabled={!d.modes[k].actif} onClick={() => setI({ ...i, mode: k })}><Ic size={20} />{MODES[k]}</button>
        ); })}
      </div>
      <div className="grid" style={{ marginTop: 6 }}>
        <div><label>Pays de départ</label><select value={i.dep} onChange={set("dep")}>{d.dep.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label>Destination</label><select value={i.dest} onChange={set("dest")}>{d.dest.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label>Poids total (kg)</label><input type="number" inputMode="decimal" min="0" step="any" value={i.kg} onChange={set("kg")} /></div>
        <div><label>Nombre de colis</label><input type="number" inputMode="numeric" min="1" value={i.nb} onChange={set("nb")} /></div>
      </div>
      <label>Dimensions d’un colis (cm)</label>
      <div className="g3">
        {(["L", "W", "H"] as const).map((k, n) => <input key={k} type="number" inputMode="decimal" min="0" step="any" placeholder={["Long.", "Larg.", "Haut."][n]} aria-label={["Longueur", "Largeur", "Hauteur"][n]} value={i[k]} onChange={set(k)} />)}
      </div>
      <label>Nature de la marchandise</label>
      <input list="cats" placeholder="Ex. vêtements" value={i.cat} onChange={set("cat")} />
      <datalist id="cats">{d.ok.map((c) => <option key={c} value={c} />)}</datalist>

      <div style={{ marginTop: 14 }}>
        {out && !out.ok && <div className={out.soft ? "note" : "warnbox"}>{out.err}</div>}
        {out && out.ok && (
          <>
            <div style={{ border: "1px solid var(--ln)", borderRadius: 12, padding: "6px 14px" }}>
              <Row a="Mode" b={out.label} />
              {out.kg > 0 && <Row a="Poids déclaré" b={`${num(out.kg)} kg`} />}
              {out.unit === "kg" ? <>{out.volW > 0 && <Row a="Poids volumétrique" b={`${num(out.volW)} kg`} />}<Row a="Poids taxable" b={`${num(out.taxable)} kg${out.minQ ? " (minimum)" : ""}`} /></>
                : <Row a="Volume facturé" b={`${num(out.volCh, 3)} m³${out.minQ ? " (minimum)" : ""}`} />}
              {out.vol > 0 && out.unit === "kg" && <Row a="Volume estimé" b={`${num(out.vol, 3)} m³`} />}
              <Row a="Tarif unitaire" b={`${fc(out.prix)} / ${out.unit === "kg" ? "kg" : "m³"}`} />
              <Row a="Estimation du fret" b={`${fc(out.fret)}${out.minF ? " (minimum)" : ""}`} />
              {out.fees.map((f, n) => <Row key={n} a={`${f.nom || "Frais supplémentaires"}${f.pct ? ` (${f.pct} %)` : ""}`} b={fc(f.montant)} />)}
              <Row a="Total estimatif" b={fc(out.total)} cls="tot" />
              {out.delai && <Row a="Délai indicatif" b={out.delai} />}
            </div>
            {out.warn.map((w) => <div key={w} className="warnbox" style={{ marginTop: 8 }}>{w}</div>)}
            <p className="note">Estimation indicative, montant définitif après vérification de votre marchandise. Tarifs en vigueur depuis le {fdd(out.du)}.</p>
          </>
        )}
      </div>
      <div className="row" style={{ marginTop: 14 }}>
        {onQuote
          ? <button className="btn" disabled={!out || !out.ok} onClick={async () => { if (out && out.ok) { try { await onQuote(i, out); setMsg("Demande de devis envoyée."); } catch (e) { setMsg(e instanceof Error ? e.message : "Erreur"); } } }}>Demander un devis</button>
          : <Link className="btn" to="/inscription">Demander un devis</Link>}
        {wa.data && <a className="btn o" href={waLink(wa.data)} target="_blank" rel="noreferrer"><MessageCircle size={18} />Contacter EASY EXPRESS</a>}
      </div>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
const Row = ({ a, b, cls = "" }: { a: string; b: string; cls?: string }) => <div className={`rs ${cls}`}><span>{a}</span><b>{b}</b></div>;
