import { Tile } from "./Tile";

/** Reveals a word square by square, left to right (visual only). */
export function RevealWord({ word, delay = 0, size = "md" }: { word: string; delay?: number; size?: "sm" | "md" | "lg" }) {
  const letters = Array.from(word);
  return (
    <div className="flex gap-1" aria-label={word}>
      {letters.map((l, i) => (
        <Tile key={i} letter={l} mark="c" size={size} flipDelay={delay + i * 180} />
      ))}
    </div>
  );
}
