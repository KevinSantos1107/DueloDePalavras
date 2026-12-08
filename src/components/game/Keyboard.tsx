import { Delete, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Mark } from "@/lib/game";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const color: Record<Mark, string> = { c: "bg-tile-correct", p: "bg-tile-present", a: "bg-tile-absent" };

export function Keyboard({
  marks,
  onKey,
  disabled,
}: {
  marks: Map<string, (Mark | undefined)[]>;
  onKey: (k: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className={cn("mx-auto flex w-full max-w-xl flex-col gap-1.5", disabled && "opacity-60")}>
      {ROWS.map((row, ri) => (
        <div key={row} className="flex justify-center gap-1">
          {ri === 2 && (
            <KeyBtn label="Apagar" onClick={() => onKey("Backspace")} disabled={disabled} wide>
              <Delete className="h-5 w-5" />
            </KeyBtn>
          )}
          {Array.from(row).map((l) => {
            const m = marks.get(l);
            const all = m && m.every((x) => x === "a");
            return (
              <KeyBtn key={l} label={l} onClick={() => onKey(l)} disabled={disabled} dim={!!all}>
                {m && !all && (
                  <span className="absolute inset-0 flex overflow-hidden rounded-md">
                    {m.map((x, i) => (
                      <span key={i} className={cn("flex-1", x ? color[x] : "bg-brand-deep")} />
                    ))}
                  </span>
                )}
                <span className={cn("relative", m && !all && "text-brand-dark")}>{l}</span>
              </KeyBtn>
            );
          })}
          {ri === 2 && (
            <KeyBtn label="Enviar" onClick={() => onKey("Enter")} disabled={disabled} wide accent>
              <CornerDownLeft className="h-5 w-5" />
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
  wide,
  dim,
  accent,
  label,
}: {
  accent?: boolean;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean | undefined;
  wide?: boolean;
  dim?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex h-12 items-center justify-center rounded-lg bg-brand-deep text-sm font-bold text-on-dark shadow-xs transition hover:brightness-115 active:scale-95 active:brightness-90 disabled:cursor-not-allowed sm:h-14 sm:text-base",
        wide ? "min-w-12 px-2 sm:min-w-16" : "w-[8.5%] min-w-7 sm:w-10",
        dim && "bg-brand-ink text-brand-gray",
        accent && "bg-primary text-brand-dark hover:bg-brand-vivid",
      )}
    >
      {children}
    </button>
  );
}
