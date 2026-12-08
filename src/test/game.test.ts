import { describe, expect, it } from "vitest";
import { eraseLetter, normalizeWord, typeLetter } from "@/lib/game";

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
    expect(eraseLetter(["A", "B", "", "", ""], 1)).toEqual({ letters: ["A", "", "", "", ""], sel: 1 });
    expect(eraseLetter(["A", "B", "", "", ""], 2)).toEqual({ letters: ["A", "", "", "", ""], sel: 1 });
  });
  it("normaliza acentos", () => {
    expect(normalizeWord("águas")).toBe("AGUAS");
  });
});
