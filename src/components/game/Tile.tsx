import { cn } from "@/lib/utils";
import type { Mark } from "@/lib/game";

const markClass: Record<Mark, string> = {
  c: "bg-tile-correct border-tile-correct text-brand-dark",
  p: "bg-tile-present border-tile-present text-brand-dark",
  a: "bg-tile-absent border-tile-absent text-on-dark",
};

export function Tile({
  letter,
  mark,
  selected,
  onClick,
  size = "md",
  flipDelay,
  solved,
}: {
  letter?: string;
  mark?: Mark | undefined;
  selected?: boolean;
  onClick?: () => void;
  size?: "sm" | "md" | "lg";
  flipDelay?: number;
  solved?: boolean;
}) {
  const dims = size === "lg" ? "h-14 w-14 text-3xl" : size === "md" ? "h-12 w-12 text-2xl" : "h-9 w-9 text-lg";
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={onClick ? `Quadrado ${letter || "vazio"}` : undefined}
      style={flipDelay !== undefined ? { animationDelay: `${flipDelay}ms` } : undefined}
      className={cn(
        "flex aspect-square select-none items-center justify-center rounded-lg border-2 font-extrabold uppercase transition-all duration-150",
        dims,
        mark ? markClass[mark] : "border-tile-border bg-tile-empty text-foreground",
        !mark && letter && "border-foreground/40 animate-tile-pop",
        selected && "border-brand-vivid shadow-glow ring-2 ring-brand-vivid/40",
        onClick && "cursor-pointer active:scale-95",
        flipDelay !== undefined && "animate-tile-flip",
        solved && "shadow-[0_0_0_2px_var(--tile-correct)]",
      )}
    >
      {letter}
    </Comp>
  );
}
