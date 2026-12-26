import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { eraseLetter, normalizeWord, turnSecondsRemaining, typeLetter } from "@/lib/game";
import { evaluateGuess, pickAiGuess, pickAiSecrets } from "@/lib/soloAi";
import {
  clearAnonDailyRecord,
  clearDailyDraftLetters,
  computeDailyStats,
  dailyRecordKey,
  getDailyDateKey,
  getMsUntilMidnight,
  loadAnonDailyRecord,
  loadDailyDraftLetters,
  loadPendingDailyRecord,
  mergePendingDailyIntoStore,
  pickDailyWord,
  pickDailyWords,
  saveAnonDailyRecord,
  saveDailyDraftLetters,
} from "@/lib/dailyChallenge";
import type { Guess } from "@/components/room/useRoom";

describe("seleção de quadrado", () => {
  it("digita na posição escolhida e avança para o próximo vazio à direita", () => {
    const r = typeLetter(["", "", "", "", ""], 2, "A");
    expect(r.letters).toEqual(["", "", "A", "", ""]);
    expect(r.sel).toBe(3);
  });
  it("sem vazios à direita, volta para o primeiro vazio", () => {
    const r = typeLetter(["", "B", "C", "D", ""], 4, "E");
    expect(r.sel).toBe(0);
  });
  it("backspace apaga a posição selecionada, ou a anterior se estiver vazia", () => {
    expect(eraseLetter(["A", "B", "", "", ""], 1)).toEqual({
      letters: ["A", "", "", "", ""],
      sel: 1,
    });
    expect(eraseLetter(["A", "B", "", "", ""], 2)).toEqual({
      letters: ["A", "", "", "", ""],
      sel: 1,
    });
  });
  it("normaliza acentos", () => {
    expect(normalizeWord("águas")).toBe("AGUAS");
  });
});

describe("IA do modo solo", () => {
  const dictRaw = JSON.parse(
    readFileSync(resolve(process.cwd(), "public/pt-5-letters.json"), "utf8"),
  ) as string[];
  const dict = dictRaw.map((w) => normalizeWord(w)).filter((w) => w.length === 5);

  function simulateGame(secrets: string[]): string[] {
    const guesses: Guess[] = [];
    const solved = new Set<number>();
    for (let turn = 0; turn < 16 && solved.size < secrets.length; turn++) {
      const g = pickAiGuess(dict, guesses, secrets.length);
      const fb = secrets.map((sec, idx) => {
        if (solved.has(idx)) return null;
        if (g === sec) solved.add(idx);
        return evaluateGuess(g, sec);
      });
      guesses.push({
        id: `ai-${turn}`,
        user_id: "ai",
        turn_no: turn + 1,
        guess: g,
        feedback: fb,
        solved_now: {},
      });
    }
    return guesses.map((g) => g.guess);
  }

  it("nunca repete letras eliminadas (cinzas) em jogadas consecutivas no Termo", () => {
    const sampleSecrets = ["PEDRA", "CHUVA", "LIVRO", "NOITE", "BRISA", "CAMPO", "VENTO", "PRAIA"];
    for (const secret of sampleSecrets) {
      const guesses: Guess[] = [];
      const eliminated = new Set<string>();
      for (let turn = 0; turn < 10; turn++) {
        const g = pickAiGuess(dict, guesses, 1);
        const fb = evaluateGuess(g, secret);
        if (turn >= 2) {
          for (const ch of g) {
            expect(eliminated.has(ch)).toBe(false);
          }
        }
        // Only mark letters eliminated when all occurrences in the guess are absent.
        for (let i = 0; i < 5; i++) {
          const ch = g[i];
          if (!ch) continue;
          const hasPositive = Array.from(g).some((c, idx) => c === ch && fb[idx] !== "a");
          if (!hasPositive) eliminated.add(ch);
        }
        guesses.push({
          id: `ai-${turn}`,
          user_id: "ai",
          turn_no: turn + 1,
          guess: g,
          feedback: [fb],
          solved_now: {},
        });
        if (g === secret) break;
      }
      expect(guesses.at(-1)?.guess).toBe(secret);
    }
  });

  it("mantém equilíbrio humano (~3 a 7 tentativas em palavras comuns, resolve Dueto e Quarteto)", () => {
    const secrets = pickAiSecrets(dict, 6);
    const turns = secrets.map((s) => simulateGame([s]).length);
    const avg = turns.reduce((a, b) => a + b, 0) / turns.length;
    expect(avg).toBeGreaterThanOrEqual(2.5);
    expect(avg).toBeLessThanOrEqual(7.5);

    const dueto = simulateGame(pickAiSecrets(dict, 2));
    expect(dueto.length).toBeLessThanOrEqual(10);

    const quarteto = simulateGame(pickAiSecrets(dict, 4));
    expect(quarteto.length).toBeLessThanOrEqual(13);
  });
});

