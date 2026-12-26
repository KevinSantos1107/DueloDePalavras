import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Flag, Loader2, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Keyboard } from "@/components/game/Keyboard";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  MODES,
  TURN_TIMEOUT_SECONDS,
  eraseLetter,
  errorMessage,
  isMode,
  keyMarks,
  turnSecondsRemaining,
  typeLetter,
} from "@/lib/game";
import { usePhysicalKeys } from "./useKeys";
import { GridColumn } from "./GridColumn";
import type { Guess, Room, Typing } from "./useRoom";

const OPP_RESULT_DELAY_MS = 2200; // ~1.66s tile reveal + ~0.5s reading pause
const TURN_NOTICE_MS = 1400;
const FLIP_HOLD_MS = 1800;

export function Battle({
  room,
  userId,
  guesses,
  guessesLoaded,
  oppName,
  oppTyping,
  oppOnline,
  sendTyping,
  clearOppTyping,
}: {
  room: Room;
  userId: string;
  guesses: Guess[];
  guessesLoaded: boolean;
  oppName: string;
  oppTyping: Typing | null;
  oppOnline: boolean;
  sendTyping: (t: Typing) => void;
  clearOppTyping: () => void;
}) {
  const qc = useQueryClient();
  const size = isMode(room.mode) ? MODES[room.mode].size : 1;
  const isFinished = room.status === "finished";
  const myTurn = !isFinished && room.current_turn === userId;
  const [tab, setTab] = useState<"mine" | "opp">("mine");
  const [draft, setDraft] = useState<Typing>({ letters: ["", "", "", "", ""], sel: 0 });
  const [busy, setBusy] = useState(false);
  const [awaitingTurnSync, setAwaitingTurnSync] = useState(false);
  const [pendingSubmitLetters, setPendingSubmitLetters] = useState<string[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [turnNotice, setTurnNotice] = useState(false);
  const [animatingIds, setAnimatingIds] = useState<Set<string>>(() => new Set());
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const knownIdsRef = useRef<Set<string> | null>(null);
  const preSubmitMineLenRef = useRef<number | null>(null);
  const oppHoldUntilRef = useRef<number>(0);
  const timeoutInFlightRef = useRef(false);
  const lastTimeoutAttemptRef = useRef(0);
  const timeoutPassedLocallyRef = useRef(false);
  const prevLastActivityRef = useRef(room.last_activity);
  const prevGuessesLenRef = useRef(guesses.length);

  const mine = useMemo(() => guesses.filter((g) => g.user_id === userId), [guesses, userId]);
  const theirs = useMemo(() => guesses.filter((g) => g.user_id !== userId), [guesses, userId]);
  const solvedMine = useMemo(() => collectSolved(mine), [mine]);
  const solvedTheirs = useMemo(() => collectSolved(theirs), [theirs]);
  const marks = useMemo(() => keyMarks(mine, size), [mine, size]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Track newly added guesses before paint so final tile colors never flash before flipping.
  useLayoutEffect(() => {
    if (!guessesLoaded) return;
    if (knownIdsRef.current === null) {
      knownIdsRef.current = new Set(guesses.map((g) => g.id));
      return;
    }
    const added: string[] = [];
    for (const g of guesses) {
      if (!knownIdsRef.current.has(g.id)) {
        knownIdsRef.current.add(g.id);
        added.push(g.id);
      }
    }
    if (added.length === 0) return;

    setAnimatingIds((prev) => {
      const next = new Set(prev);
      for (const id of added) next.add(id);
      return next;
    });

    const t = setTimeout(() => {
      setAnimatingIds((prev) => {
        const next = new Set(prev);
        for (const id of added) next.delete(id);
        return next;
      });
    }, FLIP_HOLD_MS);
    return () => clearTimeout(t);
  }, [guesses, guessesLoaded]);

  // Clear opponent live typing draft and start reveal hold as soon as a new opponent guess lands.
  const prevTheirsLen = useRef(theirs.length);
  useEffect(() => {
    if (theirs.length > prevTheirsLen.current) {
      clearOppTyping();
      oppHoldUntilRef.current = Date.now() + OPP_RESULT_DELAY_MS;
    }
    prevTheirsLen.current = theirs.length;
  }, [theirs.length, clearOppTyping]);

  // Reset draft only once our submitted guess appears in `mine` (prevents word disappearing before flip).
  useEffect(() => {
    if (preSubmitMineLenRef.current !== null && mine.length > preSubmitMineLenRef.current) {
      preSubmitMineLenRef.current = null;
      setPendingSubmitLetters(null);
      const empty = { letters: ["", "", "", "", ""], sel: 0 };
      setDraft(empty);
      sendTyping(empty);
    }
  }, [mine.length, sendTyping]);

  // Ensure awaitingTurnSync clears whenever turn leaves us or returns to us.
  useEffect(() => {
    if (!myTurn) setAwaitingTurnSync(false);
  }, [myTurn]);

  // Wait for opponent's flip animation (~1.66s) + ~0.5s read time before switching back to my board.
  const prevTurn = useRef(room.current_turn);
  const pendingTurnSwitchRef = useRef(false);
  useEffect(() => {
    const turnChanged = prevTurn.current !== room.current_turn;
    const guessAdded = guesses.length > prevGuessesLenRef.current;
    const prevLastMs = new Date(prevLastActivityRef.current).getTime();
    const wasNearTimeout =
      Number.isFinite(prevLastMs) && Date.now() - prevLastMs >= (TURN_TIMEOUT_SECONDS - 5) * 1000;
    const passedByLocalTimeout = timeoutPassedLocallyRef.current;

    prevTurn.current = room.current_turn;
    prevLastActivityRef.current = room.last_activity;
    prevGuessesLenRef.current = guesses.length;

    if (turnChanged) {
      timeoutPassedLocallyRef.current = false;
      setAwaitingTurnSync(false);
      if (!isFinished) {
        if ((passedByLocalTimeout || wasNearTimeout) && !guessAdded) {
          toast.info(
            myTurn
              ? "Tempo do adversário esgotado! A vez passou para você."
              : "Tempo esgotado (60s)! A vez passou para o adversário.",
          );
        }
        if (myTurn) {
          pendingTurnSwitchRef.current = true;
        }
      }
    }

    if (isFinished || !myTurn || !pendingTurnSwitchRef.current) return;

    const remainingOppHold = oppHoldUntilRef.current - Date.now();
    const delay =
      passedByLocalTimeout && !guessAdded
        ? 0
        : tabRef.current === "opp"
          ? remainingOppHold > 0
            ? remainingOppHold
            : OPP_RESULT_DELAY_MS
          : 0;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const switchTimer = setTimeout(() => {
      pendingTurnSwitchRef.current = false;
      setTab("mine");
      setTurnNotice(true);
      hideTimer = setTimeout(() => setTurnNotice(false), TURN_NOTICE_MS);
    }, delay);

    return () => {
      clearTimeout(switchTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [room.current_turn, room.last_activity, myTurn, isFinished, theirs.length, guesses.length]);

  useEffect(() => {
    if (!turnNotice) return;
    const close = () => setTurnNotice(false);
    window.addEventListener("pointerdown", close, { once: true });
    return () => window.removeEventListener("pointerdown", close);
  }, [turnNotice]);

  function update(t: Typing) {
    setDraft(t);
    sendTyping(t);
  }

  async function submit(): Promise<void> {
    const word = draft.letters.join("");
    if (word.length !== 5) {
      toast.error("Preencha os 5 quadrados.");
      return;
    }
    preSubmitMineLenRef.current = mine.length;
    setPendingSubmitLetters(draft.letters);
    setAwaitingTurnSync(true);
    setBusy(true);
    const { error } = await supabase.rpc("submit_guess", { p_room: room.id, p_guess: word });
    setBusy(false);
    if (error) {
      preSubmitMineLenRef.current = null;
      setPendingSubmitLetters(null);
      setAwaitingTurnSync(false);
      toast.error(errorMessage(error));
    }
  }

  function onKey(k: string): void {
    if (!canType) return;
    setTab("mine");
    if (k === "Enter") return void submit();
    if (k === "ArrowLeft") return update({ ...draft, sel: Math.max(0, draft.sel - 1) });
    if (k === "ArrowRight") return update({ ...draft, sel: Math.min(4, draft.sel + 1) });
    update(
      k === "Backspace"
        ? eraseLetter(draft.letters, draft.sel)
        : typeLetter(draft.letters, draft.sel, k),
    );
  }
  usePhysicalKeys(onKey);

  const remaining = turnSecondsRemaining(room.last_activity, now, TURN_TIMEOUT_SECONDS);
  const warningTime = !isFinished && remaining <= 20 && remaining > 10;
  const urgentTime = !isFinished && remaining <= 10;
  const turnTimerDelayMs = useMemo(() => {
    const lastMs = new Date(room.last_activity).getTime();
    if (!Number.isFinite(lastMs)) return 0;
    return Math.max(0, Math.min(TURN_TIMEOUT_SECONDS * 1000, Date.now() - lastMs));
    // Re-sync starting offset only when the active turn or its timestamp changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.current_turn, room.last_activity]);
  const turnBarStyle = {
    "--turn-duration": `${TURN_TIMEOUT_SECONDS * 1000}ms`,
    "--turn-delay": `-${turnTimerDelayMs}ms`,
    "--turn-progress": String(Math.max(0, Math.min(1, remaining / TURN_TIMEOUT_SECONDS))),
  } as CSSProperties;
  const canType = myTurn && !busy && !awaitingTurnSync && !isFinished && remaining > 0;
  const myVisibleDraft: Typing | null = pendingSubmitLetters
    ? { letters: pendingSubmitLetters, sel: -1 }
    : canType
      ? draft
      : null;
  const oppHasTyped = Boolean(oppTyping?.letters.some(Boolean));
  const oppVisibleDraft: Typing | null =
    !isFinished && (!myTurn || oppHasTyped)
      ? (oppTyping ?? { letters: ["", "", "", "", ""], sel: -1 })
      : null;
  const boardFitClass =
    size === 4 ? "board-fit-quarteto" : size === 2 ? "board-fit-dueto" : "board-fit-termo";

  // Automatically pass turn when the 60-second turn timer expires.
  useEffect(() => {
    if (isFinished || remaining > 0 || timeoutInFlightRef.current) return;
    if (now - lastTimeoutAttemptRef.current < 3000) return;

    timeoutInFlightRef.current = true;
    lastTimeoutAttemptRef.current = now;

    async function passTurnOnTimeout() {
      try {
        const { data, error } = await supabase.rpc("claim_timeout", { p_room: room.id });
        if (error) {
          toast.error(errorMessage(error));
          return;
        }
        if (data) {
          timeoutPassedLocallyRef.current = true;
          void qc.invalidateQueries({ queryKey: ["room", room.id] });
        }
      } finally {
        timeoutInFlightRef.current = false;
      }
    }

    void passTurnOnTimeout();
  }, [isFinished, remaining, now, room.id, qc]);

  async function forfeit() {
    const { error } = await supabase.rpc("forfeit", { p_room: room.id });
    if (error) toast.error(errorMessage(error));
  }

  return (
    <div
      className={cn(
        "mx-auto flex h-[calc(100dvh-3.5rem)] w-full flex-col gap-1.5 overflow-hidden px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)] sm:gap-2.5 sm:px-4 sm:py-3",
        size === 4 ? "max-w-6xl" : "max-w-4xl",
      )}
    >
      {turnNotice && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center animate-in fade-in duration-150"
          role="alert"
        >
          <div className="pointer-events-auto rounded-2xl border border-primary/40 bg-brand-dark/95 px-6 py-3 text-center text-on-dark shadow-glow backdrop-blur-xs animate-in zoom-in-95 duration-150">
            <p className="text-base font-bold tracking-tight text-brand-vivid">Sua vez!</p>
          </div>
        </div>
      )}

      <div
        className={cn(
          "relative flex shrink-0 items-center justify-between gap-2 overflow-hidden rounded-xl px-3 pt-1.5 text-on-dark transition-all duration-300 sm:px-4 sm:pt-2.5",
          isFinished
            ? "bg-brand-dark pb-1.5 sm:pb-2.5"
            : myTurn
              ? "bg-primary pb-2.5 text-brand-dark sm:pb-3.5"
              : "bg-brand-ink pb-2.5 sm:pb-3.5",
          urgentTime && myTurn && "ring-2 ring-destructive/70",
        )}
        role="status"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold sm:gap-2 sm:text-base">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full transition-colors duration-300 sm:h-2.5 sm:w-2.5",
              isFinished
                ? "bg-brand-vivid"
                : urgentTime && myTurn
                  ? "animate-pulse bg-destructive"
                  : myTurn
                    ? "animate-pulse bg-brand-dark"
                    : "bg-brand-gray",
            )}
          />
          <span className="truncate">
            {isFinished ? "Partida finalizada!" : myTurn ? "É sua vez!" : "Vez do adversário"}
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-2 sm:text-sm">
          <span className="flex items-center gap-1 opacity-90">
            {oppOnline ? (
              <Wifi className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
            <span className="max-w-20 truncate sm:max-w-32">{oppName}</span>
            <span className="hidden sm:inline">{oppOnline ? "online" : "offline"}</span>
          </span>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                disabled={isFinished}
                aria-label="Desistir"
                className={cn(
                  "h-7 px-2 text-xs",
                  myTurn
                    ? "text-brand-dark hover:bg-brand-dark/10"
                    : "text-on-dark hover:bg-white/10",
                )}
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Desistir</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogTitle>Desistir da partida?</AlertDialogTitle>
              <AlertDialogDescription>
                Você perde a partida e os pontos de derrota.
              </AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>Continuar jogando</AlertDialogCancel>
                <AlertDialogAction onClick={() => void forfeit()}>Desistir</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        {!isFinished && (
          <div
            role="progressbar"
            aria-label="Tempo restante da jogada"
            aria-valuemin={0}
            aria-valuemax={TURN_TIMEOUT_SECONDS}
            aria-valuenow={remaining}
            className={cn(
              "absolute inset-x-0 bottom-0 h-[4px] sm:h-[5px]",
              myTurn ? "bg-brand-dark/20" : "bg-white/12",
            )}
          >
            <div
              key={`${room.current_turn ?? ""}-${room.last_activity}`}
              style={turnBarStyle}
              className={cn(
                "turn-bar-fill h-full w-full rounded-r-full transition-colors duration-500",
                urgentTime
                  ? "animate-pulse bg-destructive shadow-[0_0_10px_var(--destructive)]"
                  : warningTime
                    ? myTurn
                      ? "bg-brand-dark/90"
                      : "bg-tile-present"
                    : myTurn
                      ? "bg-brand-dark/65"
                      : "bg-brand-vivid/90",
              )}
            />
          </div>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
        <TabBtn active={tab === "mine"} onClick={() => setTab("mine")} live={myTurn} tone="mine">
          Seu tabuleiro · {solvedMine.size}/{size}
        </TabBtn>
        <TabBtn
          active={tab === "opp"}
          onClick={() => setTab("opp")}
          live={!isFinished && !myTurn}
          tone="opponent"
        >
          {oppName} · {solvedTheirs.size}/{size}
        </TabBtn>
      </div>

      <div className={cn("min-h-0 flex-1", boardFitClass)}>
        {tab === "mine" ? (
          <div
            className={cn(
              "grid h-full min-h-0",
              size === 1
                ? "grid-cols-1"
                : size === 2
                  ? "grid-cols-2 gap-1.5 sm:gap-3"
                  : "grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2.5 lg:grid-cols-4 lg:grid-rows-1",
            )}
          >
            {Array.from({ length: size }).map((_, i) => (
              <GridColumn
                key={i}
                index={i}
                guesses={mine}
                solvedWord={solvedMine.get(i)}
                draft={myVisibleDraft}
                {...(canType ? { onSelect: (s: number) => update({ ...draft, sel: s }) } : {})}
                tileSize="fluid"
                compact
                tone="mine"
                animatingIds={animatingIds}
              />
            ))}
          </div>
        ) : (
          <div
            className={cn(
              "grid h-full min-h-0",
              size === 1
                ? "grid-cols-1"
                : size === 2
                  ? "grid-cols-2 gap-1.5 sm:gap-3"
                  : "grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2.5 lg:grid-cols-4 lg:grid-rows-1",
            )}
          >
            {Array.from({ length: size }).map((_, i) => (
              <GridColumn
                key={i}
                index={i}
                guesses={theirs}
                solvedWord={solvedTheirs.get(i)}
                draft={oppVisibleDraft}
                tileSize="fluid"
                compact
                tone="opponent"
                animatingIds={animatingIds}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0">
        {busy && (
          <div className="mb-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviando…
          </div>
        )}
        <Keyboard marks={marks} onKey={onKey} disabled={!canType} compact />
      </div>
    </div>
  );
}

function collectSolved(list: Guess[]) {
  const m = new Map<number, string>();
  for (const g of list) for (const [k, v] of Object.entries(g.solved_now)) m.set(Number(k) - 1, v);
  return m;
}

function TabBtn({
  active,
  onClick,
  live,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  live: boolean;
  tone: "mine" | "opponent";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition active:scale-95 sm:gap-2 sm:py-1.5 sm:text-sm",
        active
          ? "bg-primary text-brand-dark shadow-xs"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {live && (
        <span
          className={cn(
            "h-2 w-2 shrink-0 animate-pulse rounded-full",
            active ? "bg-brand-dark" : tone === "mine" ? "bg-primary" : "bg-opponent",
          )}
        />
      )}
      <span className="truncate">{children}</span>
    </button>
  );
}
