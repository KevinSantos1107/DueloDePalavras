import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { SetupWords } from "@/components/room/SetupWords";
import { Battle } from "@/components/room/Battle";
import { Result } from "@/components/room/Result";
import { useRoomChannel, useRoomData } from "@/components/room/useRoom";
import { MODES, isMode } from "@/lib/game";

export const Route = createFileRoute("/sala/$roomId")({
  head: () => ({
    meta: [
      { title: "Partida — LETRA DUEL" },
      { name: "description", content: "Duelo de palavras em andamento." },
      { property: "og:title", content: "Partida — LETRA DUEL" },
      { property: "og:description", content: "Duelo de palavras em andamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  return <AppShell fullHeight>{(uid) => <RoomView key={roomId} roomId={roomId} userId={uid} />}</AppShell>;
}

function RoomView({ roomId, userId }: { roomId: string; userId: string }) {
  const qc = useQueryClient();
  const { room, guesses, secret, players } = useRoomData(roomId);
  const live = useRoomChannel(roomId, userId);
  const r = room.data;
  const { setOppTyping } = live;
  const clearOppTyping = useCallback(() => setOppTyping(null), [setOppTyping]);

  // Hold the board briefly when a match finishes by solving so the final row flip animation completes.
  const prevStatusRef = useRef<string | undefined>(undefined);
  const [revealEndHold, setRevealEndHold] = useState(false);
  useEffect(() => {
    const status = r?.status;
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;
    if (prev === "playing" && status === "finished" && r?.win_reason === "solved") {
      setRevealEndHold(true);
      const t = setTimeout(() => setRevealEndHold(false), 1950);
      return () => clearTimeout(t);
    }
    if (status !== "finished") setRevealEndHold(false);
    return undefined;
  }, [r?.status, r?.win_reason]);

  if (room.isLoading) return <p className="py-20 text-center text-muted-foreground">Carregando sala…</p>;
  if (!r)
    return (
      <div className="py-20 text-center">
        <p className="font-semibold">Sala não encontrada.</p>
        <Link to="/" className="mt-3 inline-block underline">Voltar ao lobby</Link>
      </div>
    );

  const oppId = r.player1 === userId ? r.player2 : r.player1;
  const name = (id: string | null) => players.data?.find((p) => p.id === id)?.nickname ?? "Adversário";
  const amP1 = r.player1 === userId;
  const modeName = isMode(r.mode) ? MODES[r.mode].name : r.mode;

  if (r.status === "waiting")
    return (
      <div className="px-4 py-8">
        <WaitingInvite code={r.code ?? ""} roomId={r.id} modeName={modeName} />
      </div>
    );

  if (r.status === "setup")
    return (
      <div className="px-4 py-6 sm:py-8">
        <SetupWords
          room={r}
          myWords={secret.data?.displays}
          myReady={amP1 ? r.p1_ready : r.p2_ready}
          oppReady={amP1 ? r.p2_ready : r.p1_ready}
          oppName={name(oppId)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ["secret", roomId] });
            void qc.invalidateQueries({ queryKey: ["room", roomId] });
          }}
        />
      </div>
    );

  if (r.status === "playing" || revealEndHold)
    return (
      <Battle
        room={r}
        userId={userId}
        guesses={guesses.data ?? []}
        guessesLoaded={guesses.isFetched}
        oppName={name(oppId)}
        oppTyping={live.oppTyping}
        oppOnline={live.oppOnline}
        sendTyping={live.sendTyping}
        clearOppTyping={clearOppTyping}
      />
    );

  return (
    <div className="px-4 py-8">
      <Result room={r} userId={userId} guesses={guesses.data ?? []} myName={name(userId)} oppName={name(oppId)} />
    </div>
  );
}

function WaitingInvite({ code, roomId, modeName }: { code: string; roomId: string; modeName: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/convite/${code}` : "";
  async function cancel() {
    setBusy(true);
    await supabase.rpc("forfeit", { p_room: roomId });
    void navigate({ to: "/" });
  }
  return (
    <div className="mx-auto max-w-md space-y-5 py-10 text-center">
      <h1 className="text-2xl font-bold">Convide um amigo · {modeName}</h1>
      <p className="text-muted-foreground">Envie o link ou o código. A partida começa assim que ele entrar.</p>
      <p className="text-5xl font-extrabold tracking-[0.3em]">{code}</p>
      <div className="flex gap-2">
        <input readOnly value={link} aria-label="Link do convite" className="min-w-0 flex-1 rounded-md border bg-card px-3 text-sm" />
        <Button
          onClick={() => {
            void navigator.clipboard.writeText(link);
            toast.success("Link copiado!");
          }}
        >
          <Copy className="h-4 w-4" /> Copiar
        </Button>
      </div>
      <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Aguardando seu amigo…
      </p>
      <Button variant="ghost" disabled={busy} onClick={() => void cancel()}>
        Cancelar convite
      </Button>
    </div>
  );
}
