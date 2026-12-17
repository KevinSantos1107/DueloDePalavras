import { supabase } from "@/integrations/supabase/client";
import { isMode, type Mark, type Mode } from "./game";
import { COMMON_PORTUGUESE_WORDS, evaluateGuess } from "./soloAi";

export const DAILY_TIMEZONE = "America/Sao_Paulo";
export const DAILY_MODES: Mode[] = ["termo", "dueto", "quarteto"];
export const DAILY_MODE_ATTEMPTS: Record<Mode, number> = {
  termo: 6,
  dueto: 7,
  quarteto: 9,
};
export const DAILY_MAX_ATTEMPTS = 6; // Kept for backwards compatibility (Termo)

const DAILY_STORAGE_PREFIX = "letra-duel-daily-v1:";
const ANON_DAILY_PREFIX = "letra-duel-daily-anon-v1:";
const LEGACY_ANON_DAILY_KEY = "letra-duel-daily-anon-v1";
const DAILY_DRAFT_PREFIX = "letra-duel-daily-draft-v1:";
export const POST_AUTH_RETURN_KEY = "letra-duel-return-to";
const MAX_STORED_RECORDS = 360;

export type DailyStatus = "playing" | "won" | "lost";

export type DailyRecord = {
  date: string;
  mode: Mode;
  words: string[];
  guesses: string[];
  status: DailyStatus;
  ownerId?: string | null;
};

export type DailyStore = {
  records: Record<string, DailyRecord>;
};

export type DailyStats = {
  mode: Mode;
  maxAttempts: number;
  totalGames: number;
  wins: number;
  losses: number;
  winRate: number;
  currentStreak: number;
  maxStreak: number;
  avgAttempts: number | null;
  bestAttempts: number | null;
  distribution: number[];
  recentHistory: { date: string; words: string[]; won: boolean; attempts: number }[];
};

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DAILY_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timePartsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: DAILY_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export function dailyRecordKey(dateKey: string, mode: Mode): string {
  return `${dateKey}:${mode}`;
}

/** Current calendar date key (`YYYY-MM-DD`) in `America/Sao_Paulo`. */
export function getDailyDateKey(now: Date = new Date()): string {
  return dateKeyFormatter.format(now);
}

