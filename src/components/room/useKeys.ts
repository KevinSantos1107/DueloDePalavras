import { useEffect, useRef } from "react";

/** Physical keyboard → same keys as the virtual one. */
export function usePhysicalKeys(onKey: (k: string) => void, enabled = true) {
  const ref = useRef(onKey);
  ref.current = onKey;
  useEffect(() => {
    if (!enabled) return;
    function h(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (k === "Enter" || k === "Backspace" || k === "ArrowLeft" || k === "ArrowRight") {
        e.preventDefault();
        ref.current(k);
        return;
      }
      const letter = k.normalize("NFD").replace(/[^a-zA-Z]/g, "").toUpperCase();
      if (letter.length === 1) ref.current(letter);
    }
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [enabled]);
}
