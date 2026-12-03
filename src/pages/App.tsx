import { Navigate, Route, Routes } from "react-router-dom";
import RequireRole from "./auth/RequireRole";
import { AppLayout, PublicLayout } from "./components/Layout";
import { configOk } from "./lib/supabase";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Track from "./pages/Track";
import ClientDashboard from "./pages/client/Dashboard";
import ClientColis from "./pages/client/Colis";
import ClientSuivi from "./pages/client/Suivi";
import ClientFret from "./pages/client/Fret";
import ClientNotifications from "./pages/client/Notifications";
import ClientProfil from "./pages/client/Profil";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminColis from "./pages/admin/Colis";
import AdminTarifs from "./pages/admin/Tarifs";
import AdminDevis from "./pages/admin/Devis";

export default function App() {
  if (!configOk) return (
    <div className="w" style={{ maxWidth: 560, paddingTop: 40 }}>
      <div className="card"><h2>Configuration manquante</h2>
        <p>Créez un fichier <b>.env</b> à la racine du projet (copie de <b>.env.example</b>) avec :</p>
        <pre style={{ whiteSpace: "pre-wrap" }}>VITE_SUPABASE_URL=…{"\n"}VITE_SUPABASE_ANON_KEY=…</pre>
        <p className="note">Valeurs disponibles dans Supabase &gt; Project Settings &gt; API. Redémarrez ensuite <b>npm run dev</b>.</p></div></div>
  );
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} /><Route path="/connexion" element={<Login />} /><Route path="/inscription" element={<Signup />} /><Route path="/suivi" element={<Track />} />
      </Route>
      <Route path="/espace" element={<RequireRole role="client"><AppLayout /></RequireRole>}>
        <Route index element={<ClientDashboard />} /><Route path="colis" element={<ClientColis />} /><Route path="suivi" element={<ClientSuivi />} />
        <Route path="fret" element={<ClientFret />} /><Route path="notifications" element={<ClientNotifications />} /><Route path="profil" element={<ClientProfil />} />
      </Route>
      <Route path="/admin" element={<RequireRole role="admin"><AppLayout /></RequireRole>}>
        <Route index element={<AdminDashboard />} /><Route path="colis" element={<AdminColis />} /><Route path="tarifs" element={<AdminTarifs />} /><Route path="devis" element={<AdminDevis />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
