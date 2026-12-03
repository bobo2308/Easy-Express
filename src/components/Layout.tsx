import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Calculator as CalcIcon, FileText, House, MapPin, Menu, Package, Search, User, type LucideIcon } from "lucide-react";
import Logo from "./Logo";
import { useAuth } from "../auth/AuthContext";
import { countUnread } from "../api/notifications";

interface Item { to: string; label: string; icon: LucideIcon; end?: boolean }
const CLIENT: Item[] = [
  { to: "/espace", label: "Accueil", icon: House, end: true }, { to: "/espace/colis", label: "Colis", icon: Package },
  { to: "/espace/suivi", label: "Suivi", icon: MapPin }, { to: "/espace/fret", label: "Fret", icon: CalcIcon },
];
const CLIENT_MORE: Item[] = [{ to: "/espace/notifications", label: "Notifications", icon: Bell }, { to: "/espace/profil", label: "Profil", icon: User }];
const ADMIN: Item[] = [
  { to: "/admin", label: "Accueil", icon: House, end: true }, { to: "/admin/colis", label: "Colis", icon: Package },
  { to: "/admin/tarifs", label: "Tarifs", icon: CalcIcon }, { to: "/admin/devis", label: "Devis", icon: FileText },
];

export function PublicLayout() {
  const nav = useNavigate();
  return (
    <>
      <header className="top">
        <button className="logo" onClick={() => nav("/")} aria-label="Accueil"><Logo height={44} /></button>
        <div className="row">
          <Link className="btn o s" to="/suivi" aria-label="Suivre un colis"><Search size={18} /></Link>
          <Link className="btn o s" to="/connexion">Connexion</Link>
          <Link className="btn s" to="/inscription">Créer un compte</Link>
        </div>
      </header>
      <Outlet />
      <footer className="w note" style={{ padding: "0 18px 24px" }}>EASY EXPRESS · Responsable : Bobo Léger</footer>
    </>
  );
}

export function AppLayout() {
  const { profile, signOut } = useAuth();
  const loc = useLocation(), nav = useNavigate();
  const [more, setMore] = useState(false), [unread, setUnread] = useState(0);
  const admin = profile?.role === "admin";
  useEffect(() => { setMore(false); }, [loc.pathname]);
  useEffect(() => { if (!admin) countUnread().then(setUnread).catch(() => {}); }, [admin, loc.pathname]);
  const main = admin ? ADMIN : CLIENT, extra = admin ? [] : CLIENT_MORE;
  const link = (i: Item, cls = "") => <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `${cls} ${isActive ? "active" : ""}`}><i.icon size={22} /><span>{i.label}</span></NavLink>;
  return (
    <>
      <header className="top">
        <button className="logo" onClick={() => nav(admin ? "/admin" : "/espace")} aria-label="Accueil"><Logo height={44} />{admin && <span className="tag" style={{ alignSelf: "center", marginLeft: 8 }}>Admin</span>}</button>
        <div className="row">
          {!admin && <Link className="btn o s" to="/espace/notifications" aria-label={`Notifications${unread ? ` (${unread} non lues)` : ""}`}><Bell size={18} />{unread > 0 && <span className="bdg">{unread}</span>}</Link>}
          <button className="btn o s" onClick={() => signOut().then(() => nav("/"))}>Quitter</button>
        </div>
      </header>
      <main className="w pg">
        <div className="bar" role="navigation">
          {main.map((i) => link(i))}
          {extra.map((i) => link(i, "ex"))}
          {extra.length > 0 && <button className={`more ${extra.some((i) => loc.pathname.startsWith(i.to)) ? "on" : ""}`} onClick={() => setMore(!more)}><Menu size={22} /><span>Plus</span></button>}
        </div>
        {more && <div className="sheet" onClick={() => setMore(false)}><div>{extra.map((i) => <NavLink key={i.to} to={i.to}><i.icon size={22} />{i.label}</NavLink>)}</div></div>}
        <Outlet />
      </main>
    </>
  );
}
