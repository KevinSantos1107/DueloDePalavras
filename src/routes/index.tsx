import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowRight, Bot, CalendarDays, Users, Trophy, Swords } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { PublicShell, useOnlineCount } from "@/components/AppShell";
import { MatchmakingModal } from "@/components/MatchmakingModal";
import { HeroArt } from "@/components/HeroArt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { MODES, errorMessage, type Mode } from "@/lib/game";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LETRA DUEL — Duelo de Palavras Online" },
      { name: "description", content: "Desafie alguém em um duelo de palavras online: Termo, Dueto ou Quarteto, em tempo real." },
      { property: "og:title", content: "LETRA DUEL — Duelo de Palavras Online" },
      { property: "og:description", content: "Desafie alguém em um duelo de palavras online: Termo, Dueto ou Quarteto, em tempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODE_LETTERS: Record<Mode, string[]> = { termo: ["T"], dueto: ["D", "U"], quarteto: ["Q", "U", "A", "R"] };
const PENDING_KEY = "letra-duel-pending-mode";

function ModeIcon({ mode }: { mode: Mode }) {
  const letters = MODE_LETTERS[mode];
  return (
    <span className={cn("grid h-16 place-content-center gap-1", letters.length === 4 ? "grid-cols-2" : letters.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
      {letters.map((l, i) => (
        <span
          key={i}
          className={cn(
            "flex items-center justify-center rounded-md font-extrabold text-brand-dark",
            letters.length === 1 ? "h-14 w-14 text-3xl" : letters.length === 2 ? "h-11 w-11 text-xl" : "h-7 w-7 text-sm",
            i % 3 === 1 ? "bg-tile-present" : "bg-primary",
          )}
        >
          {l}
        </span>
      ))}
    </span>
  );
}

function Index() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const online = useOnlineCount(userId);
  const [mode, setMode] = useState<Mode | null>(null);
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Mode | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const close = useCallback(() => setMode(null), []);

  // After signing in (modal or Google redirect), resume the mode the visitor picked.
  useEffect(() => {
    if (!userId) return;
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (pending === "termo" || pending === "dueto" || pending === "quarteto") {
      sessionStorage.removeItem(PENDING_KEY);
      setAuthOpen(false);
      setSelected(pending);
      setMode(pending);
    }
  }, [userId]);

  function pick(m: Mode) {
    setSelected(m);
    if (!userId) {
      sessionStorage.setItem(PENDING_KEY, m);
      setAuthOpen(true);
      return;
    }
    setMode(m);
  }

  function playNow() {
    document.getElementById("modos")?.scrollIntoView({ behavior: "smooth" });
  }

  async function join(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!userId) {
      setAuthOpen(true);
      return;
    }
    const { data, error } = await supabase.rpc("join_private_room", { p_code: code });
    if (error || !data) {
      toast.error(errorMessage(error));
      return;
    }
    void navigate({ to: "/sala/$roomId", params: { roomId: data } });
  }

  return (
    <PublicShell>
      <section className="bg-brand-dark">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 md:grid-cols-2 md:pb-24 md:pt-16">
          <div>
            {userId && (
              <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-brand-deep px-3 py-1 text-sm font-medium text-on-dark">
                <span className="h-2 w-2 animate-pulse rounded-full bg-brand-vivid" /> Você está online · {online} jogador
                {online === 1 ? "" : "es"} agora
              </span>
            )}
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-on-dark sm:text-[44px]">
              Desafie alguém em um <span className="text-brand-vivid">duelo de palavras</span>!
            </h1>
            <p className="mt-4 max-w-lg text-base text-brand-gray">
              Descubra a palavra do seu adversário em um jogo rápido, inteligente e online.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" onClick={playNow}>
                Jogar agora <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="border-brand-soft/40 bg-transparent text-on-dark hover:bg-brand-deep hover:text-on-dark"
              >
                <Link to="/ranking">Ver ranking</Link>
              </Button>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      <section id="modos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <div className="text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-[28px]">Escolha seu modo de jogo</h2>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Escolha seu desafio e prepare-se para enfrentar outro jogador.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(MODES) as Mode[]).map((m) => {
            const info = MODES[m];
            const active = selected === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => pick(m)}
                aria-pressed={active}
                className={cn(
                  "group flex flex-col items-center rounded-[18px] border bg-brand-deep p-6 text-center text-on-dark shadow-card transition duration-300 hover:-translate-y-1.5 hover:border-brand-vivid hover:shadow-glow focus-visible:outline-2 focus-visible:outline-brand-vivid active:scale-[0.98]",
                  active ? "border-brand-vivid shadow-glow ring-2 ring-brand-vivid/50" : "border-brand-soft/20",
                )}
              >
                <ModeIcon mode={m} />
                <h3 className="mt-5 text-xl font-bold tracking-wide">{info.name.toUpperCase()}</h3>
                <p className="mt-1.5 text-sm text-brand-gray">
                  {info.size === 1 ? "Descubra 1 palavra de 5 letras." : `Descubra ${info.size} palavras simultaneamente.`}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2 text-[13px] font-semibold">
                  <span className="rounded-full bg-brand-dark/60 px-3 py-1">
                    {info.size} palavra{info.size > 1 ? "s" : ""} por jogador
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-brand-dark/60 px-3 py-1">
                    <Swords className="h-3.5 w-3.5" /> 1 vs 1
                  </span>
                </div>
                <span className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-tile-present">
                  <Trophy className="h-4 w-4" /> +{info.points} pts por vitória
                </span>
                <span className="mt-6 flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-[15px] font-semibold text-brand-dark transition group-hover:bg-brand-vivid group-hover:gap-2.5">
                  Jogar <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            );
          })}
        </div>

        <div className="mx-auto mt-12 max-w-5xl space-y-5">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/30 bg-brand-dark p-6 text-on-dark shadow-card sm:flex-row sm:items-center">
            <div className="flex items-start gap-4 sm:items-center">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-brand-dark">
                <CalendarDays className="h-6 w-6" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">Desafio Diário</h3>
                  <span className="rounded-full bg-brand-deep px-2.5 py-0.5 text-xs font-semibold text-brand-vivid">
                    Termo · Dueto · Quarteto
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-brand-gray">
                  As mesmas palavras do dia para todo mundo, renovadas toda meia-noite, com estatísticas individuais por modo.
                </p>
              </div>
            </div>
            <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">
              {(Object.keys(MODES) as Mode[]).map((m) => (
                <Button key={m} size="sm" variant={m === "termo" ? "default" : "outline"} className={m === "termo" ? "" : "border-brand-soft/30 bg-transparent text-on-dark hover:bg-brand-deep hover:text-on-dark"} asChild>
                  <Link to="/desafio-diario" search={{ modo: m }}>
                    {MODES[m].name}
                  </Link>
                </Button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="grid items-center gap-4 rounded-2xl bg-brand-soft p-6 sm:grid-cols-[auto_minmax(0,1fr)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-brand-dark">
                <Bot className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold">Jogar Solo (vs IA)</h3>
                <p className="text-sm text-muted-foreground">Treine contra o computador sem alterar o ranking.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(Object.keys(MODES) as Mode[]).map((m) => (
                    <Button key={m} variant="outline" size="sm" className="bg-card" asChild>
                      <Link to="/solo" search={{ modo: m }}>
                        {MODES[m].name}
                      </Link>
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid items-center gap-4 rounded-2xl bg-brand-soft p-6 sm:grid-cols-[auto_minmax(0,1fr)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-brand-dark">
                <Users className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold">Tem um código de convite?</h3>
                <form onSubmit={join} className="mt-3 flex gap-2">
                  <Input
                    aria-label="Código da sala"
                    placeholder="Ex: A1B2C3"
                    value={code}
                    maxLength={6}
                    className="h-10 bg-card"
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                  />
                  <Button type="submit" disabled={code.length < 6}>
                    Entrar
                  </Button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      <MatchmakingModal mode={mode} onClose={close} />
      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false);
          sessionStorage.removeItem(PENDING_KEY);
        }}
        {...(selected ? { reason: `Entre ou crie sua conta gratuitamente para jogar ${MODES[selected].name}.` } : {})}
      />
    </PublicShell>
  );
}
