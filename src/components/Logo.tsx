import { Crown } from "lucide-react";

export function Logo() {
  return (
    <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-brand-dark">
        <Crown className="h-4.5 w-4.5" />
      </span>
      <span className="text-on-dark">
        LETRA<span className="text-brand-vivid"> DUEL</span>
      </span>
    </span>
  );
}
