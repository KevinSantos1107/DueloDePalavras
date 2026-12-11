import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PublicShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { useAuth } from "@/lib/auth";
import { POST_AUTH_RETURN_KEY } from "@/lib/dailyChallenge";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — LETRA DUEL" },
      { name: "description", content: "Entre ou crie sua conta para jogar duelos de palavras online." },
      { property: "og:title", content: "Entrar — LETRA DUEL" },
      { property: "og:description", content: "Entre ou crie sua conta para jogar duelos de palavras online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignIn,
});

function SignIn() {
  const { session } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!session) return;
    const returnTo = typeof window !== "undefined" ? window.sessionStorage.getItem(POST_AUTH_RETURN_KEY) : null;
    if (returnTo === "/desafio-diario") {
      window.sessionStorage.removeItem(POST_AUTH_RETURN_KEY);
      void navigate({ to: "/desafio-diario", replace: true });
      return;
    }
    void navigate({ to: "/", replace: true });
  }, [session, navigate]);
  return (
    <PublicShell>
      <AuthScreen />
    </PublicShell>
  );
}
