import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import type { Profile } from "../lib/types";

interface AuthState {
  loading: boolean; session: Session | null; profile: Profile | null;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, nom: string, tel: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  refreshProfile(): Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);
export const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error("useAuth hors AuthProvider"); return c; };

async function loadProfile(uid: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
  return (data as Profile | null) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    // Session conservée par Supabase dans le navigateur : l'utilisateur reste connecté d'une visite à l'autre.
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setProfile(data.session ? await loadProfile(data.session.user.id) : null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) setProfile(null);
      else setTimeout(() => loadProfile(s.user.id).then((p) => alive && setProfile(p)), 0);   // hors du verrou d'authentification
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const value: AuthState = {
    loading, session, profile,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou mot de passe incorrect" : error.message);
    },
    async signUp(email, password, nom, tel) {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { nom: nom.trim(), tel: tel.trim() } } });
      if (error) throw new Error(error.message);
      return { needsConfirmation: !data.session };   // vrai si la confirmation par e-mail est activée dans Supabase
    },
    async signOut() { await supabase.auth.signOut(); },
    async refreshProfile() { if (session) setProfile(await loadProfile(session.user.id)); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
