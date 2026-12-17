import { useEffect, useState } from "react";
import { ArrowRight, Link2, Swords, Trophy, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { MODES, type Mode } from "@/lib/game";

const MODE_KEYS = Object.keys(MODES) as Mode[];
const MODE_LETTERS: Record<Mode, string[]> = {
  termo: ["T"],
  dueto: ["D", "U"],
  quarteto: ["Q", "U", "A", "R"],
};

export type OnlineEntryKind = "queue" | "private";

function ModeIcon({ mode, compact }: { mode: Mode; compact?: boolean }) {
  const letters = MODE_LETTERS[mode];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-content-center gap-1",
        compact ? "h-12 w-12" : "h-14 w-14 sm:h-16 sm:w-16",
        letters.length === 1 ? "grid-cols-1" : "grid-cols-2",
      )}
    >
      {letters.map((l, i) => (
        <span
          key={i}
          className={cn(
            "flex items-center justify-center rounded-md font-extrabold text-brand-dark",
            compact
              ? letters.length === 1
                ? "h-11 w-11 text-xl"
                : letters.length === 2
                  ? "h-5 w-5 text-xs"
                  : "h-5 w-5 text-[11px]"
              : letters.length === 1
                ? "h-14 w-14 text-2xl"
                : letters.length === 2
                  ? "h-7 w-7 text-sm"
                  : "h-6 w-6 text-xs",
            i % 3 === 1 ? "bg-tile-present" : "bg-primary",
          )}
        >
          {l}
        </span>
      ))}
    </span>
  );
}

function QueueBadge({ count, loading }: { count: number | null; loading: boolean }) {
  if (loading) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark/70 px-2.5 py-0.5 text-[11px] font-medium text-brand-gray">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-gray/60" />
        Verificando fila…
      </span>
    );
  }

  if (count === null) return null;

  const hasWaiting = count > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
        hasWaiting ? "bg-brand-vivid/20 text-brand-vivid" : "bg-brand-dark/70 text-brand-gray",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          hasWaiting ? "animate-pulse bg-brand-vivid" : "bg-brand-gray/60",
        )}
      />
      <Users className="h-3 w-3" aria-hidden="true" />
      {count === 0 ? "0 na fila" : count === 1 ? "1 na fila" : `${count} na fila`}
    </span>
  );
}

interface OnlineModeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectMode: (mode: Mode, kind: OnlineEntryKind) => void;
}

export function OnlineModeModal({ open, onOpenChange, onSelectMode }: OnlineModeModalProps) {
  const [kind, setKind] = useState<OnlineEntryKind>("queue");
  const [counts, setCounts] = useState<Record<Mode, number | null>>({
    termo: null,
    dueto: null,
    quarteto: null,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;

    async function fetchCounts(initial: boolean) {
      if (initial) setLoading(true);
      const results = await Promise.all(
        MODE_KEYS.map(async (m) => {
          try {
            const { data, error } = await supabase.rpc("queue_count", { p_mode: m });
            if (error || typeof data !== "number") return [m, null] as const;
            return [m, Math.max(0, data)] as const;
          } catch {
            return [m, null] as const;
          }
        }),
      );
      if (!active) return;
      const next: Record<Mode, number | null> = { termo: null, dueto: null, quarteto: null };
      for (const [m, count] of results) next[m] = count;
      setCounts(next);
      setLoading(false);
    }

    void fetchCounts(true);
    const interval = setInterval(() => void fetchCounts(false), 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2 text-xl sm:justify-start sm:text-2xl">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-brand-dark">
              <Swords className="h-4 w-4" aria-hidden="true" />
            </span>
            Escolha o modo do Duelo Online
          </DialogTitle>
          <DialogDescription className="text-pretty">
            Escolha se quer entrar na fila automática ou criar uma sala privada para chamar um
            amigo.
          </DialogDescription>
        </DialogHeader>

        <div
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary p-1"
          role="tablist"
          aria-label="Tipo de partida online"
        >
          <button
            type="button"
            role="tab"
            aria-selected={kind === "queue"}
            onClick={() => setKind("queue")}
            className={cn(
              "flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm",
              kind === "queue"
                ? "bg-primary text-brand-dark shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Fila aleatória
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === "private"}
            onClick={() => setKind("private")}
            className={cn(
              "flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm",
              kind === "private"
                ? "bg-primary text-brand-dark shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Criar sala privada
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {MODE_KEYS.map((m) => {
            const info = MODES[m];
            const count = counts[m];
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onSelectMode(m, kind);
                }}
                className={cn(
                  "group flex min-h-16 items-center gap-3.5 rounded-2xl border border-brand-soft/25 bg-brand-deep p-3.5 text-left text-on-dark transition duration-200 hover:border-brand-vivid hover:shadow-glow focus-visible:outline-2 focus-visible:outline-brand-vivid active:scale-[0.98]",
                  "sm:flex-col sm:items-center sm:p-5 sm:text-center",
                )}
              >
                <div className="sm:hidden">
                  <ModeIcon mode={m} compact />
                </div>
                <div className="hidden sm:block">
                  <ModeIcon mode={m} />
                </div>

                <div className="min-w-0 flex-1 sm:mt-3 sm:flex sm:flex-col sm:items-center">
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-center">
                    <h3 className="text-base font-bold tracking-wide sm:text-lg">
                      {info.name.toUpperCase()}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-dark/70 px-2 py-0.5 text-xs font-semibold text-tile-present sm:hidden">
                      <Trophy className="h-3 w-3" aria-hidden="true" /> +{info.points} pts
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-brand-gray sm:mt-1.5 sm:text-sm">
                    {info.size === 1
                      ? "1 palavra de 5 letras"
                      : `${info.size} palavras simultâneas`}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-2.5 sm:flex-col sm:gap-2">
                    {kind === "queue" ? (
                      <QueueBadge count={count} loading={loading} />
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-dark/70 px-2.5 py-0.5 text-[11px] font-medium text-brand-vivid">
                        <Link2 className="h-3 w-3" aria-hidden="true" />
                        Código e link direto
                      </span>
                    )}
                    <span className="hidden items-center gap-1 text-xs font-semibold text-tile-present sm:inline-flex">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" /> +{info.points} pts por
                      vitória
                    </span>
                  </div>
                </div>

                <span className="flex shrink-0 items-center justify-center rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-brand-dark transition group-hover:bg-brand-vivid sm:mt-4 sm:w-full sm:gap-1.5 sm:py-2.5 sm:text-sm">
                  <span className="hidden sm:inline">
                    {kind === "queue" ? "Jogar" : "Criar sala"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
