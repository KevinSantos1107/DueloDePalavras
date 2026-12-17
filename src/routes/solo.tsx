import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, Loader2, Lock, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { PublicShell } from "@/components/AppShell";
import { Keyboard } from "@/components/game/Keyboard";
import { RevealWord } from "@/components/game/RevealWord";
import { Tile } from "@/components/game/Tile";
import { GridColumn } from "@/components/room/GridColumn";
import { usePhysicalKeys } from "@/components/room/useKeys";
import type { Guess, Typing } from "@/components/room/useRoom";
import { Button } from "@/components/ui/button";
import { evaluateGuess, pickAiGuess, pickAiSecrets, type AiDifficulty } from "@/lib/soloAi";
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

export const Route = createFileRoute("/solo")({
  head: () => ({
    meta: [
      { title: "Modo Solo (vs IA) — LETRA DUEL" },
      {
        name: "description",
        content: "Treine contra a Inteligência Artificial sem afetar seu ranking.",
      },
      { property: "og:title", content: "Modo Solo (vs IA) — LETRA DUEL" },
      {
        property: "og:description",
        content: "Treine contra a Inteligência Artificial sem afetar seu ranking.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-cover.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/og-cover.jpg" },
    ],
  }),
  component: SoloPage,
});

const SOLO_SCORE_KEY = "letra-duel-solo-score-v1";
const DIFFICULTIES: { id: AiDifficulty; label: string }[] = [
  { id: "easy", label: "Fácil" },
  { id: "normal", label: "Normal" },
  { id: "hard", label: "Difícil" },
];

type SoloScore = { player: number; ai: number };

function loadSoloScore(): SoloScore {
  if (typeof window === "undefined") return { player: 0, ai: 0 };
  try {
    const raw = window.localStorage.getItem(SOLO_SCORE_KEY);
    if (!raw) return { player: 0, ai: 0 };
    const parsed = JSON.parse(raw) as Partial<SoloScore>;
    return {
      player: typeof parsed.player === "number" && parsed.player >= 0 ? parsed.player : 0,
      ai: typeof parsed.ai === "number" && parsed.ai >= 0 ? parsed.ai : 0,
    };
  } catch {
    return { player: 0, ai: 0 };
  }
}

function saveSoloScore(score: SoloScore) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOLO_SCORE_KEY, JSON.stringify(score));
  } catch {
    // Ignore storage errors
  }
}

const emptyRow = () => ["", "", "", "", ""];
const OPP_RESULT_DELAY_MS = 2200;
const TURN_NOTICE_MS = 1400;
const FLIP_HOLD_MS = 1800;
const FINISH_REVEAL_MS = 1950;

function SoloPage() {
  return (
    <PublicShell hideFooter>
      <main className="mx-auto w-full max-w-6xl">
        <SoloGame />
      </main>
    </PublicShell>
  );
}

function SoloGame() {
  const [dict, setDict] = useState<string[] | null>(null);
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
        setDict(clean);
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
    return (
      <div className="px-4 py-20 text-center">
        <p className="font-semibold text-destructive">{loadErr}</p>
        <Link to="/" className="mt-4 inline-block underline">
          Voltar ao início
        </Link>
      </div>
    );
  }

  if (!dict || !dictSet) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 px-4 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Carregando dicionário…
      </div>
    );
  }

  return <SoloMatch key={mode} mode={mode} onChangeMode={setMode} dict={dict} dictSet={dictSet} />;
}