/** Formats `YYYY-MM-DD` as `DD/MM/YYYY`. */
export function formatDateBR(dateKey: string): string {
  const [y, m, d] = dateKey.split("-");
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

/** Milliseconds remaining until the next `00:00:00` in `America/Sao_Paulo`. */
export function getMsUntilMidnight(now: Date = new Date()): number {
  const parts = timePartsFormatter.formatToParts(now);
  const hh = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const mm = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const ss = Number(parts.find((p) => p.type === "second")?.value ?? 0);
  const elapsedSeconds = hh * 3600 + mm * 60 + ss;
  const remainingSeconds = Math.max(1, 86400 - elapsedSeconds);
  return remainingSeconds * 1000;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function dateKeyToDayNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically picks today's words for Termo (1), Dueto (2), and Quarteto (4)
 * from the curated everyday Portuguese pool. All 7 words of the day are distinct,
 * identical for every user, and reset to new random-seeded words every midnight.
 */
export function pickDailyWords(
  dateKey: string,
  mode: Mode,
  dictSet: ReadonlySet<string>,
): string[] {
  const pool = Array.from(new Set(COMMON_PORTUGUESE_WORDS.filter((w) => dictSet.has(w)))).sort();
  const count = mode === "termo" ? 1 : mode === "dueto" ? 2 : 4;
  if (pool.length === 0) return Array.from({ length: count }, () => "TERMO");

  const rng = mulberry32(hashString(`letra-duel-daily-v2:${dateKey}`));
  const picked: string[] = [];
  const used = new Set<number>();

  // Total 7 distinct words per day: slice 0..1 (termo), 1..3 (dueto), 3..7 (quarteto).
  const offset = mode === "termo" ? 0 : mode === "dueto" ? 1 : 3;
  const neededTotal = Math.min(7, pool.length);

  while (picked.length < neededTotal) {
    const idx = Math.floor(rng() * pool.length);
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(pool[idx]!);
    }
  }

  return Array.from({ length: count }, (_, i) => picked[(offset + i) % picked.length] ?? "TERMO");
}

/** Backwards-compatible helper returning today's single Termo word. */
export function pickDailyWord(dateKey: string, dictSet: ReadonlySet<string>): string {
  return pickDailyWords(dateKey, "termo", dictSet)[0] ?? "TERMO";
}

/** Evaluates a sequence of guesses against `words` stopping each grid once solved. */
export function evaluateDailyGuesses(
  guesses: string[],
  words: string[],
): { rows: (Mark[] | null)[][]; solvedAt: (number | null)[] } {
  const solvedAt: (number | null)[] = words.map(() => null);
  const rows = guesses.map((guess, rowIdx) =>
    words.map((target, gIdx) => {
      if (solvedAt[gIdx] !== null) return null;
      const marks = evaluateGuess(guess, target);
      if (guess === target) solvedAt[gIdx] = rowIdx;
      return marks;
    }),
  );
  return { rows, solvedAt };
}

function statusRank(status: DailyStatus): number {
  return status === "playing" ? 1 : 2;
}

function pickBetterRecord(
  a: DailyRecord | undefined,
  b: DailyRecord | undefined,
): DailyRecord | undefined {
  if (!a) return b;
  if (!b) return a;
  if (statusRank(b.status) > statusRank(a.status)) return b;
  if (statusRank(a.status) > statusRank(b.status)) return a;
  return b.guesses.length > a.guesses.length ? b : a;
}

function parseRawRecord(key: string, val: unknown): DailyRecord | null {
  if (!val || typeof val !== "object") return null;
  const rec = val as Partial<DailyRecord> & { word?: unknown };
  const datePart = key.split(":")[0] ?? "";
  const keyModePart = key.split(":")[1];
  const date =
    typeof rec.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rec.date) ? rec.date : datePart;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const mode: Mode = isMode(String(rec.mode))
    ? (rec.mode as Mode)
    : isMode(String(keyModePart))
      ? (keyModePart as Mode)
      : "termo";
  const words = Array.isArray(rec.words)
    ? rec.words.filter((w): w is string => typeof w === "string" && w.length === 5)
    : typeof rec.word === "string" && rec.word.length === 5
      ? [rec.word]
      : [];
  const expectedLen = mode === "termo" ? 1 : mode === "dueto" ? 2 : 4;
  if (words.length !== expectedLen || !Array.isArray(rec.guesses)) return null;

  const maxAtt = DAILY_MODE_ATTEMPTS[mode];
  const guesses = rec.guesses
    .filter((g): g is string => typeof g === "string" && g.length === 5)
    .slice(0, maxAtt);
  const status: DailyStatus =
    rec.status === "won" || rec.status === "lost" ? rec.status : "playing";
  const ownerId = typeof rec.ownerId === "string" ? rec.ownerId : undefined;
  return { date, mode, words, guesses, status, ...(ownerId ? { ownerId } : {}) };
}

export function sanitizeDailyStore(raw: unknown): DailyStore {
  if (!raw || typeof raw !== "object" || !("records" in raw)) return { records: {} };
  const rawRecords = (raw as { records?: unknown }).records;
  if (!rawRecords || typeof rawRecords !== "object") return { records: {} };

  const records: Record<string, DailyRecord> = {};
  for (const [key, val] of Object.entries(rawRecords as Record<string, unknown>)) {
    const parsed = parseRawRecord(key, val);
    if (!parsed) continue;
    const normKey = dailyRecordKey(parsed.date, parsed.mode);
    const { ownerId: _ignored, ...clean } = parsed;
    records[normKey] = pickBetterRecord(records[normKey], clean) ?? clean;
  }
  return { records };
}

export function mergeDailyStores(a: DailyStore, b: DailyStore): DailyStore {
  const keys = new Set([...Object.keys(a.records), ...Object.keys(b.records)]);
  const merged: Record<string, DailyRecord> = {};
  for (const k of keys) {
    const best = pickBetterRecord(a.records[k], b.records[k]);
    if (best) merged[k] = best;
  }

  const sortedKeys = Object.keys(merged)
    .sort((x, y) => y.localeCompare(x))
    .slice(0, MAX_STORED_RECORDS);
  const pruned: Record<string, DailyRecord> = {};
  for (const k of sortedKeys) {
    const item = merged[k];
    if (item) pruned[k] = item;
  }
  return { records: pruned };
}

export function loadLocalDailyStore(userId: string): DailyStore {
  if (typeof window === "undefined") return { records: {} };
  try {
    const raw = window.localStorage.getItem(`${DAILY_STORAGE_PREFIX}${userId}`);
    return raw ? sanitizeDailyStore(JSON.parse(raw)) : { records: {} };
  } catch {
    return { records: {} };
  }
}

