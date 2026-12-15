import { Delete, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Mark } from "@/lib/game";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const color: Record<Mark, string> = { c: "bg-tile-correct", p: "bg-tile-present", a: "bg-tile-absent" };

export function Keyboard({
  marks,
  onKey,
  disabled,
  compact,
}: {
  marks: Map<string, (Mark | undefined)[]>;
  onKey: (k: string) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-xl flex-col select-none",
        compact ? "gap-1 sm:gap-1.5" : "gap-1.5",
        disabled && "opacity-60",
      )}
    >
      {ROWS.map((row, ri) => (
        <div key={row} className={cn("flex items-stretch", compact ? "gap-0.5 sm:gap-1" : "gap-1")}>
          {ri === 2 && <div className="flex-[0.9] sm:flex-[0.95]" aria-hidden="true" />}

          {Array.from(row).map((l) => {
            const m = marks.get(l);
            const all = m && m.every((x) => x === "a");
            return (
              <KeyBtn
                key={l}
                label={l}
                onClick={() => onKey(l)}
                disabled={disabled}
                dim={!!all}
                compact={compact}
                flexClass={ri === 0 ? "flex-1" : "flex-[0.95]"}
              >
                {m && !all && (
                  <span className="absolute inset-0 flex overflow-hidden rounded-[inherit]">
                    {m.map((x, i) => (
                      <span key={i} className={cn("flex-1", x ? color[x] : "bg-secondary")} />
                    ))}
                  </span>
                )}
                <span className={cn("relative z-10", m && !all && "text-brand-dark")}>{l}</span>
              </KeyBtn>
            );
          })}

          {ri === 1 && (
            <KeyBtn
              label="Apagar"
              onClick={() => onKey("Backspace")}
              disabled={disabled}
              compact={compact}
              action="backspace"
              flexClass="flex-[1.45]"
            >
              <Delete className={cn(compact ? "h-4 w-4 sm:h-5 sm:w-5" : "h-5 w-5")} strokeWidth={2.3} />
            </KeyBtn>
          )}

          {ri === 2 && (
            <KeyBtn
              label="Enter (enviar)"
              onClick={() => onKey("Enter")}
              disabled={disabled}
              compact={compact}
              action="enter"
              flexClass="flex-[2.4]"
            >
              <span className="flex items-center justify-center gap-1 tracking-wider">
                <span className={cn(compact ? "text-[10px] font-extrabold sm:text-xs" : "text-xs font-extrabold sm:text-sm")}>
                  ENTER
                </span>
                <CornerDownLeft className="hidden h-3.5 w-3.5 sm:inline" strokeWidth={2.5} />
              </span>
            </KeyBtn>
          )}
        </div>
      ))}
    </div>
  );
}

function KeyBtn({
  children,
  onClick,
  disabled,
  dim,
  action,
  compact,
  flexClass,
  label,
}: {
  action?: "backspace" | "enter";
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean | undefined;
  dim?: boolean;
  compact?: boolean | undefined;
  flexClass: string;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex min-w-0 items-center justify-center border font-bold shadow-xs transition active:scale-95 disabled:cursor-not-allowed",
        flexClass,
        compact
          ? "h-9 rounded-md text-xs [@media(min-height:680px)]:h-11 sm:h-12 sm:rounded-lg sm:text-base"
          : "h-11 rounded-lg text-sm sm:h-14 sm:text-base",
        action === "enter"
          ? "border-primary bg-primary text-brand-dark shadow-sm hover:bg-brand-vivid"
          : action === "backspace"
            ? "border-brand-dark bg-brand-dark text-on-dark shadow-sm hover:bg-brand-deep"
            : dim
              ? "border-brand-ink/40 bg-brand-ink/75 text-brand-gray/75 opacity-60"
              : "border-tile-border bg-card text-brand-dark hover:bg-secondary",
      )}
    >
      {children}
    </button>
  );
}
