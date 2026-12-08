import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, Loader2, Users, WifiOff, X, Link2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MODES, errorMessage, type Mode } from "@/lib/game";
import { toast } from "sonner";

type Phase = "joining" | "searching" | "found" | "preparing" | "error" | "cancelled";

const STATUS: Record<Phase, string> = {
  joining: "Entrando na fila…",
  searching: "Procurando adversário…",
  found: "Adversário encontrado!",
  preparing: "Preparando partida…",
  error: "Erro de conexão",
  cancelled: "Busca cancelada",
};

export function MatchmakingModal({ mode, onClose }: { mode: Mode | null; onClose: () => void }) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("joining");
  const [seconds, setSeconds] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const [errMsg, setErrMsg] = useState("");
  const active = useRef(false);

  useEffect(() => {
    if (!mode) return;
    active.current = true;
    setPhase("joining");
    setSeconds(0);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);

    async function poll() {
      if (!active.current || !mode) return;
      const { data, error } = await supabase.rpc("matchmake", { p_mode: mode });
      if (!active.current) {
        void supabase.rpc("leave_queue");
        return;
      }
      if (error) {
        setErrMsg(errorMessage(error));
        setPhase("error");
        return;
      }
      if (data) {
        active.current = false;
        clearInterval(tick);
        setPhase("found");
        timer = setTimeout(() => {
          setPhase("preparing");
          timer = setTimeout(() => {
            onClose();
            void navigate({ to: "/sala/$roomId", params: { roomId: data } });
          }, 700);
        }, 1100);
        return;
      }
      setPhase("searching");
      const c = await supabase.rpc("queue_count", { p_mode: mode });
      if (typeof c.data === "number") setWaiting(Math.max(0, c.data - 1));
      timer = setTimeout(poll, 2000);
    }
    void poll();

    return () => {
      clearInterval(tick);
      if (timer) clearTimeout(timer);
      if (active.current) void supabase.rpc("leave_queue");
      active.current = false;
    };
  }, [mode, navigate, onClose]);

  async function cancel() {
    active.current = false;
    setPhase("cancelled");
    await supabase.rpc("leave_queue");
    setTimeout(onClose, 500);
  }

  async function invite(): Promise<void> {
    if (!mode) return;
    active.current = false;
    await supabase.rpc("leave_queue");
    const { data: code, error } = await supabase.rpc("create_private_room", { p_mode: mode });
    if (error || !code) { toast.error(errorMessage(error)); return; }
    const { data: room } = await supabase.from("rooms").select("id").eq("code", code).maybeSingle();
    onClose();
    if (room) void navigate({ to: "/sala/$roomId", params: { roomId: room.id } });
  }

  const info = mode ? MODES[mode] : null;
  const busy = phase === "joining" || phase === "searching";
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && void cancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="text-center text-2xl">{info?.name}</DialogTitle>
        <DialogDescription className="text-center">{info?.description}</DialogDescription>

        <div className="relative mx-auto my-4 flex h-32 w-32 items-center justify-center">
          {busy && (
            <>
              <span className="absolute inset-0 rounded-full bg-mine/30 animate-search-pulse" />
              <span className="absolute inset-0 rounded-full bg-mine/20 animate-search-pulse [animation-delay:0.9s]" />
            </>
          )}
          <span
            className={
              "relative flex h-20 w-20 items-center justify-center rounded-full text-on-dark transition-colors " +
              (phase === "found" || phase === "preparing"
                ? "bg-tile-correct"
                : phase === "error"
                  ? "bg-destructive"
                  : phase === "cancelled"
                    ? "bg-tile-absent"
                    : "bg-mine")
            }
          >
            {busy && <Loader2 className="h-8 w-8 animate-spin" />}
            {(phase === "found" || phase === "preparing") && <Check className="h-9 w-9 animate-in zoom-in" />}
            {phase === "error" && <WifiOff className="h-8 w-8" />}
            {phase === "cancelled" && <X className="h-8 w-8" />}
          </span>
        </div>

        <p className="text-center text-lg font-semibold" role="status">
          {STATUS[phase]}
        </p>
        {phase === "error" && <p className="text-center text-sm text-destructive">{errMsg}</p>}
        {busy && (
          <div className="flex justify-center gap-4 text-sm text-muted-foreground">
            <span>Tempo na fila: {mm}:{ss}</span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" /> {waiting} na fila
            </span>
          </div>
        )}
        {phase === "found" && <p className="text-center text-sm text-muted-foreground">Indo para a definição das palavras…</p>}

        <div className="mt-4 flex flex-col gap-2">
          {busy && (
            <>
              <Button variant="outline" onClick={() => void invite()}>
                <Link2 className="h-4 w-4" /> Convidar um amigo por link
              </Button>
              <Button variant="ghost" onClick={() => void cancel()}>
                Cancelar busca
              </Button>
            </>
          )}
          {phase === "error" && <Button onClick={onClose}>Voltar ao lobby</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
