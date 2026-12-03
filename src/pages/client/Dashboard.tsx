import { Link } from "react-router-dom";
import { Calculator, MapPin, Package, Plus, Truck } from "lucide-react";
import { listMyColis } from "../../api/colis";
import { listNotifications } from "../../api/notifications";
import { useAuth } from "../../auth/AuthContext";
import { useAsync } from "../../lib/hooks";
import { auTogo, enCours } from "../../lib/status";
import { fd } from "../../lib/format";

export default function Dashboard() {
  const { profile } = useAuth();
  const colis = useAsync(listMyColis, []), notifs = useAsync(listNotifications, []);
  const c = colis.data ?? [];
  const K = ({ I, n, l }: { I: typeof Package; n: number; l: string }) => <div className="card kpi"><span className="ibx"><I size={22} /></span><div><b>{n}</b><span className="note">{l}</span></div></div>;
  return (
    <>
      <h2 style={{ margin: "18px 0 10px" }}>Bonjour {profile?.nom.split(" ")[0]}</h2>
      {colis.error && <div className="errbox">{colis.error}</div>}
      <div className="g2"><K I={Package} n={c.length} l="colis au total" /><K I={Truck} n={c.filter((x) => enCours(x.statut)).length} l="colis en cours" /><K I={MapPin} n={c.filter((x) => auTogo(x.statut)).length} l="arrivés au Togo" /></div>
      <h3 style={{ margin: "20px 0 10px" }}>Raccourcis</h3>
      <div className="g3">
        <Link className="todo" style={{ flexDirection: "column", textAlign: "center" }} to="/espace/colis"><Plus size={22} />Enregistrer un colis</Link>
        <Link className="todo" style={{ flexDirection: "column", textAlign: "center" }} to="/espace/fret"><Calculator size={22} />Calculer mon fret</Link>
        <Link className="todo" style={{ flexDirection: "column", textAlign: "center" }} to="/espace/suivi"><MapPin size={22} />Suivre un colis</Link>
      </div>
      <h3 style={{ margin: "20px 0 6px" }}>Dernières notifications</h3>
      <div className="card">{(notifs.data ?? []).slice(0, 5).map((n) => <div key={n.id} className="rs"><span>{n.message}</span><small className="note">{fd(n.created_at)}</small></div>)}{!notifs.data?.length && <p className="note">Aucune activité pour le moment. Enregistrez votre premier colis.</p>}</div>
    </>
  );
}
