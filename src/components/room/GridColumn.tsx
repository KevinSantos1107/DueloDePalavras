import { useEffect, useRef } from "react";
import { Trophy } from "lucide-react";
import { Tile } from "@/components/game/Tile";
import { RevealWord } from "@/components/game/RevealWord";
import { cn } from "@/lib/utils";
import type { Guess, Typing } from "./useRoom";

export function GridColumn({
  index,
  guesses,
  solvedWord,
  draft,
  onSelect,
  tileSize,
  label,
  tone,
}: {
  index: number;
  guesses: Guess[];
  solvedWord: string | undefined;
  draft: Typing | null;
  onSelect?: (i: number) => void;
  tileSize: "sm" | "md" | "lg";
  label?: string;
  tone: "mine" | "opponent";
}) {
  const rows = guesses.filter((g) => g.feedback[index]);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [rows.length, solvedWord]);

  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-xl border p-2",
        tone === "mine" ? "bg-mine-soft" : "bg-opponent-soft",
        solvedWord && "border-tile-correct",
      )}
    >
      <div className="mb-2 flex w-full items-center justify-between gap-2 px-1 text-xs font-medium text-muted-foreground">
        <span className="truncate">{label ?? `Grid ${index + 1}`}</span>
        {solvedWord && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-tile-correct px-2 py-0.5 text-brand-dark">
            <Trophy className="h-3 w-3" /> Vencido
          </span>
        )}
      </div>
      <div ref={scroller} className="flex max-h-[42vh] flex-col gap-1 overflow-y-auto p-0.5">
        {rows.map((g) => (
          <div key={g.id} className="flex gap-1">
            {Array.from(g.guess).map((l, i) => (
              <Tile key={i} letter={l} mark={g.feedback[index]?.[i]} size={tileSize} />
            ))}
          </div>
        ))}
        {solvedWord ? (
          <div className="mt-1">
            <RevealWord word={solvedWord} size={tileSize} />
          </div>
        ) : (
          draft && (
            <div className="flex gap-1">
              {draft.letters.map((l, i) => (
                <Tile
                  key={i}
                  letter={l}
                  size={tileSize}
                  selected={draft.sel === i}
                  {...(onSelect ? { onClick: () => onSelect(i) } : {})}
                />
              ))}
            </div>
          )
        )}
        {rows.length === 0 && !draft && !solvedWord && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">Nenhuma tentativa ainda</p>
        )}
      </div>
    </div>
  );
}
