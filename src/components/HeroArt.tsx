import { Crown } from "lucide-react";
import { cn } from "@/lib/utils";

const TOP: [string, "c" | "p" | "e"][] = [["L", "c"], ["E", "e"], ["T", "p"], ["R", "c"], ["A", "e"]];
const BOTTOM: [string, "c" | "p" | "e"][] = [["D", "c"], ["U", "c"], ["E", "c"], ["L", "c"]];

function ArtTile({ l, k, i }: { l: string; k: "c" | "p" | "e"; i: number }) {
  return (
    <span
      style={{ animationDelay: `${i * 120}ms` }}
      className={cn(
        "flex h-12 w-12 items-center justify-center rounded-xl text-2xl font-extrabold animate-tile-flip sm:h-16 sm:w-16 sm:text-3xl",
        k === "c" && "bg-primary text-brand-dark",
        k === "p" && "bg-tile-present text-brand-dark",
        k === "e" && "border-2 border-brand-deep bg-brand-dark text-on-dark",
      )}
    >
      {l}
    </span>
  );
}

export function HeroArt() {
  return (
    <div className="relative mx-auto w-full max-w-md rounded-3xl border border-brand-deep bg-brand-deep/40 p-8 shadow-card sm:p-10">
      <div className="absolute -top-5 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-2xl bg-tile-present text-brand-dark shadow-glow animate-float">
        <Crown className="h-6 w-6" />
      </div>
      <div className="flex flex-col items-center gap-2 pt-3">
        <div className="flex gap-2">
          {TOP.map(([l, k], i) => (
            <ArtTile key={i} l={l} k={k} i={i} />
          ))}
        </div>
        <div className="flex gap-2">
          {BOTTOM.map(([l, k], i) => (
            <ArtTile key={i} l={l} k={k} i={i + 5} />
          ))}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-brand-deep p-3 text-on-dark">
          <p className="text-xs text-brand-gray">Você</p>
          <p className="font-bold">3/4 grids</p>
        </div>
        <div className="rounded-xl border border-brand-deep p-3 text-on-dark">
          <p className="text-xs text-brand-gray">Adversário</p>
          <p className="font-bold">2/4 grids</p>
        </div>
      </div>
    </div>
  );
}
