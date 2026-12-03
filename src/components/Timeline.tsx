import { Check, FileText, MapPin, Package, Plane, Truck, Warehouse, type LucideIcon } from "lucide-react";
import { STATUTS, idx } from "../lib/status";
import { fd } from "../lib/format";

const ICONS: LucideIcon[] = [FileText, Warehouse, Package, Package, Plane, Truck, MapPin, FileText, Package, Check];
export interface TlEvent { statut: string; date: string; commentaire?: string | null; photoUrl?: string }

/** Chronologie : une étape n'est « faite » que si un événement a réellement été enregistré. */
export default function Timeline({ statut, events, pub = false }: { statut: string; events: TlEvent[]; pub?: boolean }) {
  const i = idx(statut);
  const last = (s: string) => [...events].filter((e) => e.statut === s).sort((a, b) => a.date.localeCompare(b.date)).pop();
  return (
    <>
      <div className="pb" aria-hidden="true"><i style={{ width: `${(i + 1) * 10}%` }} /></div>
      <ul className="tl2">
        {STATUTS.map((s, k) => {
          const h = last(s), skipped = !h && k < i, Icon = ICONS[k];
          return (
            <li key={s} className={[h ? "d" : "", k === i ? "c" : "", skipped ? "s" : ""].join(" ")}>
              <span className="ib"><Icon size={16} /></span><b>{s}</b>
              {h && <small>{fd(h.date)}{!pub && h.commentaire ? ` · ${h.commentaire}` : ""}</small>}
              {h && !pub && h.photoUrl && <img src={h.photoUrl} alt="Justificatif de l’étape" />}
              {skipped && <small>Étape non enregistrée</small>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
