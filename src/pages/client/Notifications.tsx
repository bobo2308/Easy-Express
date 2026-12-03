import { useNavigate } from "react-router-dom";
import { listNotifications, markAllRead, markRead } from "../../api/notifications";
import { useAsync } from "../../lib/hooks";
import { fd } from "../../lib/format";

const ROUTES: Record<string, string> = { suivi: "/espace/suivi", compte: "/espace/profil", fret: "/espace/fret", achat: "/espace", dash: "/espace" };

export default function Notifications() {
  const q = useAsync(listNotifications, []), nav = useNavigate();
  const nonLues = (q.data ?? []).filter((n) => !n.lu).length;
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center", margin: "18px 0 10px" }}>
        <b>{nonLues ? `${nonLues} non lue${nonLues > 1 ? "s" : ""}` : "Tout est lu"}</b>
        {nonLues > 0 && <button className="btn o s" onClick={() => markAllRead().then(q.reload)}>Tout marquer comme lu</button>}
      </div>
      {q.error && <div className="errbox">{q.error}</div>}
      {q.data?.map((n) => (
        <button key={n.id} className="todo" style={{ opacity: n.lu ? 0.75 : 1, borderColor: n.lu ? undefined : "var(--t)" }}
          onClick={async () => { await markRead(n.id); nav(ROUTES[n.lien ?? "dash"] ?? "/espace"); }}>
          <span style={{ minWidth: 0 }}><span style={{ display: "block", fontWeight: n.lu ? 400 : 700 }}>{n.message}</span><small className="note">{fd(n.created_at)}</small></span>
          {!n.lu && <span className="tag w">Nouveau</span>}
        </button>))}
      {q.data && !q.data.length && <p className="note">Aucune notification pour le moment.</p>}
    </>
  );
}