function SoloMatch({
  mode,
  onChangeMode,
  dict,
  dictSet,
}: {
  mode: Mode;
  onChangeMode: (m: Mode) => void;
  dict: string[];
  dictSet: Set<string>;
}) {
  const size = MODES[mode].size;
  const [difficulty, setDifficulty] = useState<AiDifficulty>("normal");
  const [score, setScore] = useState<SoloScore>(() => loadSoloScore());
  const [phase, setPhase] = useState<"setup" | "playing" | "finished">("setup");
  const [setupWords, setSetupWords] = useState<string[][]>(() =>
    Array.from({ length: size }, emptyRow),
  );
  const [activeWord, setActiveWord] = useState(0);
  const [setupSel, setSetupSel] = useState(0);

  const [mySecrets, setMySecrets] = useState<string[]>([]);
  const [aiSecrets, setAiSecrets] = useState<string[]>([]);
  const [myGuesses, setMyGuesses] = useState<Guess[]>([]);
  const [aiGuesses, setAiGuesses] = useState<Guess[]>([]);
  const [mySolved, setMySolved] = useState<Set<number>>(() => new Set());
  const [aiSolved, setAiSolved] = useState<Set<number>>(() => new Set());
  const [myTurn, setMyTurn] = useState(true);
  const [winner, setWinner] = useState<"player" | "ai" | null>(null);

  const [tab, setTab] = useState<"mine" | "opp">("mine");
  const [draft, setDraft] = useState<Typing>({ letters: emptyRow(), sel: 0 });
  const [turnNotice, setTurnNotice] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [animatingIds, setAnimatingIds] = useState<Set<string>>(() => new Set());
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const animTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  function triggerFlip(id: string) {
    setAnimatingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    const t = setTimeout(() => {
      animTimersRef.current.delete(t);
      setAnimatingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, FLIP_HOLD_MS);
    animTimersRef.current.add(t);
  }

  useEffect(() => {
    const timers = animTimersRef.current;
    return () => {
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
      for (const t of timers) clearTimeout(t);
      timers.clear();
    };
  }, []);

  function resetMatch() {
    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    for (const t of animTimersRef.current) clearTimeout(t);
    animTimersRef.current.clear();
    setPhase("setup");
    setSetupWords(Array.from({ length: size }, emptyRow));
    setActiveWord(0);
    setSetupSel(0);
    setMySecrets([]);
    setAiSecrets([]);
    setMyGuesses([]);
    setAiGuesses([]);
    setMySolved(new Set());
    setAiSolved(new Set());
    setMyTurn(true);
    setWinner(null);
    setTab("mine");
    setDraft({ letters: emptyRow(), sel: 0 });
    setTurnNotice(false);
    setIsFinishing(false);
    setAnimatingIds(new Set());
  }

  // Setup keys
  function onSetupKey(k: string) {
    if (phase !== "setup") return;
    const cur = setupWords[activeWord] ?? emptyRow();
    if (k === "Enter") {
      confirmSetup();
      return;
    }
    if (k === "ArrowLeft") {
      setSetupSel(Math.max(0, setupSel - 1));
      return;
    }
    if (k === "ArrowRight") {
      setSetupSel(Math.min(4, setupSel + 1));
      return;
    }
    const r = k === "Backspace" ? eraseLetter(cur, setupSel) : typeLetter(cur, setupSel, k);
    setSetupWords(setupWords.map((w, i) => (i === activeWord ? r.letters : w)));
    setSetupSel(r.sel);
    if (
      k !== "Backspace" &&
      r.letters.every(Boolean) &&
      activeWord < size - 1 &&
      !(setupWords[activeWord + 1] ?? []).some(Boolean)
    ) {
      setActiveWord(activeWord + 1);
      setSetupSel(0);
    }
  }

  function confirmSetup() {
    const list = setupWords.map((w) => normalizeWord(w.join("")));
    if (list.some((w) => w.length !== 5)) {
      toast.error("Preencha os 5 quadrados de cada palavra.");
      return;
    }
    for (const w of list) {
      if (!dictSet.has(w)) {
        toast.error(`A palavra ${w} não existe no dicionário.`);
        return;
      }
    }
    if (new Set(list).size !== list.length) {
      toast.error("Use palavras diferentes.");
      return;
    }
    setMySecrets(list);
    setAiSecrets(pickAiSecrets(dict, size));
    setMyTurn(true);
    setPhase("playing");
  }

  // Battle keys
  function submitPlayerGuess() {
    if (!myTurn || phase !== "playing" || isFinishing) return;
    const g = normalizeWord(draft.letters.join(""));
    if (g.length !== 5) {
      toast.error("Preencha os 5 quadrados.");
      return;
    }
    if (!dictSet.has(g)) {
      toast.error("Palavra não está no dicionário.");
      return;
    }

    const nextSolved = new Set(mySolved);
    const solvedNow: Record<string, string> = {};
    const fb = aiSecrets.map((sec, idx) => {
      if (nextSolved.has(idx)) return null;
      const res = evaluateGuess(g, sec);
      if (g === sec) {
        nextSolved.add(idx);
        solvedNow[String(idx + 1)] = sec;
      }
      return res;
    });

    const entry: Guess = {
      id: `p-${myGuesses.length + 1}`,
      user_id: "player",
      turn_no: myGuesses.length + aiGuesses.length + 1,
      guess: g,
      feedback: fb,
      solved_now: solvedNow,
    };

    setMyGuesses((prev) => [...prev, entry]);
    triggerFlip(entry.id);
    setMySolved(nextSolved);
    setDraft({ letters: emptyRow(), sel: 0 });

    if (nextSolved.size >= size) {
      setIsFinishing(true);
      finishTimerRef.current = setTimeout(() => {
        setScore((prev) => {
          const next = { ...prev, player: prev.player + 1 };
          saveSoloScore(next);
          return next;
        });
        setWinner("player");
        setPhase("finished");
      }, FINISH_REVEAL_MS);
      return;
    }

    setMyTurn(false);
  }

  function onBattleKey(k: string) {
    if (!myTurn || phase !== "playing" || isFinishing) return;
    setTab("mine");
    if (k === "Enter") {
      submitPlayerGuess();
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
    setDraft(
      k === "Backspace"
        ? eraseLetter(draft.letters, draft.sel)
        : typeLetter(draft.letters, draft.sel, k),
    );
  }

  usePhysicalKeys(
    phase === "setup" ? onSetupKey : onBattleKey,
    phase === "setup" || (phase === "playing" && myTurn && !isFinishing),
  );

  // Keep latest state in refs so updating aiGuesses/aiSolved never cancels the turn-switch timer
  const stateRef = useRef({
    dict,
    aiGuesses,
    aiSolved,
    mySecrets,
    myGuessesLen: myGuesses.length,
    size,
    difficulty,
  });
  stateRef.current = {
    dict,
    aiGuesses,
    aiSolved,
    mySecrets,
    myGuessesLen: myGuesses.length,
    size,
    difficulty,
  };

  // AI plays exactly ONE move per turn, then hands the turn back to the player
  useEffect(() => {
    if (phase !== "playing" || myTurn || isFinishing) return;

    let switchTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    const thinkTimer = setTimeout(() => {
      const s = stateRef.current;
      const g = pickAiGuess(s.dict, s.aiGuesses, s.size, s.difficulty);
      const nextSolved = new Set(s.aiSolved);
      const solvedNow: Record<string, string> = {};
      const fb = s.mySecrets.map((sec, idx) => {
        if (nextSolved.has(idx)) return null;
        const res = evaluateGuess(g, sec);
        if (g === sec) {
          nextSolved.add(idx);
          solvedNow[String(idx + 1)] = sec;
        }
        return res;
      });

      const entry: Guess = {
        id: `ai-${s.aiGuesses.length + 1}`,
        user_id: "ai",
        turn_no: s.myGuessesLen + s.aiGuesses.length + 1,
        guess: g,
        feedback: fb,
        solved_now: solvedNow,
      };

      setAiGuesses((prev) => [...prev, entry]);
      triggerFlip(entry.id);
      setAiSolved(nextSolved);

      if (nextSolved.size >= s.size) {
        setIsFinishing(true);
        finishTimerRef.current = setTimeout(() => {
          setScore((prev) => {
            const next = { ...prev, ai: prev.ai + 1 };
            saveSoloScore(next);
            return next;
          });
          setWinner("ai");
          setPhase("finished");
        }, FINISH_REVEAL_MS);
        return;
      }

      const delay = tabRef.current === "opp" ? OPP_RESULT_DELAY_MS : 150;
      switchTimer = setTimeout(() => {
        setMyTurn(true);
        setTab("mine");
        setTurnNotice(true);
        hideTimer = setTimeout(() => setTurnNotice(false), TURN_NOTICE_MS);
      }, delay);
    }, 1000);

    return () => {
      clearTimeout(thinkTimer);
      if (switchTimer) clearTimeout(switchTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [phase, myTurn, isFinishing]);

  useEffect(() => {
    if (!turnNotice) return;
    const close = () => setTurnNotice(false);
    window.addEventListener("pointerdown", close, { once: true });
    return () => window.removeEventListener("pointerdown", close);
  }, [turnNotice]);

  const marks = useMemo(() => keyMarks(myGuesses, size), [myGuesses, size]);
  const solvedMineMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const g of myGuesses)
      for (const [k, v] of Object.entries(g.solved_now)) m.set(Number(k) - 1, v);
    return m;
  }, [myGuesses]);
  const solvedAiMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const g of aiGuesses)
      for (const [k, v] of Object.entries(g.solved_now)) m.set(Number(k) - 1, v);
    return m;
  }, [aiGuesses]);

  if (phase === "setup") {
    return (
      <div className="mx-auto max-w-xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-4 sm:py-8">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {(Object.keys(MODES) as Mode[]).map((m) => (
            <Button
              key={m}
              variant={mode === m ? "default" : "outline"}
              size="sm"
              onClick={() => onChangeMode(m)}
            >
              {MODES[m].name}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Dificuldade:</span>
          {DIFFICULTIES.map((d) => (
            <Button
              key={d.id}
              variant={difficulty === d.id ? "secondary" : "ghost"}
              size="sm"
              className={cn(
                "h-8 px-3 text-xs",
                difficulty === d.id && "border border-primary/40 font-bold text-foreground",
              )}
              onClick={() => setDifficulty(d.id)}
            >
              {d.label}
            </Button>
          ))}
        </div>

        {(score.player > 0 || score.ai > 0) && (
          <div className="mx-auto flex w-fit items-center gap-3 rounded-full border bg-card px-4 py-1.5 text-xs font-semibold">
            <span>
              Placar local: Você {score.player} × {score.ai} IA
            </span>
            <button
              type="button"
              onClick={() => {
                const reset = { player: 0, ai: 0 };
                setScore(reset);
                saveSoloScore(reset);
              }}
              className="text-muted-foreground underline hover:text-foreground"
            >
              Zerar
            </button>
          </div>
        )}

        <div className="text-center">
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-deep">
            <Bot className="h-3.5 w-3.5" /> Modo Solo (vs IA) · Não altera o ranking
          </span>
          <h1 className="text-2xl font-bold">
            Defina {size === 1 ? "sua palavra secreta" : `suas ${size} palavras secretas`}
          </h1>
          <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground">
            <Lock className="h-3.5 w-3.5" /> A IA tentará descobrir{" "}
            {size === 1 ? "essa palavra" : "essas palavras"} antes de você.
          </p>
        </div>

        <div className="flex flex-col items-center gap-2.5 sm:gap-3 [--tile-size:clamp(28px,13vw,56px)]">
          {setupWords.map((w, wi) => (
            <div
              key={wi}
              className={cn("rounded-xl p-1.5 sm:p-2", wi === activeWord && "bg-mine-soft")}
            >
              <div className="flex gap-1 sm:gap-1.5">
                {w.map((l, i) => (
                  <Tile
                    key={i}
                    letter={l}
                    size="fluid"
                    selected={wi === activeWord && setupSel === i}
                    onClick={() => {
                      setActiveWord(wi);
                      setSetupSel(i);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        <Button className="mx-auto flex" size="lg" onClick={confirmSetup}>
          Começar duelo contra IA
        </Button>

        <Keyboard marks={new Map()} onKey={onSetupKey} compact />
      </div>
    );
  }

  if (phase === "finished") {
    const won = winner === "player";
    return (
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-6 sm:py-8">
        <div
          className={cn(
            "rounded-2xl p-6 text-center text-on-dark animate-in zoom-in-95 duration-500",
            won ? "bg-brand-dark" : "bg-brand-ink",
          )}
        >
          <Trophy className="mx-auto h-10 w-10" />
          <h1 className="mt-2 text-3xl font-extrabold">
            {won ? "Você venceu a IA!" : "A IA venceu!"}
          </h1>
          <p className="mt-1 opacity-90">
            Modo Solo · {MODES[mode].name} ({DIFFICULTIES.find((d) => d.id === difficulty)?.label})
          </p>
          <p className="mt-2 text-sm font-semibold text-on-dark/90">
            Placar local: Você {score.player} × {score.ai} IA
          </p>
          <p className="mt-1 text-xs text-brand-vivid">
            Modo treino: não altera seus pontos no ranking
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2 rounded-2xl border bg-card p-5 text-center">
            <h3 className="text-sm font-semibold text-muted-foreground">Palavras da IA</h3>
            <div className="flex flex-col items-center gap-2">
              {aiSecrets.map((w, i) => (
                <RevealWord key={i} word={w} size="sm" delay={300 + i * 700} />
              ))}
            </div>
          </div>
          <div className="space-y-2 rounded-2xl border bg-card p-5 text-center">
            <h3 className="text-sm font-semibold text-muted-foreground">Suas palavras</h3>
            <div className="flex flex-col items-center gap-2">
              {mySecrets.map((w, i) => (
                <RevealWord
                  key={i}
                  word={w}
                  size="sm"
                  delay={300 + aiSecrets.length * 700 + i * 700}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={resetMatch}>
            <RotateCcw className="h-4 w-4" /> Jogar novamente
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link to="/">Voltar ao lobby</Link>
          </Button>
        </div>
      </div>
    );
  }

  const showMyDraft = myTurn && !isFinishing;
  const boardFitClass =
    size === 4 ? "board-fit-quarteto" : size === 2 ? "board-fit-dueto" : "board-fit-termo";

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
          "flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-on-dark sm:px-4 sm:py-2.5",
          isFinishing ? "bg-brand-dark" : myTurn ? "bg-primary text-brand-dark" : "bg-brand-ink",
        )}
        role="status"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold sm:gap-2 sm:text-base">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5",
              isFinishing
                ? "bg-brand-vivid"
                : myTurn
                  ? "animate-pulse bg-brand-dark"
                  : "bg-brand-gray",
            )}
          />
          <span className="truncate">
            {isFinishing ? "Partida finalizada!" : myTurn ? "É sua vez!" : "IA pensando…"}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs opacity-90 sm:gap-1.5 sm:text-sm">
          <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="hidden sm:inline">Modo Solo (sem ranking)</span>
          <span className="sm:hidden">Solo</span>
        </span>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "mine"}
          onClick={() => setTab("mine")}
          className={cn(
            "flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition active:scale-95 sm:py-1.5 sm:text-sm",
            tab === "mine"
              ? "bg-primary text-brand-dark shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="truncate">
            Seu tabuleiro · {solvedMineMap.size}/{size}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "opp"}
          onClick={() => setTab("opp")}
          className={cn(
            "flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium transition active:scale-95 sm:py-1.5 sm:text-sm",
            tab === "opp"
              ? "bg-primary text-brand-dark shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="truncate">
            IA · {solvedAiMap.size}/{size}
          </span>
        </button>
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
                guesses={myGuesses}
                solvedWord={solvedMineMap.get(i)}
                draft={showMyDraft ? draft : null}
                onSelect={(s) => setDraft({ ...draft, sel: s })}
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
                guesses={aiGuesses}
                solvedWord={solvedAiMap.get(i)}
                draft={null}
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
        <Keyboard marks={marks} onKey={onBattleKey} disabled={!showMyDraft} compact />
      </div>
    </div>
  );
}