describe("Desafio diário", () => {
  const dictRaw = JSON.parse(
    readFileSync(resolve(process.cwd(), "public/pt-5-letters.json"), "utf8"),
  ) as string[];
  const dictSet = new Set(dictRaw.map((w) => normalizeWord(w)).filter((w) => w.length === 5));

  it("gera palavras determinísticas distintas por modo no mesmo dia e troca no dia seguinte", () => {
    const w1a = pickDailyWord("2026-12-11", dictSet);
    const w1b = pickDailyWord("2026-12-11", dictSet);
    const w2 = pickDailyWord("2026-12-12", dictSet);
    expect(w1a).toBe(w1b);
    expect(w1a).toHaveLength(5);
    expect(dictSet.has(w1a)).toBe(true);
    expect(w2).not.toBe(w1a);

    const dueto = pickDailyWords("2026-12-11", "dueto", dictSet);
    const quarteto = pickDailyWords("2026-12-11", "quarteto", dictSet);
    expect(dueto).toHaveLength(2);
    expect(quarteto).toHaveLength(4);
    expect(new Set([w1a, ...dueto, ...quarteto]).size).toBe(7);
  });

  it("formata data e calcula tempo restante até meia-noite em Brasília", () => {
    const sample = new Date("2026-12-11T15:00:00Z"); // 12:00:00 in America/Sao_Paulo (-03:00)
    expect(getDailyDateKey(sample)).toBe("2026-12-11");
    expect(getMsUntilMidnight(sample)).toBe(12 * 3600 * 1000);
  });

  it("calcula sequência, assertividade e histórico separados por modo", () => {
    const records = {
      [dailyRecordKey("2026-12-08", "termo")]: {
        date: "2026-12-08",
        mode: "termo" as const,
        words: ["TERMO"],
        guesses: ["A", "B", "C", "D"],
        status: "won" as const,
      },
      [dailyRecordKey("2026-12-09", "termo")]: {
        date: "2026-12-09",
        mode: "termo" as const,
        words: ["PEDRA"],
        guesses: ["A", "B", "C", "D", "E", "F"],
        status: "lost" as const,
      },
      [dailyRecordKey("2026-12-10", "termo")]: {
        date: "2026-12-10",
        mode: "termo" as const,
        words: ["CHUVA"],
        guesses: ["A", "B"],
        status: "won" as const,
      },
      [dailyRecordKey("2026-12-11", "termo")]: {
        date: "2026-12-11",
        mode: "termo" as const,
        words: ["LIVRO"],
        guesses: ["A", "B", "C"],
        status: "won" as const,
      },
      [dailyRecordKey("2026-12-11", "dueto")]: {
        date: "2026-12-11",
        mode: "dueto" as const,
        words: ["CORAL", "MUNDO"],
        guesses: ["A", "B", "C", "D", "E"],
        status: "won" as const,
      },
    };

    const termoStats = computeDailyStats(records, "2026-12-11", "termo");
    expect(termoStats.totalGames).toBe(4);
    expect(termoStats.wins).toBe(3);
    expect(termoStats.losses).toBe(1);
    expect(termoStats.winRate).toBe(75);
    expect(termoStats.currentStreak).toBe(2);
    expect(termoStats.maxStreak).toBe(2);
    expect(termoStats.bestAttempts).toBe(2);
    expect(termoStats.avgAttempts).toBe(3);
    expect(termoStats.distribution).toEqual([0, 1, 1, 1, 0, 0]);
    expect(termoStats.recentHistory[0]?.date).toBe("2026-12-11");

    const duetoStats = computeDailyStats(records, "2026-12-11", "dueto");
    expect(duetoStats.totalGames).toBe(1);
    expect(duetoStats.wins).toBe(1);
    expect(duetoStats.bestAttempts).toBe(5);
    expect(duetoStats.distribution).toHaveLength(7);

    const quartetoStats = computeDailyStats(records, "2026-12-11", "quarteto");
    expect(quartetoStats.totalGames).toBe(0);
    expect(quartetoStats.distribution).toHaveLength(9);
  });

  it("preserva e salva o jogo anônimo ao fazer login sem sobrescrever dia já concluído", () => {
    const anonWon = {
      date: "2026-12-11",
      mode: "termo" as const,
      words: ["TERMO"],
      guesses: ["AUDIO", "TERMO"],
      status: "won" as const,
    };
    const promoted = mergePendingDailyIntoStore({ records: {} }, anonWon);
    expect(promoted.promoted).toBe(true);
    expect(promoted.store.records[dailyRecordKey("2026-12-11", "termo")]?.guesses).toEqual([
      "AUDIO",
      "TERMO",
    ]);
    expect(promoted.store.records[dailyRecordKey("2026-12-11", "termo")]?.status).toBe("won");

    const alreadyDone = {
      records: {
        [dailyRecordKey("2026-12-11", "termo")]: {
          date: "2026-12-11",
          mode: "termo" as const,
          words: ["TERMO"],
          guesses: ["PEDRA", "CHUVA", "TERMO"],
          status: "won" as const,
        },
      },
    };
    const kept = mergePendingDailyIntoStore(alreadyDone, anonWon);
    expect(kept.promoted).toBe(false);
    expect(kept.store.records[dailyRecordKey("2026-12-11", "termo")]?.guesses).toHaveLength(3);
  });

  it("salva o estado anônimo no localStorage no mesmo dia e reseta quando muda a data", () => {
    clearAnonDailyRecord();
    saveAnonDailyRecord({
      date: "2026-12-11",
      mode: "dueto",
      words: ["TERMO", "AUDIO"],
      guesses: ["PEDRA", "CHUVA"],
      status: "playing",
    });

    const reloaded = loadAnonDailyRecord("2026-12-11", "dueto", ["TERMO", "AUDIO"]);
    expect(reloaded.guesses).toEqual(["PEDRA", "CHUVA"]);
    expect(loadPendingDailyRecord("2026-12-11", "dueto", ["TERMO", "AUDIO"])?.guesses).toEqual([
      "PEDRA",
      "CHUVA",
    ]);

    const nextDay = loadAnonDailyRecord("2026-12-12", "dueto", ["LIVRO", "NOITE"]);
    expect(nextDay.guesses).toEqual([]);
    expect(nextDay.status).toBe("playing");

    saveDailyDraftLetters("2026-12-11", "dueto", ["C", "A", "", "", ""]);
    expect(loadDailyDraftLetters("2026-12-11", "dueto")).toEqual(["C", "A", "", "", ""]);
    expect(loadDailyDraftLetters("2026-12-12", "dueto")).toEqual(["", "", "", "", ""]);

    saveAnonDailyRecord({
      date: "2026-12-11",
      mode: "termo",
      words: ["TERMO"],
      guesses: ["AUDIO"],
      status: "playing",
      ownerId: "u1",
    });
    expect(loadPendingDailyRecord("2026-12-11", "termo", ["TERMO"], "u1")?.guesses).toEqual([
      "AUDIO",
    ]);
    expect(loadPendingDailyRecord("2026-12-11", "termo", ["TERMO"], "u2")).toBeNull();

    clearDailyDraftLetters();
    clearAnonDailyRecord();
  });
});

describe("temporizador de turno (60s)", () => {
  it("calcula segundos restantes respeitando limites de 60s", () => {
    const start = "2026-12-26T12:00:00.000Z";
    const t0 = new Date(start).getTime();
    expect(turnSecondsRemaining(start, t0 - 5000)).toBe(60);
    expect(turnSecondsRemaining(start, t0 + 25000)).toBe(35);
    expect(turnSecondsRemaining(start, t0 + 60000)).toBe(0);
    expect(turnSecondsRemaining(start, t0 + 90000)).toBe(0);
  });
});
