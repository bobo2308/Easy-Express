import { describe, expect, it } from "vitest";
import { type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ToastProvider } from "./components/Toast";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Track from "./pages/Track";
import ClientDashboard from "./pages/client/Dashboard";
import ClientColis from "./pages/client/Colis";
import ClientFret from "./pages/client/Fret";
import AdminColis from "./pages/admin/Colis";
import AdminTarifs from "./pages/admin/Tarifs";
import Timeline from "./components/Timeline";
import Logo from "./components/Logo";
import App from "./App";

const page = (el: ReactElement, path = "/") =>
  renderToString(<MemoryRouter initialEntries={[path]}><ToastProvider><AuthProvider><Routes><Route path="*" element={el} /></Routes></AuthProvider></ToastProvider></MemoryRouter>);

describe("affichage des pages (aucune erreur au rendu)", () => {
  it("sans fichier .env : message d'aide clair", () => {
    const h = renderToString(<MemoryRouter><App /></MemoryRouter>);
    expect(h).toContain("Configuration manquante");
    expect(h).toContain("VITE_SUPABASE_URL");
  });
  it("accueil : boutons, calculateur, suivi public, étapes", () => {
    const h = page(<Home />);
    for (const t of ["Vos marchandises de Chine", "Créer un compte", "Se connecter", "Calculateur de fret", "Suivre un colis", "Comment ça marche", "Pourquoi choisir Easy Express", "Acheter pour moi"]) expect(h).toContain(t);
  });
  it("connexion et inscription", () => {
    expect(page(<Login />)).toContain("Se connecter");
    const s = page(<Signup />); expect(s).toContain("Créer un compte"); expect(s).toContain('type="password"');
  });
  it("suivi public", () => { expect(page(<Track />)).toContain("Numéro de suivi"); });
  it("pages client et administrateur (état de chargement)", () => {
    for (const el of [<ClientDashboard />, <ClientColis />, <ClientFret />, <AdminColis />, <AdminTarifs />]) expect(page(el).length).toBeGreaterThan(50);
  });
  it("logo et chronologie : seules les étapes enregistrées sont cochées", () => {
    expect(renderToString(<Logo />)).toContain("<path");
    const h = renderToString(<Timeline statut="Colis expédié de Chine" events={[
      { statut: "Colis enregistré", date: "2026-12-01T10:00:00Z" }, { statut: "Colis reçu à l’entrepôt en Chine", date: "2026-12-02T10:00:00Z" }, { statut: "Colis expédié de Chine", date: "2026-12-03T10:00:00Z", commentaire: "Vol CA123" }]} />);
    expect((h.match(/class="d /g) ?? []).length).toBe(3);
    expect((h.match(/Étape non enregistrée/g) ?? []).length).toBe(2);
    expect(h).toContain("Vol CA123");
    expect(renderToString(<Timeline pub statut="Colis enregistré" events={[{ statut: "Colis enregistré", date: "2026-12-01T10:00:00Z", commentaire: "secret" }]} />)).not.toContain("secret");
  });
});
