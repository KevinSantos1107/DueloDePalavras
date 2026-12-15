import { useState } from "react";
import { Lock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Tile } from "@/components/game/Tile";
import { Keyboard } from "@/components/game/Keyboard";
import { RevealWord } from "@/components/game/RevealWord";
import { Button } from "@/components/ui/button";
import { MODES, eraseLetter, errorMessage, isMode, typeLetter } from "@/lib/game";
import { usePhysicalKeys } from "./useKeys";
import type { Room } from "./useRoom";

const empty = () => ["", "", "", "", ""];

export function SetupWords({
  room,
  myWords,
  myReady,
  oppReady,
  oppName,
  onSaved,
}: {
  room: Room;
  myWords: string[] | undefined;
  myReady: boolean;
  oppReady: boolean;
  oppName: string;
  onSaved: () => void;
}) {
  const size = isMode(room.mode) ? MODES[room.mode].size : 1;
  const [words, setWords] = useState<string[][]>(() => Array.from({ length: size }, empty));
  const [active, setActive] = useState(0);
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);

  function onKey(k: string): void {
    if (myReady || busy) return;
    const cur = words[active] ?? empty();
    if (k === "Enter") return void confirm();
    if (k === "ArrowLeft") return setSel(Math.max(0, sel - 1));
    if (k === "ArrowRight") return setSel(Math.min(4, sel + 1));
    const r = k === "Backspace" ? eraseLetter(cur, sel) : typeLetter(cur, sel, k);
    setWords(words.map((w, i) => (i === active ? r.letters : w)));
    setSel(r.sel);
    if (k !== "Backspace" && r.letters.every(Boolean) && active < size - 1 && !(words[active + 1] ?? []).some(Boolean)) {
      setActive(active + 1);
      setSel(0);
    }
  }
  usePhysicalKeys(onKey, !myReady);

  async function confirm(): Promise<void> {
    const list = words.map((w) => w.join(""));
    if (list.some((w) => w.length !== 5)) { toast.error("Preencha os 5 quadrados de cada palavra."); return; }
    setBusy(true);
    const { error } = await supabase.rpc("set_words", { p_room: room.id, p_words: list });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    onSaved();
  }

  if (myReady) {
    return (
      <div className="mx-auto max-w-md space-y-6 py-10 text-center">
        <h2 className="text-2xl font-bold">Suas palavras estão definidas</h2>
        <div className="flex flex-col items-center gap-2">
          {(myWords ?? []).map((w, i) => (
            <RevealWord key={i} word={w} delay={i * 900} size="sm" />
          ))}
        </div>
        <p className="flex items-center justify-center gap-2 text-muted-foreground">
          {oppReady ? (
            "Começando…"
          ) : (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Aguardando {oppName} definir as palavras…
            </>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">
          Defina {size === 1 ? "sua palavra secreta" : `suas ${size} palavras secretas`}
        </h2>
        <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> Só você vê. {oppReady ? `${oppName} já confirmou.` : `${oppName} está escolhendo.`}
        </p>
      </div>
      <div className="flex flex-col items-center gap-2.5 sm:gap-3 [--tile-size:clamp(28px,13vw,56px)]">
        {words.map((w, wi) => (
          <div key={wi} className={"rounded-xl p-1.5 sm:p-2 " + (wi === active ? "bg-mine-soft" : "")}>
            <div className="flex gap-1 sm:gap-1.5">
              {w.map((l, i) => (
                <Tile
                  key={i}
                  letter={l}
                  size="fluid"
                  selected={wi === active && sel === i}
                  onClick={() => {
                    setActive(wi);
                    setSel(i);
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <Button className="mx-auto flex" size="lg" onClick={() => void confirm()} disabled={busy}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirmar
      </Button>
      <Keyboard marks={new Map()} onKey={onKey} disabled={busy} compact />
    </div>
  );
}
