export type Mode = "termo" | "dueto" | "quarteto";
export type Mark = "c" | "p" | "a";

export const MODES: Record<
  Mode,
  { name: string; size: number; points: number; description: string }
> = {
  termo: {
    name: "Termo",
    size: 1,
    points: 10,
    description: "Cada um escolhe 1 palavra. Quem descobrir a do adversário primeiro vence.",
  },
  dueto: {
    name: "Dueto",
    size: 2,
    points: 20,
    description: "2 palavras por jogador. Cada tentativa vale para os 2 grids ao mesmo tempo.",
  },
  quarteto: {
    name: "Quarteto",
    size: 4,
    points: 35,
    description: "4 palavras por jogador, 4 grids simultâneos. Vence quem resolver todos.",
  },
};

export function isMode(v: string): v is Mode {
  return v === "termo" || v === "dueto" || v === "quarteto";
}

export function normalizeWord(w: string): string {
  return w
    .toUpperCase()
    .normalize("NFD")
    .replace(/[^A-Z]/g, "");
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e && typeof e.message === "string")
    return e.message;
  return "Algo deu errado. Tente novamente.";
}

/** Combined status of a key across the grids still being played. */
export function keyMarks(
  guesses: { guess: string; feedback: (Mark[] | null)[] }[],
  size: number,
): Map<string, (Mark | undefined)[]> {
  const rank: Record<Mark, number> = { a: 1, p: 2, c: 3 };
  const map = new Map<string, (Mark | undefined)[]>();
  for (const g of guesses) {
    for (let grid = 0; grid < size; grid++) {
      const fb = g.feedback[grid];
      if (!fb) continue;
      for (let i = 0; i < 5; i++) {
        const letter = g.guess[i];
        const m = fb[i];
        if (!letter || !m) continue;
        const arr = map.get(letter) ?? Array.from({ length: size }, () => undefined);
        const cur = arr[grid];
        if (!cur || rank[m] > rank[cur]) arr[grid] = m;
        map.set(letter, arr);
      }
    }
  }
  return map;
}

/** Slot typing: place a letter in the selected square, then move to the next empty one. */
export function typeLetter(letters: string[], sel: number, letter: string) {
  const next = [...letters];
  next[sel] = letter;
  let ns = sel;
  const right = next.findIndex((l, i) => i > sel && !l);
  if (right !== -1) ns = right;
  else {
    const any = next.findIndex((l) => !l);
    ns = any !== -1 ? any : Math.min(sel + 1, 4);
  }
  return { letters: next, sel: ns };
}

export const TURN_TIMEOUT_SECONDS = 60;

export function turnSecondsRemaining(
  lastActivityIso: string,
  nowMs: number,
  limitSeconds = TURN_TIMEOUT_SECONDS,
): number {
  const lastMs = new Date(lastActivityIso).getTime();
  if (!Number.isFinite(lastMs)) return limitSeconds;
  const elapsed = Math.max(0, Math.floor((nowMs - lastMs) / 1000));
  return Math.max(0, limitSeconds - elapsed);
}

export function eraseLetter(letters: string[], sel: number) {
  const next = [...letters];
  if (next[sel]) {
    next[sel] = "";
    return { letters: next, sel };
  }
  if (sel > 0) {
    next[sel - 1] = "";
    return { letters: next, sel: sel - 1 };
  }
  return { letters: next, sel };
}