export function saveLocalDailyStore(userId: string, store: DailyStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${DAILY_STORAGE_PREFIX}${userId}`, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export async function persistUserDailyStore(userId: string, store: DailyStore): Promise<void> {
  saveLocalDailyStore(userId, store);
  await supabase.auth.updateUser({ data: { daily_challenge: store } });
}

function sameWords(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((w, i) => w === b[i]);
}

export function saveAnonDailyRecord(rec: DailyRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${ANON_DAILY_PREFIX}${rec.mode}`, JSON.stringify(rec));
  } catch {
    // Ignore storage errors
  }
}

export function loadAnonDailyRecord(dateKey: string, mode: Mode, words: string[]): DailyRecord {
  const empty: DailyRecord = { date: dateKey, mode, words, guesses: [], status: "playing" };
  if (typeof window === "undefined") return empty;
  try {
    const key = `${ANON_DAILY_PREFIX}${mode}`;
    let raw = window.localStorage.getItem(key);
    if (!raw && mode === "termo") {
      raw = window.localStorage.getItem(LEGACY_ANON_DAILY_KEY);
    }
    if (!raw) return empty;
    const parsed = parseRawRecord(dailyRecordKey(dateKey, mode), JSON.parse(raw));
    if (
      !parsed ||
      parsed.date !== dateKey ||
      parsed.mode !== mode ||
      !sameWords(parsed.words, words)
    ) {
      window.localStorage.removeItem(key);
      if (mode === "termo") window.localStorage.removeItem(LEGACY_ANON_DAILY_KEY);
      return empty;
    }
    return parsed;
  } catch {
    return empty;
  }
}

export function loadPendingDailyRecord(
  dateKey: string,
  mode: Mode,
  words: string[],
  userId?: string,
): DailyRecord | null {
  const rec = loadAnonDailyRecord(dateKey, mode, words);
  if (rec.guesses.length === 0) return null;
  if (rec.ownerId && userId && rec.ownerId !== userId) return null;
  return rec;
}

