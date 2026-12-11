import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { session: Session | null; loading: boolean };
const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      setState({ session, loading: false });
    });

    async function initSession() {
      if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
        const raw = window.location.hash.replace(/^#+/, "");
        const params = new URLSearchParams(raw);
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        if (accessToken && refreshToken) {
          const { data: setRes } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (setRes.session) {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
            setState({ session: setRes.session, loading: false });
            return;
          }
        }
      }
      const { data: d } = await supabase.auth.getSession();
      setState({ session: d.session, loading: false });
    }

    void initSession();
    return () => data.subscription.unsubscribe();
  }, []);
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
