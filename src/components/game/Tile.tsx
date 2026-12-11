import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { Mark } from "@/lib/game";

const markClass: Record<Mark, string> = {
  c: "bg-tile-correct border-tile-correct text-brand-dark",
  p: "bg-tile-present border-tile-present text-brand-dark",
  a: "bg-tile-absent border-tile-absent text-on-dark",
};

const markVars: Record<Mark, CSSProperties> = {
  c: {
    "--reveal-bg": "var(--tile-correct)",
    "--reveal-border": "var(--tile-correct)",
    "--reveal-text": "var(--brand-dark)",
  } as CSSProperties,
  p: {
    "--reveal-bg": "var(--tile-present)",
    "--reveal-border": "var(--tile-present)",
    "--reveal-text": "var(--brand-dark)",
  } as CSSProperties,
  a: {
    "--reveal-bg": "var(--tile-absent)",
    "--reveal-border": "var(--tile-absent)",
    "--reveal-text": "var(--on-dark)",
  } as CSSProperties,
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
  size?: "sm" | "md" | "lg" | "fluid";
  flipDelay?: number;
  solved?: boolean;
}) {
  const dims =
    size === "fluid"
      ? "h-[var(--tile-size,2.5rem)] w-[var(--tile-size,2.5rem)] text-[clamp(9px,calc(var(--tile-size,2.5rem)*0.54),28px)] leading-none rounded-[clamp(3px,calc(var(--tile-size,2.5rem)*0.18),8px)] border-[1.5px] sm:border-2"
      : size === "lg"
        ? "h-14 w-14 text-3xl rounded-lg border-2"
        : size === "md"
          ? "h-12 w-12 text-2xl rounded-lg border-2"
          : "h-9 w-9 text-lg rounded-lg border-2";
  const revealStyle =
    flipDelay !== undefined && mark
      ? ({ ...markVars[mark], animationDelay: `${flipDelay}ms` } as CSSProperties)
      : flipDelay !== undefined
        ? ({ animationDelay: `${flipDelay}ms` } as CSSProperties)
        : undefined;

  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-label={onClick ? `Quadrado ${letter || "vazio"}` : undefined}
      style={revealStyle}
      className={cn(
        "flex aspect-square select-none items-center justify-center font-extrabold uppercase",
        dims,
        mark ? markClass[mark] : "border-tile-border bg-tile-empty text-foreground transition-all duration-150",
        !mark && letter && "border-foreground/40 animate-tile-pop",
        selected && "border-brand-vivid shadow-glow ring-2 ring-brand-vivid/40",
        onClick && "cursor-pointer active:scale-95",
        flipDelay !== undefined && mark && "animate-tile-reveal-square",
        flipDelay !== undefined && !mark && "animate-tile-flip",
        solved && "shadow-[0_0_0_2px_var(--tile-correct)]",
      )}
    >
      {letter}
    </Comp>
  );
}
