import { useEffect, useRef } from "react";
import { Trophy } from "lucide-react";
import { Tile } from "@/components/game/Tile";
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
  animatingIds,
  compact,
}: {
  index: number;
  guesses: Guess[];
  solvedWord: string | undefined;
  draft: Typing | null;
  onSelect?: (i: number) => void;
  tileSize: "sm" | "md" | "lg" | "fluid";
  label?: string;
  tone: "mine" | "opponent";
  animatingIds?: ReadonlySet<string>;
  compact?: boolean;
}) {
  const rows = guesses.filter((g) => g.feedback[index]);
  const isSolved = Boolean(solvedWord) || rows.some((g) => g.feedback[index]?.every((m) => m === "c"));
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [rows.length, isSolved]);

  return (
    <div
      className={cn(
        "flex h-full min-h-0 w-full flex-col items-center rounded-xl border",
        compact ? "p-1 sm:p-1.5" : "p-2",
        tone === "mine" ? "bg-mine-soft" : "bg-opponent-soft",
        isSolved && "border-tile-correct",
      )}
    >
      {label && (
        <div
          className={cn(
            "flex w-full shrink-0 items-center justify-between gap-1 px-1 font-medium text-muted-foreground",
            compact ? "mb-0.5 text-[10px] leading-tight sm:mb-1 sm:text-xs" : "mb-2 text-xs",
          )}
        >
          <span className="truncate">{label}</span>
          {isSolved && (
            <span
              className={cn(
                "flex shrink-0 items-center gap-0.5 rounded-full bg-tile-correct font-semibold text-brand-dark",
                compact ? "px-1.5 py-0 text-[9px] sm:px-2 sm:py-0.5 sm:text-xs" : "px-2 py-0.5",
              )}
            >
              <Trophy className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> Vencido
            </span>
          )}
        </div>
      )}
      <div
        ref={scroller}
        className={cn(
          "flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto p-0.5",
          compact ? "gap-[2px] sm:gap-1" : "max-h-[42vh] gap-1",
        )}
      >
        {rows.map((g) => {
          const animate = animatingIds?.has(g.id);
          return (
            <div key={g.id} className={cn("flex", compact ? "gap-[2px] sm:gap-1" : "gap-1")}>
              {Array.from(g.guess).map((l, i) => (
                <Tile
                  key={i}
                  letter={l}
                  mark={g.feedback[index]?.[i]}
                  size={tileSize}
                  {...(animate ? { flipDelay: i * 280 } : {})}
                />
              ))}
            </div>
          );
        })}
        {!isSolved && draft && (
          <div className={cn("flex", compact ? "gap-[2px] sm:gap-1" : "gap-1")}>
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
        )}
        {rows.length === 0 && !draft && !isSolved && (
          <p className="px-2 py-3 text-center text-[11px] text-muted-foreground sm:text-xs">Nenhuma tentativa ainda</p>
        )}
      </div>
    </div>
  );
}
