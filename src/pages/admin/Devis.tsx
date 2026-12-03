import { MessageCircle } from "lucide-react";
import { listDevisFret, marquerTraite } from "../../api/devisFret";
import { clientNumber, waLink } from "../../api/contact";
import { useToast } from "../../components/Toast";
import { useAsync } from "../../lib/hooks";
import { fc, fd, num } from "../../lib/format";

export default function Devis() {
  const q = useAsync(listDevisFret, []), toast = useToast();
  return (
    <>
      <h2 style={{ margin: "18px 0 10px" }}>Demandes de devis de fret</h2>
      {q.error && <div className="errbox">{q.error}</div>}
      {q.data?.map((d) => { const tel = clientNumber(d.profiles?.tel), r = d.resultat; return (
        <div className="card" key={d.id}><b>{d.profiles?.nom ?? "Client"}</b> <span className={`tag ${d.statut === "Nouvelle demande" ? "w" : ""}`}>{d.statut}</span>
          <div className="note">{fd(d.created_at)} · {r.label} · {d.depart} → {d.destination}{d.categorie ? ` · ${d.categorie}` : ""}</div>
          <p>{r.unit === "kg" ? `Poids taxable ${num(r.taxable ?? 0)} kg` : `Volume ${num(r.volCh ?? 0, 3)} m³`} · estimation <b>{fc(r.total)}</b></p>
          <div className="row">
            {tel && <a className="btn o s" target="_blank" rel="noreferrer" href={waLink(tel, `Bonjour ${d.profiles?.nom.split(" ")[0]}, concernant votre demande de devis (${r.label}) : estimation de ${fc(r.total)}. Easy Express`)}><MessageCircle size={16} />Prévenir</a>}
            {d.statut !== "Traitée" && <button className="btn s" onClick={() => marquerTraite(d.id).then(() => { toast("Marquée traitée"); q.reload(); })}>Marquer traitée</button>}
          </div></div>); })}
      {q.data && !q.data.length && <p className="note">Aucune demande de devis.</p>}
    </>
  );
}
