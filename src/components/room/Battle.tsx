import { useEffect, useMemo, useRef, useState } from "react";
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
import { MODES, eraseLetter, errorMessage, isMode, keyMarks, typeLetter } from "@/lib/game";
import { usePhysicalKeys } from "./useKeys";
import { GridColumn } from "./GridColumn";
import type { Guess, Room, Typing } from "./useRoom";

const TIMEOUT_S = 90;

export function Battle({
  room,
  userId,
  guesses,
  myDisplays,
  oppName,
  oppTyping,
  oppOnline,
  sendTyping,
}: {
  room: Room;
  userId: string;
  guesses: Guess[];
  myDisplays: string[];
  oppName: string;
  oppTyping: Typing | null;
  oppOnline: boolean;
  sendTyping: (t: Typing) => void;
}) {
  const size = isMode(room.mode) ? MODES[room.mode].size : 1;
  const myTurn = room.current_turn === userId;
  const [tab, setTab] = useState<"mine" | "opp">("mine");
  const [draft, setDraft] = useState<Typing>({ letters: ["", "", "", "", ""], sel: 0 });
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const mine = guesses.filter((g) => g.user_id === userId);
  const theirs = guesses.filter((g) => g.user_id !== userId);
  const solvedMine = useMemo(() => collectSolved(mine), [mine]);
  const solvedTheirs = useMemo(() => collectSolved(theirs), [theirs]);
  const marks = useMemo(() => keyMarks(mine, size), [mine, size]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Jump to my board when the turn comes back to me.
  const prevTurn = useRef(room.current_turn);
  useEffect(() => {
    if (prevTurn.current !== room.current_turn && myTurn) setTab("mine");
    prevTurn.current = room.current_turn;
  }, [room.current_turn, myTurn]);

  function update(t: Typing) {
    setDraft(t);
    sendTyping(t);
  }

  async function submit(): Promise<void> {
    const word = draft.letters.join("");
    if (word.length !== 5) { toast.error("Preencha os 5 quadrados."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("submit_guess", { p_room: room.id, p_guess: word });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    update({ letters: ["", "", "", "", ""], sel: 0 });
  }

  function onKey(k: string): void {
    if (!myTurn || busy) return;
    setTab("mine");
    if (k === "Enter") return void submit();
    if (k === "ArrowLeft") return update({ ...draft, sel: Math.max(0, draft.sel - 1) });
    if (k === "ArrowRight") return update({ ...draft, sel: Math.min(4, draft.sel + 1) });
    update(k === "Backspace" ? eraseLetter(draft.letters, draft.sel) : typeLetter(draft.letters, draft.sel, k));
  }
  usePhysicalKeys(onKey);

  const idle = Math.floor((now - new Date(room.last_activity).getTime()) / 1000);
  const canClaim = !myTurn && idle >= TIMEOUT_S;
  const tileSize = size === 4 ? "sm" : size === 2 ? "md" : "lg";

  async function claim() {
    const { data, error } = await supabase.rpc("claim_timeout", { p_room: room.id });
    if (error) toast.error(errorMessage(error));
    else if (!data) toast.message("O adversário ainda está ativo.");
  }

  async function forfeit() {
    const { error } = await supabase.rpc("forfeit", { p_room: room.id });
    if (error) toast.error(errorMessage(error));
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div
        key={room.current_turn ?? "x"}
        className={cn(
          "flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-on-dark animate-in fade-in slide-in-from-top-2 duration-500",
          myTurn ? "bg-primary text-brand-dark" : "bg-brand-ink",
        )}
        role="status"
      >
        <span className="flex items-center gap-2 text-lg font-bold">
          <span className={cn("h-2.5 w-2.5 rounded-full", myTurn ? "animate-pulse bg-brand-dark" : "bg-brand-gray")} />
          {myTurn ? "É sua vez!" : "Vez do adversário"}
        </span>
        <span className="flex items-center gap-1 text-sm opacity-90">
          {oppOnline ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          {oppName} {oppOnline ? "online" : "offline"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="tablist">
        <TabBtn active={tab === "mine"} onClick={() => setTab("mine")} live={myTurn} tone="mine">
          Seu tabuleiro · {solvedMine.size}/{size}
        </TabBtn>
        <TabBtn active={tab === "opp"} onClick={() => setTab("opp")} live={!myTurn} tone="opponent">
          Tabuleiro de {oppName} · {solvedTheirs.size}/{size}
        </TabBtn>
      </div>

      {tab === "mine" ? (
        <div className={cn("grid gap-2", size === 1 ? "grid-cols-1" : size === 2 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4")}>
          {Array.from({ length: size }).map((_, i) => (
            <GridColumn
              key={i}
              index={i}
              guesses={mine}
              solvedWord={solvedMine.get(i)}
              draft={myTurn ? draft : null}
              onSelect={(s) => update({ ...draft, sel: s })}
              tileSize={tileSize}
              tone="mine"
              label={`Palavra ${i + 1} de ${oppName}`}
            />
          ))}
        </div>
      ) : (
        <div className={cn("grid gap-2", size === 1 ? "grid-cols-1" : size === 2 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4")}>
          {Array.from({ length: size }).map((_, i) => (
            <GridColumn
              key={i}
              index={i}
              guesses={theirs}
              solvedWord={solvedTheirs.get(i)}
              draft={!myTurn ? (oppTyping ?? { letters: ["", "", "", "", ""], sel: -1 }) : null}
              tileSize={tileSize}
              tone="opponent"
              label={`Sua palavra: ${myDisplays[i] ?? ""}`}
            />
          ))}
        </div>
      )}

      <Keyboard marks={marks} onKey={onKey} disabled={!myTurn || busy} />

      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {canClaim && (
          <Button variant="outline" size="sm" onClick={() => void claim()}>
            {oppName} está inativo — reivindicar vitória por W.O.
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="sm">
              <Flag className="h-4 w-4" /> Desistir
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogTitle>Desistir da partida?</AlertDialogTitle>
            <AlertDialogDescription>Você perde a partida e os pontos de derrota.</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Continuar jogando</AlertDialogCancel>
              <AlertDialogAction onClick={() => void forfeit()}>Desistir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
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
        "flex min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-medium transition active:scale-95",
        active ? "bg-primary text-brand-dark shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {live && <span className={cn("h-2 w-2 shrink-0 animate-pulse rounded-full", active ? "bg-brand-dark" : tone === "mine" ? "bg-primary" : "bg-opponent")} />}
      <span className="truncate">{children}</span>
    </button>
  );
}