export function clearAnonDailyRecord(mode?: Mode): void {
  if (typeof window === "undefined") return;
  try {
    if (mode) {
      window.localStorage.removeItem(`${ANON_DAILY_PREFIX}${mode}`);
      if (mode === "termo") window.localStorage.removeItem(LEGACY_ANON_DAILY_KEY);
    } else {
      for (const m of DAILY_MODES) window.localStorage.removeItem(`${ANON_DAILY_PREFIX}${m}`);
      window.localStorage.removeItem(LEGACY_ANON_DAILY_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function saveDailyDraftLetters(dateKey: string, mode: Mode, letters: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${DAILY_DRAFT_PREFIX}${mode}`;
    if (!letters.some(Boolean)) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(
      key,
      JSON.stringify({ date: dateKey, letters: letters.slice(0, 5) }),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadDailyDraftLetters(dateKey: string, mode: Mode): string[] {
  const empty = ["", "", "", "", ""];
  if (typeof window === "undefined") return empty;
  try {
    const key = `${DAILY_DRAFT_PREFIX}${mode}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as { date?: unknown; letters?: unknown };
    if (parsed.date !== dateKey || !Array.isArray(parsed.letters)) {
      window.localStorage.removeItem(key);
      return empty;
    }
    const letters: unknown[] = parsed.letters;
    return Array.from({ length: 5 }, (_, i) => {
      const ch = letters[i];
      return typeof ch === "string" && /^[A-Z]$/.test(ch) ? ch : "";
    });
  } catch {
    return empty;
  }
}

export function clearDailyDraftLetters(mode?: Mode): void {
  if (typeof window === "undefined") return;
  try {
    if (mode) {
      window.localStorage.removeItem(`${DAILY_DRAFT_PREFIX}${mode}`);
    } else {
      for (const m of DAILY_MODES) window.localStorage.removeItem(`${DAILY_DRAFT_PREFIX}${m}`);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Promotes an anonymous in-session daily attempt into the authenticated user's store
 * if the account hasn't already completed today's challenge for that mode (or has less progress).
 */
export function mergePendingDailyIntoStore(
  store: DailyStore,
  pending: DailyRecord | null,
): { store: DailyStore; promoted: boolean } {
  if (!pending || pending.guesses.length === 0) return { store, promoted: false };
  const cleanPending: DailyRecord = {
    date: pending.date,
    mode: pending.mode,
    words: pending.words,
    guesses: pending.guesses,
    status: pending.status,
  };
  const key = dailyRecordKey(cleanPending.date, cleanPending.mode);
  const existing = store.records[key];
  if (!existing) {
    return { store: mergeDailyStores(store, { records: { [key]: cleanPending } }), promoted: true };
  }
  if (!sameWords(existing.words, cleanPending.words)) {
    return { store, promoted: false };
  }
  if (
    existing.status === "playing" &&
    (cleanPending.status !== "playing" || cleanPending.guesses.length > existing.guesses.length)
  ) {
    return { store: mergeDailyStores(store, { records: { [key]: cleanPending } }), promoted: true };
  }
  return { store, promoted: false };
}

/** Computes complete personal Daily Challenge statistics for one mode (`termo`, `dueto`, or `quarteto`). */
export function computeDailyStats(
  records: Record<string, DailyRecord>,
  todayKey: string,
  mode: Mode = "termo",
): DailyStats {
  const maxAttempts = DAILY_MODE_ATTEMPTS[mode];
  const completed = Object.values(records)
    .filter((r) => r.mode === mode && (r.status === "won" || r.status === "lost"))
    .sort((a, b) => a.date.localeCompare(b.date));

  const distribution = Array.from({ length: maxAttempts }, () => 0);
  let wins = 0;
  let winAttemptsSum = 0;
  let bestAttempts: number | null = null;
  let maxStreak = 0;
  let runningStreak = 0;
  let prevWonDay: number | null = null;

  for (const rec of completed) {
    const dayNum = dateKeyToDayNumber(rec.date);
    if (rec.status === "won") {
      wins++;
      const attempts = Math.min(maxAttempts, Math.max(1, rec.guesses.length));
      distribution[attempts - 1] = (distribution[attempts - 1] ?? 0) + 1;
      winAttemptsSum += attempts;
      if (bestAttempts === null || attempts < bestAttempts) bestAttempts = attempts;

      if (prevWonDay !== null && dayNum - prevWonDay === 1) {
        runningStreak++;
      } else {
        runningStreak = 1;
      }
      prevWonDay = dayNum;
      if (runningStreak > maxStreak) maxStreak = runningStreak;
    } else {
      runningStreak = 0;
      prevWonDay = null;
    }
  }

  const todayNum = dateKeyToDayNumber(todayKey);
  const latest = completed.at(-1);
  let currentStreak = 0;
  if (latest && latest.status === "won") {
    const latestNum = dateKeyToDayNumber(latest.date);
    if (todayNum - latestNum <= 1) {
      currentStreak = runningStreak;
    }
  }

  const totalGames = completed.length;
  const losses = totalGames - wins;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
  const avgAttempts = wins > 0 ? Number((winAttemptsSum / wins).toFixed(1)) : null;

  const recentHistory = [...completed]
    .reverse()
    .slice(0, 30)
    .map((r) => ({
      date: r.date,
      words: r.words,
      won: r.status === "won",
      attempts: r.guesses.length,
    }));

  return {
    mode,
    maxAttempts,
    totalGames,
    wins,
    losses,
    winRate,
    currentStreak,
    maxStreak,
    avgAttempts,
    bestAttempts,
    distribution,
    recentHistory,
  };
}

export type DailyModeProgress = {
  status: DailyStatus;
  attempts: number;
};

/** Returns today's saved progress per mode for the Home card without needing the full dictionary. */
export function getDailyModeProgress(
  dateKey: string,
  userId?: string,
  remoteRaw?: unknown,
): Record<Mode, DailyModeProgress | null> {
  const result: Record<Mode, DailyModeProgress | null> = {
    termo: null,
    dueto: null,
    quarteto: null,
  };
  if (typeof window === "undefined") return result;

  if (userId) {
    const store = mergeDailyStores(loadLocalDailyStore(userId), sanitizeDailyStore(remoteRaw));
    for (const m of DAILY_MODES) {
      const rec = store.records[dailyRecordKey(dateKey, m)];
      if (rec && (rec.status !== "playing" || rec.guesses.length > 0)) {
        result[m] = { status: rec.status, attempts: rec.guesses.length };
      }
    }
    return result;
  }

  for (const m of DAILY_MODES) {
    try {
      const key = `${ANON_DAILY_PREFIX}${m}`;
      let raw = window.localStorage.getItem(key);
      if (!raw && m === "termo") raw = window.localStorage.getItem(LEGACY_ANON_DAILY_KEY);
      if (!raw) continue;
      const parsed = parseRawRecord(dailyRecordKey(dateKey, m), JSON.parse(raw));
      if (
        parsed &&
        parsed.date === dateKey &&
        parsed.mode === m &&
        (parsed.status !== "playing" || parsed.guesses.length > 0)
      ) {
        result[m] = { status: parsed.status, attempts: parsed.guesses.length };
      }
    } catch {
      // Ignore invalid local entries
    }
  }
  return result;
}
