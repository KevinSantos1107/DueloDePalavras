import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  BarChart3,
  CheckCircle2,
  Copy,
  Flame,
  Loader2,
  Lock,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PublicShell } from "@/components/AppShell";
import { AuthModal } from "@/components/AuthModal";
import { Keyboard } from "@/components/game/Keyboard";
import { RevealWord } from "@/components/game/RevealWord";
import { Tile } from "@/components/game/Tile";
import { usePhysicalKeys } from "@/components/room/useKeys";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import {
  DAILY_MODES,
  DAILY_MODE_ATTEMPTS,
  clearDailyDraftLetters,
  computeDailyStats,
  dailyRecordKey,
  evaluateDailyGuesses,
  formatDateBR,
  getDailyDateKey,
  loadAnonDailyRecord,
  loadDailyDraftLetters,
  loadLocalDailyStore,
  loadPendingDailyRecord,
  mergeDailyStores,
  mergePendingDailyIntoStore,
  persistUserDailyStore,
  pickDailyWords,
  sanitizeDailyStore,
  saveAnonDailyRecord,
  saveDailyDraftLetters,
  type DailyRecord,
  type DailyStats,
  type DailyStatus,
  type DailyStore,
} from "@/lib/dailyChallenge";
import {
  MODES,
  eraseLetter,
  isMode,
  keyMarks,
  normalizeWord,
  typeLetter,
  type Mode,
} from "@/lib/game";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/desafio-diario")({
  head: () => ({
    meta: [
      { title: "Desafio Diário — LETRA DUEL" },
      {
        name: "description",
        content:
          "Desafios diários de Termo, Dueto e Quarteto iguais para todos. Novas palavras toda meia-noite.",
      },
      { property: "og:title", content: "Desafio Diário — LETRA DUEL" },
      {
        property: "og:description",
        content:
          "Desafios diários de Termo, Dueto e Quarteto iguais para todos. Novas palavras toda meia-noite.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-cover.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/og-cover.jpg" },
    ],
  }),
  component: DailyChallengePage,
});

const emptyRow = () => ["", "", "", "", ""];
const FLIP_TOTAL_MS = 1750;

function initialDraftFor(dateKey: string, mode: Mode): { letters: string[]; sel: number } {
  const letters = loadDailyDraftLetters(dateKey, mode);
  const firstEmpty = letters.findIndex((l) => !l);
  return { letters, sel: firstEmpty === -1 ? 4 : firstEmpty };
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  if (typeof document === "undefined") return false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function DailyChallengePage() {
  return (
    <PublicShell hideFooter>
      <main className="mx-auto w-full max-w-6xl">
        <DailyGameLoader />
      </main>
    </PublicShell>
  );
}

function DailyGameLoader() {
  const [dictSet, setDictSet] = useState<Set<string> | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("modo");
      if (q && isMode(q)) return q;
    }
    return "termo";
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/pt-5-letters.json")
      .then((r) => {
        if (!r.ok) throw new Error("Não foi possível carregar o dicionário.");
        return r.json() as Promise<string[]>;
      })
      .then((list) => {
        if (cancelled) return;
        const clean = list.map((w) => normalizeWord(w)).filter((w) => w.length === 5);
        setDictSet(new Set(clean));
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadErr(e instanceof Error ? e.message : "Erro ao carregar dicionário.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loadErr) {
    return <p className="py-20 text-center font-semibold text-destructive">{loadErr}</p>;
  }

  if (!dictSet) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Carregando desafios do dia…
      </div>
    );
  }

  return <DailyBoard dictSet={dictSet} mode={mode} onChangeMode={setMode} />;
}

