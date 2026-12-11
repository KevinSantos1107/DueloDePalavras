import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/game";

type View = "in" | "up" | "forgot";

function cleanRedirectUrl(): string {
  return `${window.location.origin}${window.location.pathname}${window.location.search}`;
}

/** Sign-in / sign-up / password-reset form, used on /entrar and inside the auth modal. */
export function AuthForm({ initial = "in" }: { initial?: View }) {
  const [view, setView] = useState<View>(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<"" | "confirm" | "reset">("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (view === "up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: cleanRedirectUrl(), data: { nickname: nickname.trim() } },
        });
        if (error) throw error;
        if (!data.session) setSent("confirm");
      } else if (view === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("reset");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: cleanRedirectUrl() },
    });
    if (error) toast.error(errorMessage(error));
  }

  if (sent)
    return (
      <div className="rounded-2xl border bg-card p-6 text-center">
        <p className="font-semibold">Confira seu e-mail</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {sent === "confirm"
            ? `Enviamos um link de confirmação para ${email}. Depois de confirmar, volte e entre.`
            : `Enviamos um link para ${email} para você criar uma nova senha.`}
        </p>
        <Button className="mt-4" variant="outline" onClick={() => { setSent(""); setView("in"); }}>
          Voltar para entrar
        </Button>
      </div>
    );

  return (
    <div className="space-y-4">
      {view !== "forgot" && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
          {(["in", "up"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={
                "rounded-lg py-2 text-[15px] font-semibold transition " +
                (view === v ? "bg-primary text-brand-dark shadow-xs" : "text-muted-foreground hover:text-foreground")
              }
            >
              {v === "in" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        {view === "up" && (
          <div className="space-y-1.5">
            <Label htmlFor="nick">Apelido</Label>
            <Input id="nick" required maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {view !== "forgot" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pass">Senha</Label>
              {view === "in" && (
                <button type="button" onClick={() => setView("forgot")} className="text-[13px] font-medium text-brand-deep hover:underline">
                  Esqueci minha senha
                </button>
              )}
            </div>
            <Input id="pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {view === "in" ? "Entrar" : view === "up" ? "Criar conta" : "Enviar link de recuperação"}
        </Button>
        {view === "forgot" ? (
          <button type="button" onClick={() => setView("in")} className="w-full text-sm text-muted-foreground hover:underline">
            Voltar para entrar
          </button>
        ) : (
          <>
            <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
            </div>
            <Button type="button" variant="outline" className="w-full" onClick={() => void google()}>
              <GoogleG /> Continuar com Google
            </Button>
          </>
        )}
      </form>
    </div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function AuthScreen() {
  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">Pronto para o duelo?</h1>
      <p className="mt-2 text-center text-[15px] text-muted-foreground">
        Entre ou crie sua conta gratuitamente para desafiar outros jogadores.
      </p>
      <div className="mt-8 rounded-2xl border bg-card p-6 shadow-card">
        <AuthForm />
      </div>
      <Link to="/" className="mt-4 text-center text-sm text-muted-foreground hover:underline">Voltar ao início</Link>
    </div>
  );
}
