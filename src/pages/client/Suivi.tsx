import { listMyColis } from "../../api/colis";
import { signedUrls } from "../../api/storage";
import Timeline from "../../components/Timeline";
import { useAsync } from "../../lib/hooks";

export default function Suivi() {
  const q = useAsync(async () => { const c = await listMyColis(); return { c, urls: await signedUrls("colis-photos", c.flatMap((x) => x.historique_suivi.map((h) => h.photo_path ?? ""))) }; }, []);
  return (
    <>
      <h2 style={{ margin: "18px 0 10px" }}>Suivi de mes colis</h2>
      {q.loading && <p className="note">Chargement…</p>}{q.error && <div className="errbox">{q.error}</div>}
      {q.data?.c.map((c) => (
        <div key={c.id} className="card"><b>{c.id}</b> · {c.description}<div className="note">{c.statut}</div>
          <Timeline statut={c.statut} events={c.historique_suivi.map((h) => ({ statut: h.statut, date: h.evenement_at, commentaire: h.commentaire, photoUrl: h.photo_path ? q.data!.urls[h.photo_path] : undefined }))} /></div>))}
      {q.data && !q.data.c.length && <p className="note">Enregistrez un colis pour le suivre ici. Le suivi reflète uniquement les étapes saisies par Easy Express.</p>}
    </>
  );
}
