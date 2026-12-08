import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PublicShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/game";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — LETRA DUEL" },
      { name: "description", content: "Crie uma nova senha para sua conta LETRA DUEL." },
      { property: "og:title", content: "Nova senha — LETRA DUEL" },
      { property: "og:description", content: "Crie uma nova senha para sua conta LETRA DUEL." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Senha atualizada!");
    void navigate({ to: "/" });
  }
  return (
    <PublicShell>
      <main className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-3xl font-bold">Criar nova senha</h1>
        <form onSubmit={save} className="mt-6 space-y-4 rounded-2xl border bg-card p-6 shadow-card">
          <div className="space-y-1.5">
            <Label htmlFor="np">Nova senha</Label>
            <Input id="np" type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>Salvar senha</Button>
        </form>
      </main>
    </PublicShell>
  );
}
