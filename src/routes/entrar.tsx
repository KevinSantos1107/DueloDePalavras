import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PublicShell } from "@/components/AppShell";
import { AuthScreen } from "@/components/AuthScreen";
import { useAuth } from "@/lib/auth";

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
    if (session) void navigate({ to: "/", replace: true });
  }, [session, navigate]);
  return (
    <PublicShell>
      <AuthScreen />
    </PublicShell>
  );
}