function DailyBoard({
  dictSet,
  mode,
  onChangeMode,
}: {
  dictSet: Set<string>;
  mode: Mode;
  onChangeMode: (m: Mode) => void;
}) {
  const { session, loading: authLoading } = useAuth();
  const user = session?.user;
  const userId = user?.id;

  const [dateKey, setDateKey] = useState(() => getDailyDateKey());

  const wordsByMode = useMemo(
    () => ({
      termo: pickDailyWords(dateKey, "termo", dictSet),
      dueto: pickDailyWords(dateKey, "dueto", dictSet),
      quarteto: pickDailyWords(dateKey, "quarteto", dictSet),
    }),
    [dateKey, dictSet],
  );
  const targetWords = wordsByMode[mode];
  const size = MODES[mode].size;
  const maxAttempts = DAILY_MODE_ATTEMPTS[mode];

  // Logged-in private store (merged from Supabase user_metadata + local cache).
  const [userStore, setUserStore] = useState<DailyStore>({ records: {} });
  // Anonymous today-only state per mode backed by localStorage (prevents F5 reset and keeps logout intact).
  const [anonByMode, setAnonByMode] = useState<Record<Mode, DailyRecord>>(() => ({
    termo: loadAnonDailyRecord(dateKey, "termo", wordsByMode.termo),
    dueto: loadAnonDailyRecord(dateKey, "dueto", wordsByMode.dueto),
    quarteto: loadAnonDailyRecord(dateKey, "quarteto", wordsByMode.quarteto),
  }));

  const [draft, setDraft] = useState<{ letters: string[]; sel: number }>(() =>
    initialDraftFor(dateKey, mode),
  );
  const [animatingRow, setAnimatingRow] = useState<number | null>(null);
  const [isRevealingEnd, setIsRevealingEnd] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsMode, setStatsMode] = useState<Mode>(mode);
  const [authOpen, setAuthOpen] = useState(false);

  const animTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
    };
  }, []);

  // Reload draft letters when switching between Termo / Dueto / Quarteto.
  useEffect(() => {
    setDraft(initialDraftFor(dateKey, mode));
    setAnimatingRow(null);
    setIsRevealingEnd(false);
    setStatsMode(mode);
  }, [dateKey, mode]);

  // Check every second and automatically reset at midnight (00:00 America/Sao_Paulo).
  useEffect(() => {
    const interval = setInterval(() => {
      const nextKey = getDailyDateKey(new Date());
      if (nextKey !== dateKey) {
        clearDailyDraftLetters();
        setDateKey(nextKey);
        setDraft({ letters: emptyRow(), sel: 0 });
        setAnimatingRow(null);
        setIsRevealingEnd(false);
        toast.message("Novos desafios diários disponíveis!");
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [dateKey]);

  // Reload anonymous localStorage states when dateKey or signed-out state changes.
  useEffect(() => {
    if (!authLoading && !userId) {
      setAnonByMode({
        termo: loadAnonDailyRecord(dateKey, "termo", wordsByMode.termo),
        dueto: loadAnonDailyRecord(dateKey, "dueto", wordsByMode.dueto),
        quarteto: loadAnonDailyRecord(dateKey, "quarteto", wordsByMode.quarteto),
      });
    }
  }, [dateKey, wordsByMode, userId, authLoading]);

  // Close auth modal automatically once signed in.
  useEffect(() => {
    if (userId && authOpen) setAuthOpen(false);
  }, [userId, authOpen]);

  // Load private store for authenticated users and migrate anonymous localStorage attempts across all modes on login.
  const metaDaily = user?.user_metadata?.["daily_challenge"];
  const migratedRef = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      migratedRef.current = null;
      setUserStore({ records: {} });
      setAnonByMode({
        termo: loadAnonDailyRecord(dateKey, "termo", wordsByMode.termo),
        dueto: loadAnonDailyRecord(dateKey, "dueto", wordsByMode.dueto),
        quarteto: loadAnonDailyRecord(dateKey, "quarteto", wordsByMode.quarteto),
      });
      return;
    }

    const dropStaleToday = (store: DailyStore): DailyStore => {
      const records: Record<string, DailyRecord> = {};
      for (const [k, rec] of Object.entries(store.records)) {
        const expected = wordsByMode[rec.mode];
        if (
          rec.date === dateKey &&
          (rec.words.length !== expected.length || rec.words.some((w, i) => w !== expected[i]))
        ) {
          continue;
        }
        records[k] = rec;
      }
      return { records };
    };

    const metaStore = dropStaleToday(sanitizeDailyStore(metaDaily));
    const localStore = dropStaleToday(loadLocalDailyStore(userId));
    let merged = mergeDailyStores(metaStore, localStore);

    if (migratedRef.current !== `${userId}:${dateKey}`) {
      migratedRef.current = `${userId}:${dateKey}`;
      let anyPromoted = false;

      for (const m of DAILY_MODES) {
        const expectedWords = wordsByMode[m];
        const memRec = anonByMode[m];
        const inMemoryPending =
          memRec.date === dateKey &&
          memRec.guesses.length > 0 &&
          !memRec.ownerId &&
          memRec.words.every((w, i) => w === expectedWords[i])
            ? memRec
            : null;
        const pending =
          loadPendingDailyRecord(dateKey, m, expectedWords, userId) ?? inMemoryPending;
        const result = mergePendingDailyIntoStore(merged, pending);
        if (result.promoted) {
          merged = result.store;
          anyPromoted = true;
        }
        const activeRec = merged.records[dailyRecordKey(dateKey, m)];
        if (activeRec && activeRec.guesses.length > 0) {
          saveAnonDailyRecord({ ...activeRec, ownerId: userId });
        }
      }

      if (anyPromoted) {
        void persistUserDailyStore(userId, merged);
        toast.success("Desafio diário salvo na sua conta!");
      }
    }

    setUserStore(merged);
  }, [authLoading, userId, metaDaily, dateKey, wordsByMode, anonByMode]);

  function getRecordFor(m: Mode): DailyRecord {
    const words = wordsByMode[m];
    if (!userId) return anonByMode[m];
    const saved = userStore.records[dailyRecordKey(dateKey, m)];
    if (
      saved &&
      saved.words.length === words.length &&
      saved.words.every((w, i) => w === words[i])
    ) {
      return saved;
    }
    return { date: dateKey, mode: m, words, guesses: [], status: "playing" };
  }

  const currentRecord = getRecordFor(mode);
  const status: DailyStatus = currentRecord.status;
  const guesses = currentRecord.guesses;
  const finished = status !== "playing" && !isRevealingEnd;
  const canType = status === "playing" && !isRevealingEnd && animatingRow === null;

  const { rows: evaluatedRows, solvedAt } = useMemo(
    () => evaluateDailyGuesses(guesses, targetWords),
    [guesses, targetWords],
  );

  const keyMarkMap = useMemo(
    () =>
      keyMarks(
        guesses.map((guess, rowIdx) => ({
          guess,
          feedback: evaluatedRows[rowIdx] ?? targetWords.map(() => null),
        })),
        size,
      ),
    [guesses, evaluatedRows, targetWords, size],
  );

  const statsByMode: Record<Mode, DailyStats> | null = useMemo(() => {
    if (!userId) return null;
    return {
      termo: computeDailyStats(userStore.records, dateKey, "termo"),
      dueto: computeDailyStats(userStore.records, dateKey, "dueto"),
      quarteto: computeDailyStats(userStore.records, dateKey, "quarteto"),
    };
  }, [userId, userStore.records, dateKey]);

  function saveRecord(nextRec: DailyRecord) {
    if (!userId) {
      setAnonByMode((prev) => ({ ...prev, [nextRec.mode]: nextRec }));
      saveAnonDailyRecord(nextRec);
      return;
    }
    const cleanRec: DailyRecord = {
      date: nextRec.date,
      mode: nextRec.mode,
      words: nextRec.words,
      guesses: nextRec.guesses,
      status: nextRec.status,
    };
    const key = dailyRecordKey(cleanRec.date, cleanRec.mode);
    const nextStore = mergeDailyStores(
      { records: { ...userStore.records, [key]: cleanRec } },
      { records: { [key]: cleanRec } },
    );
    setUserStore(nextStore);
    saveAnonDailyRecord({ ...cleanRec, ownerId: userId });
    void persistUserDailyStore(userId, nextStore);
  }

  function updateDraft(next: { letters: string[]; sel: number }) {
    setDraft(next);
    saveDailyDraftLetters(dateKey, mode, next.letters);
  }

  function submitGuess() {
    if (!canType) return;
    const word = normalizeWord(draft.letters.join(""));
    if (word.length !== 5) {
      toast.error("Preencha os 5 quadrados.");
      return;
    }
    if (!dictSet.has(word)) {
      toast.error("Palavra não está no dicionário.");
      return;
    }

    const rowIdx = guesses.length;
    const nextGuesses = [...guesses, word];
    const { solvedAt: nextSolvedAt } = evaluateDailyGuesses(nextGuesses, targetWords);
    const won = nextSolvedAt.every((s) => s !== null);
    const lost = !won && nextGuesses.length >= maxAttempts;
    const nextStatus: DailyStatus = won ? "won" : lost ? "lost" : "playing";

    const nextRec: DailyRecord = {
      date: dateKey,
      mode,
      words: targetWords,
      guesses: nextGuesses,
      status: nextStatus,
    };

    clearDailyDraftLetters(mode);
    setDraft({ letters: emptyRow(), sel: 0 });
    setAnimatingRow(rowIdx);
    saveRecord(nextRec);

    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    animTimerRef.current = setTimeout(() => {
      setAnimatingRow(null);
    }, FLIP_TOTAL_MS);

    if (nextStatus !== "playing") {
      setIsRevealingEnd(true);
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
      endTimerRef.current = setTimeout(() => {
        setIsRevealingEnd(false);
      }, FLIP_TOTAL_MS + 200);
    }
  }

  function onKey(k: string) {
    if (!canType) return;
    if (k === "Enter") {
      submitGuess();
      return;
    }
    if (k === "ArrowLeft") {
      setDraft({ ...draft, sel: Math.max(0, draft.sel - 1) });
      return;
    }
    if (k === "ArrowRight") {
      setDraft({ ...draft, sel: Math.min(4, draft.sel + 1) });
      return;
    }
    updateDraft(
      k === "Backspace"
        ? eraseLetter(draft.letters, draft.sel)
        : typeLetter(draft.letters, draft.sel, k),
    );
  }

  usePhysicalKeys(onKey, canType);

  async function copyResult(targetMode: Mode = mode) {
    const rec = getRecordFor(targetMode);
    const { rows } = evaluateDailyGuesses(rec.guesses, rec.words);
    const gridText = rows
      .map((rowGrids) =>
        rowGrids
          .map((marks) =>
            marks
              ? marks.map((m) => (m === "c" ? "🟩" : m === "p" ? "🟨" : "⬛")).join("")
              : "⬜⬜⬜⬜⬜",
          )
          .join("  "),
      )
      .join("\n");
    const suffix = targetMode === "termo" ? "" : ` · ${MODES[targetMode].name}`;
    const link =
      typeof window !== "undefined"
        ? `${window.location.origin}/desafio-diario${targetMode === "termo" ? "" : `?modo=${targetMode}`}`
        : "";
    const text = `LETRA DUEL · Desafio Diário${suffix}\n\n${gridText}${link ? `\n\n${link}` : ""}`;
    const ok = await copyToClipboard(text);
    if (ok) toast.success("Resultado copiado!");
    else toast.error("Não foi possível copiar automaticamente.");
  }

  function openLoginToSave() {
    if (!userId) {
      for (const m of DAILY_MODES) {
        if (anonByMode[m].guesses.length > 0) saveAnonDailyRecord(anonByMode[m]);
      }
    }
    setAuthOpen(true);
  }

  const tileSize = finished && size === 1 ? "md" : "fluid";
  const boardFitClass = !finished
    ? size === 4
      ? "board-fit-quarteto"
      : size === 2
        ? "board-fit-dueto"
        : "board-fit-termo"
    : size === 4
      ? "board-finished-quarteto"
      : size === 2
        ? "board-finished-dueto"
        : "";

  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-2.5",
        !finished
          ? "h-[calc(100dvh-3.5rem)] gap-1 overflow-hidden sm:h-[calc(100dvh-4rem)] sm:gap-2"
          : "min-h-[calc(100dvh-3.5rem)] gap-3 pb-6 sm:min-h-[calc(100dvh-4rem)] sm:gap-4",
        size === 4 ? "max-w-6xl" : size === 2 ? "max-w-4xl" : "max-w-2xl",
      )}
    >
      <div className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-1.5 sm:gap-2">
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="tablist">
          {DAILY_MODES.map((m) => {
            const rec = getRecordFor(m);
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeMode(m)}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-xs font-semibold transition active:scale-95 sm:gap-1.5 sm:px-2 sm:py-1.5 sm:text-sm",
                  active
                    ? "bg-primary text-brand-dark shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{MODES[m].name}</span>
                {rec.status === "won" && (
                  <CheckCircle2
                    className={cn("h-3.5 w-3.5", active ? "text-brand-dark" : "text-tile-correct")}
                  />
                )}
                {rec.status === "lost" && <XCircle className="h-3.5 w-3.5 text-destructive" />}
              </button>
            );
          })}
        </div>

        {userId ? (
          <Button
            variant="outline"
            size="sm"
            aria-label="Estatísticas"
            className="h-8 shrink-0 px-2.5 text-xs sm:h-9 sm:px-3"
            onClick={() => {
              setStatsMode(mode);
              setStatsOpen(true);
            }}
          >
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Estatísticas</span>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-8 shrink-0 px-2.5 text-xs sm:h-9 sm:px-3"
            onClick={openLoginToSave}
          >
            <Lock className="h-3.5 w-3.5" />
            <span className="sm:hidden">Salvar</span>
            <span className="hidden sm:inline">Entrar para salvar</span>
          </Button>
        )}
      </div>

      {finished && (
        <div
          className={cn(
            "mx-auto w-full max-w-2xl shrink-0 rounded-2xl p-4 text-center text-on-dark animate-in zoom-in-95 duration-300 sm:p-5",
            status === "won" ? "bg-brand-dark" : "bg-brand-ink",
          )}
        >
          <p className="text-lg font-extrabold sm:text-xl">
            {status === "won"
              ? `Você acertou ${MODES[mode].name} em ${guesses.length}/${maxAttempts}!`
              : `Não foi dessa vez no ${MODES[mode].name}!`}
          </p>
          <div className="mt-2.5 flex flex-col items-center gap-2 sm:mt-3">
            <span className="text-xs uppercase tracking-wider text-brand-gray">
              {size === 1 ? "Palavra do dia" : "Palavras do dia"}
            </span>
            <div className="flex flex-wrap justify-center gap-2.5 sm:gap-3">
              {targetWords.map((w, idx) => (
                <RevealWord key={idx} word={w} size="sm" delay={150 + idx * 550} />
              ))}
            </div>
          </div>
          <div className="mt-3.5 flex flex-wrap justify-center gap-2 sm:mt-4">
            <Button size="sm" onClick={() => void copyResult(mode)}>
              <Copy className="h-4 w-4" /> Copiar resultado
            </Button>
            {userId ? (
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent text-on-dark hover:bg-brand-deep hover:text-on-dark"
                onClick={() => {
                  setStatsMode(mode);
                  setStatsOpen(true);
                }}
              >
                <BarChart3 className="h-4 w-4" /> Estatísticas ({MODES[mode].name})
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="bg-transparent text-on-dark hover:bg-brand-deep hover:text-on-dark"
                onClick={openLoginToSave}
              >
                Salvar histórico na conta
              </Button>
            )}
          </div>
        </div>
      )}

      <div className={cn(!finished ? "min-h-0 flex-1" : "py-1", boardFitClass)}>
        <div
          className={cn(
            "grid items-center justify-items-center",
            !finished && "h-full min-h-0 content-center",
            size === 1
              ? "grid-cols-1"
              : size === 2
                ? "grid-cols-2 gap-1.5 sm:gap-3"
                : !finished
                  ? "grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2.5 lg:grid-cols-4 lg:grid-rows-1"
                  : "grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4",
          )}
        >
          {targetWords.map((_, gIdx) => {
            const gridSolvedAt = solvedAt[gIdx];
            const gridSolved = gridSolvedAt !== null && gridSolvedAt !== undefined;
            return (
              <div
                key={gIdx}
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl",
                  size === 4
                    ? "gap-[2px] p-[3px] sm:gap-1 sm:p-1.5"
                    : "gap-[2px] p-1 sm:gap-1 sm:p-2",
                  size > 1 && "w-fit border bg-mine-soft/60",
                  size > 1 && gridSolved && "border-tile-correct bg-tile-correct/10",
                )}
              >
                {Array.from({ length: maxAttempts }).map((__, rowIndex) => {
                  if (gridSolved && rowIndex > gridSolvedAt) return null;

                  const rowMarks = evaluatedRows[rowIndex]?.[gIdx];
                  const guessWord = guesses[rowIndex];
                  if (guessWord && rowMarks) {
                    const shouldAnimate = animatingRow === rowIndex;
                    return (
                      <div
                        key={rowIndex}
                        className={cn(
                          "flex",
                          size === 4 ? "gap-[2px] sm:gap-1" : "gap-[3px] sm:gap-1",
                        )}
                      >
                        {Array.from(guessWord).map((l, i) => (
                          <Tile
                            key={i}
                            letter={l}
                            mark={rowMarks[i]}
                            size={tileSize}
                            {...(shouldAnimate ? { flipDelay: i * 280 } : {})}
                          />
                        ))}
                      </div>
                    );
                  }

                  const isActiveDraft =
                    !gridSolved &&
                    rowIndex === guesses.length &&
                    status === "playing" &&
                    !isRevealingEnd;
                  if (isActiveDraft) {
                    return (
                      <div
                        key={rowIndex}
                        className={cn(
                          "flex",
                          size === 4 ? "gap-[2px] sm:gap-1" : "gap-[3px] sm:gap-1",
                        )}
                      >
                        {draft.letters.map((l, i) => (
                          <Tile
                            key={i}
                            letter={l}
                            size={tileSize}
                            selected={draft.sel === i}
                            onClick={() => setDraft({ ...draft, sel: i })}
                          />
                        ))}
                      </div>
                    );
                  }

                  if (gridSolved) return null;

                  return (
                    <div
                      key={rowIndex}
                      className={cn(
                        "flex",
                        size === 4 ? "gap-[2px] sm:gap-1" : "gap-[3px] sm:gap-1",
                      )}
                    >
                      {Array.from({ length: 5 }).map((___, i) => (
                        <Tile key={i} letter="" size={tileSize} />
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="shrink-0">
        <Keyboard marks={keyMarkMap} onKey={onKey} disabled={!canType} compact />
      </div>

      {userId && statsByMode && (
        <Dialog open={statsOpen} onOpenChange={setStatsOpen}>
          <DialogContent className="max-h-[88dvh] overflow-y-auto p-3.5 sm:max-w-lg sm:p-6">
            <DialogTitle className="flex items-center gap-2 pr-6 text-base sm:text-xl">
              <BarChart3 className="h-4 w-4 shrink-0 text-brand-deep sm:h-5 sm:w-5" />
              <span className="truncate">Suas estatísticas · Desafio Diário</span>
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Visível apenas para você. Cada modo possui sequência, assertividade e histórico
              próprios.
            </DialogDescription>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="tablist">
              {DAILY_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={statsMode === m}
                  onClick={() => setStatsMode(m)}
                  className={cn(
                    "truncate rounded-lg px-1 py-1.5 text-[11px] font-semibold transition sm:px-2 sm:text-xs",
                    statsMode === m
                      ? "bg-primary text-brand-dark shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {MODES[m].name}
                </button>
              ))}
            </div>

            <PersonalStatsPanel
              stats={statsByMode[statsMode]}
              onCopyResult={
                getRecordFor(statsMode).status !== "playing"
                  ? () => void copyResult(statsMode)
                  : undefined
              }
            />
          </DialogContent>
        </Dialog>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        reason="Entre ou crie sua conta gratuita para salvar seu histórico do Desafio Diário e acompanhar suas estatísticas pessoais."
      />
    </div>
  );
}

function PersonalStatsPanel({
  stats,
  onCopyResult,
}: {
  stats: DailyStats;
  onCopyResult?: (() => void) | undefined;
}) {
  const maxDist = Math.max(1, ...stats.distribution);

  return (
    <div className="min-w-0 space-y-4 pt-1 sm:space-y-5 sm:pt-2">
      {onCopyResult && (
        <Button
          className="h-auto min-h-9 w-full whitespace-normal py-2 text-xs sm:text-sm"
          onClick={onCopyResult}
        >
          <Copy className="h-4 w-4 shrink-0" /> Copiar resultado ({MODES[stats.mode].name})
        </Button>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
        <StatTile label="Jogos" value={String(stats.totalGames)} />
        <StatTile
          label="Assertividade"
          value={`${stats.winRate}%`}
          icon={<Target className="h-3.5 w-3.5 shrink-0 text-brand-deep" />}
        />
        <StatTile
          label="Sequência"
          value={String(stats.currentStreak)}
          icon={<Flame className="h-3.5 w-3.5 shrink-0 text-tile-present" />}
        />
        <StatTile
          label="Melhor seq."
          value={String(stats.maxStreak)}
          icon={<Trophy className="h-3.5 w-3.5 shrink-0 text-tile-correct" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
        <StatTile label="Vitórias" value={String(stats.wins)} />
        <StatTile label="Derrotas" value={String(stats.losses)} />
        <StatTile
          label="Média tent."
          value={stats.avgAttempts !== null ? String(stats.avgAttempts) : "—"}
        />
        <StatTile
          label="Melhor marca"
          value={stats.bestAttempts !== null ? `${stats.bestAttempts}/${stats.maxAttempts}` : "—"}
        />
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Distribuição de tentativas ({MODES[stats.mode].name})
        </h3>
        <div className="space-y-1.5">
          {stats.distribution.map((count, i) => {
            const pct = Math.max(8, Math.round((count / maxDist) * 100));
            return (
              <div key={i} className="flex items-center gap-2 text-xs font-semibold">
                <span className="w-3 text-right text-muted-foreground">{i + 1}</span>
                <div className="flex-1 rounded-md bg-secondary/70 p-0.5">
                  <div
                    style={{ width: count > 0 ? `${pct}%` : "0%" }}
                    className={cn(
                      "flex h-5 items-center justify-end rounded-sm px-2 text-[11px] transition-all",
                      count > 0 ? "bg-primary text-brand-dark" : "w-0 px-0 text-transparent",
                    )}
                  >
                    {count > 0 ? count : ""}
                  </div>
                </div>
                {count === 0 && <span className="w-4 text-right text-muted-foreground">0</span>}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Histórico recente · {MODES[stats.mode].name}
        </h3>
        {stats.recentHistory.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
            Conclua o desafio de {MODES[stats.mode].name} para registrar sua primeira partida.
          </p>
        ) : (
          <ol className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {stats.recentHistory.map((h) => (
              <li
                key={h.date}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs"
              >
                <span className="shrink-0 font-medium text-muted-foreground">
                  {formatDateBR(h.date)}
                </span>
                <span className="truncate font-extrabold tracking-widest">
                  {h.words.join(" · ")}
                </span>
                <span
                  className={cn(
                    "shrink-0 font-semibold",
                    h.won ? "text-tile-correct" : "text-destructive",
                  )}
                >
                  {h.won ? `${h.attempts}/${stats.maxAttempts}` : `X/${stats.maxAttempts}`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-secondary/40 p-2 text-center sm:p-3">
      <div className="flex items-center justify-center gap-1 text-base font-extrabold sm:text-xl">
        {icon}
        <span className="truncate">{value}</span>
      </div>
      <p className="mt-0.5 truncate text-[10px] font-medium text-muted-foreground sm:text-[11px]">
        {label}
      </p>
    </div>
  );
}
