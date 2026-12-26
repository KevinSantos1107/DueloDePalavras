import { useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Loader2, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { RevealWord } from "@/components/game/RevealWord";
import { Tile } from "@/components/game/Tile";
import { Button } from "@/components/ui/button";
import { MODES, errorMessage, isMode } from "@/lib/game";
import type { Guess, Room } from "./useRoom";

const REASON: Record<string, string> = {
  solved: "descobriu todas as palavras",
  forfeit: "venceu por desistência",
  timeout: "venceu por inatividade na preparação",
};

export function Result({
  room,
  userId,
  guesses,
  myName,
  oppName,
}: {
  room: Room;
  userId: string;
  guesses: Guess[];
  myName: string;
  oppName: string;
}) {
  const navigate = useNavigate();
  const won = room.winner === userId;
  const amP1 = room.player1 === userId;
  const myWords = (amP1 ? room.p1_words_display : room.p2_words_display) ?? [];
  const oppWords = (amP1 ? room.p2_words_display : room.p1_words_display) ?? [];
  const myRematch = amP1 ? room.p1_rematch : room.p2_rematch;
  const oppRematch = amP1 ? room.p2_rematch : room.p1_rematch;
  const pts = won ? (room.points_win ?? 0) : (room.points_loss ?? 0);
  const mine = guesses.filter((g) => g.user_id === userId);
  const theirs = guesses.filter((g) => g.user_id !== userId);
  const modeName = isMode(room.mode) ? MODES[room.mode].name : room.mode;

  useEffect(() => {
    if (room.rematch_room)
      void navigate({ to: "/sala/$roomId", params: { roomId: room.rematch_room } });
  }, [room.rematch_room, navigate]);

  async function rematch() {
    const { error } = await supabase.rpc("request_rematch", { p_room: room.id });
    if (error) toast.error(errorMessage(error));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div
        className={
          "rounded-2xl p-6 text-center text-on-dark animate-in zoom-in-95 duration-500 " +
          (won ? "bg-brand-dark" : "bg-brand-ink")
        }
      >
        <Trophy className="mx-auto h-10 w-10" />
        <h1 className="mt-2 text-3xl font-extrabold">
          {won ? "Você venceu!" : `${oppName} venceu`}
        </h1>
        <p className="opacity-90">
          {won ? "Você" : oppName} {REASON[room.win_reason ?? ""] ?? ""} · {modeName}
        </p>
        <p className="mt-3 text-2xl font-bold">
          {pts > 0 ? "+" : ""}
          {pts} pontos
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <WordsCard title={`Palavras de ${oppName}`} words={oppWords} startDelay={300} />
        <WordsCard
          title={`Suas palavras (${myName})`}
          words={myWords}
          startDelay={300 + oppWords.length * 1000}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 text-center">
        <Stat label="Suas tentativas" value={mine.length} />
        <Stat label={`Tentativas de ${oppName}`} value={theirs.length} />
      </div>

      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Button size="lg" onClick={() => void rematch()} disabled={myRematch}>
          {myRematch ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RotateCcw className="h-4 w-4" />
          )}
          {myRematch
            ? `Aguardando ${oppName}…`
            : oppRematch
              ? `${oppName} quer revanche — aceitar`
              : "Pedir revanche"}
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link to="/">Voltar ao lobby</Link>
        </Button>
      </div>

      <section>
        <h2 className="mb-3 font-bold">Histórico de tentativas</h2>
        <ol className="space-y-1.5">
          {guesses.map((g) => (
            <li
              key={g.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border bg-card px-3 py-2"
            >
              <span className="truncate text-sm">
                <b className={g.user_id === userId ? "text-mine" : "text-opponent"}>
                  {g.user_id === userId ? "Você" : oppName}
                </b>{" "}
                · #{g.turn_no}
              </span>
              <span className="flex gap-0.5">
                {Array.from(g.guess).map((l, i) => (
                  <Tile key={i} letter={l} size="sm" mark={g.feedback.find((f) => f)?.[i]} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function WordsCard({
  title,
  words,
  startDelay,
}: {
  title: string;
  words: string[];
  startDelay: number;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <h3 className="mb-3 text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="flex flex-col items-center gap-2">
        {words.map((w, i) => (
          <RevealWord key={i} word={w} size="sm" delay={startDelay + i * 1000} />
        ))}
        {words.length === 0 && <p className="text-sm text-muted-foreground">Não definidas</p>}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
