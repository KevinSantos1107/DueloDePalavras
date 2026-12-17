import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ArrowRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  Clock,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { PublicShell, useOnlineCount } from "@/components/AppShell";
import { MatchmakingModal } from "@/components/MatchmakingModal";
import { OnlineModeModal, type OnlineEntryKind } from "@/components/OnlineModeModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import {
  DAILY_MODE_ATTEMPTS,
  formatCountdown,
  getDailyDateKey,
  getDailyModeProgress,
  getMsUntilMidnight,
  type DailyModeProgress,
} from "@/lib/dailyChallenge";
import { MODES, errorMessage, type Mode } from "@/lib/game";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LETRA DUEL — Duelo de Palavras Online" },
      {
        name: "description",
        content:
          "Desafie alguém em um duelo de palavras online: Termo, Dueto ou Quarteto, em tempo real.",
      },
      { property: "og:title", content: "LETRA DUEL — Duelo de Palavras Online" },
      {
        property: "og:description",
        content:
          "Desafie alguém em um duelo de palavras online: Termo, Dueto ou Quarteto, em tempo real.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-cover.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/og-cover.jpg" },
    ],
  }),
  component: Index,
});

const PENDING_KEY = "letra-duel-pending-mode";
const PENDING_KIND_KEY = "letra-duel-pending-kind";

