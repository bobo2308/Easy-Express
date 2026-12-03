import Calculator from "../../components/Calculator";
import { createDevisFret, listDevisFret } from "../../api/devisFret";
import { useAuth } from "../../auth/AuthContext";
import { useAsync } from "../../lib/hooks";
import { fc, fd, num } from "../../lib/format";

export default function Fret() {
  const { profile } = useAuth();
  const list = useAsync(listDevisFret, []);
  return (
    <>
      <h2 style={{ margin: "18px 0 10px" }}>Calculateur de fret</h2>
      <Calculator onQuote={async (i, r) => { if (!profile) return; await createDevisFret(profile.id, i, r); list.reload(); }} />
      <h3 style={{ margin: "18px 0 10px" }}>Mes demandes de devis</h3>
      {list.data?.map((q) => (
        <div key={q.id} className="card"><b>{q.resultat.label}</b> <span className={`tag ${q.statut === "Nouvelle demande" ? "w" : ""}`}>{q.statut}</span>
          <div className="note">{fd(q.created_at)} · {q.resultat.unit === "kg" ? `poids taxable ${num(q.resultat.taxable ?? 0)} kg` : `volume ${num(q.resultat.volCh ?? 0, 3)} m³`} · estimation {fc(q.resultat.total)}</div></div>))}
      {list.data && !list.data.length && <p className="note">Aucune demande envoyée.</p>}
    </>
  );
}
