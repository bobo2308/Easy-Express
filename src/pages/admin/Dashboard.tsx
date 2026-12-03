import { Link } from "react-router-dom";
import { Box, Clock, CreditCard, Layers, MapPin, ShoppingCart, Truck, User } from "lucide-react";
import { getStats } from "../../api/admin";
import { useAsync } from "../../lib/hooks";
import { fc } from "../../lib/format";

export default function AdminDashboard() {
  const q = useAsync(getStats, []);
  const s = q.data;
  const K = ({ I, n, l }: { I: typeof Box; n: number; l: string }) => <div className="card kpi"><span className="ibx"><I size={22} /></span><div><b>{n}</b><span className="note">{l}</span></div></div>;
  if (q.loading) return <p className="note" style={{ marginTop: 18 }}>Chargement…</p>;
  if (q.error) return <div className="errbox" style={{ marginTop: 18 }}>{q.error}</div>;
  if (!s) return <div className="warnbox" style={{ marginTop: 18 }}>Statistiques indisponibles : ce compte n’est pas administrateur.</div>;
  const row = (label: string, n: number, to?: string) => {
    const inner = <><span>{label}</span><span className={`tag ${n ? "w" : ""}`}>{n}</span></>;
    return to ? <Link key={label} className="todo" to={to}>{inner}</Link> : <div key={label} className="todo" style={{ cursor: "default" }}>{inner}</div>;
  };
  return (
    <>
      <div className="g2" style={{ marginTop: 18 }}>
        <K I={User} n={s.clients} l="clients" /><K I={Box} n={s.colis_total} l="colis au total" /><K I={Clock} n={s.en_attente_reception} l="en attente de réception" />
        <K I={Truck} n={s.en_transit} l="en transit" /><K I={MapPin} n={s.arrives_togo} l="arrivés au Togo" /><K I={Layers} n={s.expeditions_actives} l="expéditions actives" />
        <K I={ShoppingCart} n={s.demandes_achat} l="demandes d’achat" /><K I={CreditCard} n={s.paiements_en_attente} l="paiements en attente" />
      </div>
      <div className="card"><div className="rs"><span>Facturé (factures émises)</span><b>{fc(s.facture)}</b></div><div className="rs"><span>Encaissé (paiements confirmés)</span><b>{fc(s.encaisse)}</b></div><div className="rs"><span>En attente de validation</span><b>{fc(s.montant_en_attente)}</b></div></div>
      <h3 style={{ margin: "18px 0 10px" }}>À traiter</h3>
      {row("Colis à réceptionner", s.en_attente_reception, `/admin/colis?statut=${encodeURIComponent("Colis enregistré")}`)}
      {row("Demandes de devis de fret", s.devis_fret_nouveaux, "/admin/devis")}
      {row("Devis d’achat à établir (module à venir)", s.achats_a_chiffrer)}
      {row("Paiements à valider (module à venir)", s.paiements_en_attente)}
    </>
  );
}
