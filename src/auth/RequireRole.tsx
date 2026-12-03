import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import type { Role } from "../lib/types";
import type { ReactNode } from "react";

export const homeFor = (r: Role) => (r === "admin" ? "/admin" : "/espace");

/** Page réservée à un rôle. Ce contrôle améliore l'affichage ; la vraie sécurité est assurée par les règles RLS de la base. */
export default function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { loading, session, profile } = useAuth();
  const loc = useLocation();
  if (loading || (session && !profile)) return <p className="w note" style={{ padding: 24 }}>Chargement…</p>;
  if (!session || !profile) return <Navigate to="/connexion" state={{ from: loc.pathname }} replace />;
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />;
  return <>{children}</>;
}