function Index() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const remoteDaily = session?.user.user_metadata?.["daily_challenge"];
  const online = useOnlineCount(userId);
  const [mode, setMode] = useState<Mode | null>(null);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);
  const [creatingPrivate, setCreatingPrivate] = useState(false);
  const [code, setCode] = useState("");
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Mode | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [countdown, setCountdown] = useState<string>("");
  const [dailyProgress, setDailyProgress] = useState<Record<Mode, DailyModeProgress | null>>({
    termo: null,
    dueto: null,
    quarteto: null,
  });
  const close = useCallback(() => setMode(null), []);

  const createPrivateRoom = useCallback(
    async (m: Mode) => {
      setCreatingPrivate(true);
      try {
        const { data: roomCode, error } = await supabase.rpc("create_private_room", { p_mode: m });
        if (error || !roomCode) {
          toast.error(errorMessage(error));
          return;
        }
        const { data: room, error: roomErr } = await supabase
          .from("rooms")
          .select("id")
          .eq("code", roomCode)
          .maybeSingle();
        if (roomErr || !room) {
          toast.error("Não foi possível abrir a sala privada.");
          return;
        }
        void navigate({ to: "/sala/$roomId", params: { roomId: room.id } });
      } finally {
        setCreatingPrivate(false);
      }
    },
    [navigate],
  );

  // Live countdown to midnight & today's daily challenge progress per mode.
  useEffect(() => {
    function syncDailyUi() {
      const todayKey = getDailyDateKey();
      setCountdown(formatCountdown(getMsUntilMidnight()));
      setDailyProgress(getDailyModeProgress(todayKey, userId, remoteDaily));
    }
    syncDailyUi();
    const timer = setInterval(syncDailyUi, 1000);
    return () => clearInterval(timer);
  }, [userId, remoteDaily]);

  // After signing in (modal or Google redirect), resume the mode and entry kind the visitor picked.
  useEffect(() => {
    if (!userId) return;
    const pending = sessionStorage.getItem(PENDING_KEY);
    const pendingKind = sessionStorage.getItem(PENDING_KIND_KEY);
    if (pending === "termo" || pending === "dueto" || pending === "quarteto") {
      sessionStorage.removeItem(PENDING_KEY);
      sessionStorage.removeItem(PENDING_KIND_KEY);
      setAuthOpen(false);
      setSelected(pending);
      if (pendingKind === "private") {
        void createPrivateRoom(pending);
      } else {
        setMode(pending);
      }
    }
  }, [userId, createPrivateRoom]);

  function pick(m: Mode, kind: OnlineEntryKind = "queue") {
    if (creatingPrivate) return;
    setSelected(m);
    if (!userId) {
      sessionStorage.setItem(PENDING_KEY, m);
      sessionStorage.setItem(PENDING_KIND_KEY, kind);
      setAuthOpen(true);
      return;
    }
    if (kind === "private") {
      void createPrivateRoom(m);
      return;
    }
    setMode(m);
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
      {/* Topo em destaque: chamada principal + Desafio Diário logo no início */}
      <section className="bg-brand-dark">
        <div className="mx-auto grid max-w-6xl gap-7 px-4 pb-10 pt-7 sm:pb-14 sm:pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:pb-16 lg:pt-14">
          <div className="min-w-0">
            {userId && (
              <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-deep px-3 py-1 text-xs font-medium text-on-dark sm:mb-5 sm:text-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-brand-vivid" />
                Você está online · {online} jogador{online === 1 ? "" : "es"} agora
              </span>
            )}
            <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight text-on-dark sm:text-4xl lg:text-[44px]">
              Desafie sua mente em um <span className="text-brand-vivid">duelo de palavras</span>!
            </h1>
            <p className="mt-3 max-w-lg text-pretty text-sm text-brand-gray sm:mt-4 sm:text-base">
              Encare o desafio diário com todo mundo ou enfrente outro jogador ao vivo em tempo
              real.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
              <Button
                size="lg"
                className="min-h-11 w-full sm:w-auto"
                disabled={creatingPrivate}
                onClick={() => setOnlineModalOpen(true)}
              >
                <Swords className="h-4 w-4" aria-hidden="true" />
                {creatingPrivate ? "Criando sala…" : "Duelo Online"}
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="min-h-11 w-full border-brand-soft/40 bg-transparent text-on-dark hover:bg-brand-deep hover:text-on-dark sm:w-auto"
              >
                <Link to="/ranking">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  Ver ranking
                </Link>
              </Button>
            </div>
          </div>

          {/* Desafio Diário em destaque */}
          <div className="relative min-w-0 overflow-hidden rounded-3xl border border-brand-vivid/40 bg-brand-deep/80 p-5 text-on-dark shadow-glow sm:p-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-vivid/15 blur-2xl"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 sm:items-center">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-brand-dark sm:h-12 sm:w-12">
                  <CalendarDays className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-dark/70 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-brand-vivid">
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Destaque do dia · 00h
                  </span>
                  <h2 className="mt-1 text-balance text-xl font-bold tracking-tight sm:text-2xl">
                    Desafio Diário
                  </h2>
                </div>
              </div>

              {countdown && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark/75 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand-gray">
                  <Clock className="h-3.5 w-3.5 text-brand-vivid" aria-hidden="true" />
                  {countdown}
                </span>
              )}
            </div>

            <p className="relative mt-3 text-pretty text-sm text-brand-gray">
              As mesmas palavras do dia para todos os jogadores, renovadas toda meia-noite com
              estatísticas por modo.
            </p>

            <div className="relative mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              {(Object.keys(MODES) as Mode[]).map((m) => {
                const info = MODES[m];
                const prog = dailyProgress[m];
                const maxAtt = DAILY_MODE_ATTEMPTS[m];
                const isPrimary = m === "termo" && !prog;
                const won = prog?.status === "won";
                const lost = prog?.status === "lost";
                const inProgress = prog?.status === "playing" && prog.attempts > 0;

                let statusLabel = `${info.size} ${info.size === 1 ? "palavra" : "palavras"}`;
                if (won) statusLabel = `✓ ${prog.attempts}/${maxAtt}`;
                else if (lost) statusLabel = "Concluído";
                else if (inProgress) statusLabel = `${prog.attempts}/${maxAtt} tent.`;

                return (
                  <Link
                    key={m}
                    to="/desafio-diario"
                    search={{ modo: m }}
                    className={cn(
                      "flex min-h-14 flex-col items-center justify-center rounded-xl px-2 py-2.5 text-center transition active:scale-[0.98]",
                      isPrimary
                        ? "bg-primary font-semibold text-brand-dark hover:bg-brand-vivid"
                        : won
                          ? "border border-brand-vivid/50 bg-brand-vivid/15 text-on-dark hover:bg-brand-vivid/25"
                          : "border border-brand-soft/25 bg-brand-dark/70 text-on-dark hover:border-brand-vivid hover:bg-brand-dark",
                    )}
                  >
                    <span className="flex items-center gap-1 text-sm font-bold sm:text-[15px]">
                      {won && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-brand-vivid" aria-hidden="true" />
                      )}
                      {info.name}
                    </span>
                    <span
                      className={cn(
                        "text-[11px] font-medium",
                        isPrimary
                          ? "text-brand-dark/80"
                          : won
                            ? "text-brand-vivid"
                            : inProgress
                              ? "text-tile-present"
                              : "text-brand-gray",
                      )}
                    >
                      {statusLabel}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="relative mt-4 flex items-center justify-between gap-2 text-xs text-brand-gray">
              <span>Escolha um nível para jogar agora</span>
              <Link
                to="/desafio-diario"
                search={{ modo: "termo" }}
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-vivid hover:underline"
              >
                Abrir desafio <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Seção central clean: Duelo Online (abre modal) + Código de convite */}
      <section className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr] lg:gap-6">
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-brand-dark">
                  <Swords className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary-foreground/70">
                    1 vs 1 · Tempo real
                  </span>
                  <h2 className="text-lg font-bold tracking-tight sm:text-xl">Duelo Online</h2>
                </div>
              </div>
              <p className="mt-3 text-pretty text-sm text-muted-foreground">
                Enfrente outro jogador ao vivo na fila automática ou crie uma sala privada com
                código para convidar um amigo.
              </p>
            </div>
            <div className="mt-5">
              <Button
                size="lg"
                className="min-h-11 w-full sm:w-auto"
                disabled={creatingPrivate}
                onClick={() => setOnlineModalOpen(true)}
              >
                {creatingPrivate ? "Criando sala…" : "Escolher modo online"}{" "}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Sala privada
                  </span>
                  <h2 className="text-lg font-bold tracking-tight sm:text-xl">
                    Tem um código de convite?
                  </h2>
                </div>
              </div>
              <p className="mt-3 text-pretty text-sm text-muted-foreground">
                Recebeu um código de um amigo? Digite abaixo para entrar direto na partida.
              </p>
            </div>
            <form onSubmit={join} className="mt-5 flex gap-2">
              <Input
                aria-label="Código da sala"
                placeholder="Ex: A1B2C3"
                value={code}
                maxLength={6}
                className="min-h-11 bg-background uppercase"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <Button type="submit" disabled={code.length < 6} className="min-h-11 shrink-0 px-5">
                Entrar
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Modo secundário embaixo: Treinar Solo (vs IA) */}
      <section className="mx-auto max-w-6xl px-4 pb-12 sm:pb-16">
        <div className="rounded-2xl border border-border/80 bg-brand-soft/60 p-5 sm:p-6 lg:flex lg:items-center lg:justify-between lg:gap-6">
          <div className="flex items-start gap-3.5 sm:items-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold sm:text-lg">Treinar Solo (vs IA)</h2>
                <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  Modo treino · Sem ranking
                </span>
              </div>
              <p className="mt-0.5 text-pretty text-sm text-muted-foreground">
                Pratique no seu ritmo contra o computador.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap lg:mt-0 lg:shrink-0">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <Button
                key={m}
                variant="outline"
                size="sm"
                className="min-h-11 bg-card sm:min-h-9"
                asChild
              >
                <Link to="/solo" search={{ modo: m }}>
                  {MODES[m].name}
                </Link>
              </Button>
            ))}
          </div>
        </div>
      </section>

      <OnlineModeModal
        open={onlineModalOpen}
        onOpenChange={setOnlineModalOpen}
        onSelectMode={pick}
      />
      <MatchmakingModal mode={mode} onClose={close} />
      <AuthModal
        open={authOpen}
        onClose={() => {
          setAuthOpen(false);
          sessionStorage.removeItem(PENDING_KEY);
          sessionStorage.removeItem(PENDING_KIND_KEY);
        }}
        {...(selected
          ? { reason: `Entre ou crie sua conta gratuitamente para jogar ${MODES[selected].name}.` }
          : {})}
      />
    </PublicShell>
  );
}
