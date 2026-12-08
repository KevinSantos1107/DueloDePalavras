import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Mark } from "@/lib/game";

export type Room = Tables<"rooms">;
export type Guess = {
  id: string;
  user_id: string;
  turn_no: number;
  guess: string;
  feedback: (Mark[] | null)[];
  solved_now: Record<string, string>;
};

function parseGuess(row: Tables<"guesses">): Guess {
  const fb = Array.isArray(row.feedback) ? row.feedback : [];
  const sn = row.solved_now && typeof row.solved_now === "object" && !Array.isArray(row.solved_now) ? row.solved_now : {};
  const solved: Record<string, string> = {};
  for (const [k, v] of Object.entries(sn)) if (typeof v === "string") solved[k] = v;
  return {
    id: row.id,
    user_id: row.user_id,
    turn_no: row.turn_no,
    guess: row.guess,
    feedback: fb.map((f) => (Array.isArray(f) ? (f.filter((x) => typeof x === "string") as Mark[]) : null)),
    solved_now: solved,
  };
}

export function useRoomData(roomId: string) {
  const qc = useQueryClient();
  const room = useQuery({
    queryKey: ["room", roomId],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("rooms").select("*").eq("id", roomId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const guesses = useQuery({
    queryKey: ["guesses", roomId],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from("guesses").select("*").eq("room_id", roomId).order("turn_no");
      if (error) throw error;
      return data.map(parseGuess);
    },
  });
  const secret = useQuery({
    queryKey: ["secret", roomId],
    queryFn: async () => {
      const { data, error } = await supabase.from("secrets").select("*").eq("room_id", roomId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const ids = [room.data?.player1, room.data?.player2].filter((x): x is string => !!x);
  const players = useQuery({
    queryKey: ["players", ...ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,nickname,points").in("id", ids);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`room-db-${roomId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => {
        void qc.invalidateQueries({ queryKey: ["room", roomId] });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "guesses", filter: `room_id=eq.${roomId}` }, () => {
        void qc.invalidateQueries({ queryKey: ["guesses", roomId] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc, roomId]);

  return { room, guesses, secret, players };
}

export type Typing = { letters: string[]; sel: number };

/** Live typing (broadcast, never stored as a guess) and presence for one room. */
export function useRoomChannel(roomId: string, userId: string) {
  const [oppTyping, setOppTyping] = useState<Typing | null>(null);
  const [oppOnline, setOppOnline] = useState(false);
  const chRef = useRef<RealtimeChannel | null>(null);
  const mine = useRef<Typing | null>(null);

  useEffect(() => {
    const ch = supabase.channel(`room-live-${roomId}`, {
      config: { presence: { key: userId }, broadcast: { self: false } },
    });
    chRef.current = ch;
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const p = payload as { user: string; letters: string[]; sel: number };
      if (p.user !== userId) setOppTyping({ letters: p.letters, sel: p.sel });
    })
      .on("presence", { event: "sync" }, () => {
        setOppOnline(Object.keys(ch.presenceState()).some((k) => k !== userId));
      })
      .on("presence", { event: "join" }, ({ key }) => {
        if (key !== userId && mine.current) {
          void ch.send({ type: "broadcast", event: "typing", payload: { user: userId, ...mine.current } });
        }
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") void ch.track({ at: Date.now() });
      });
    return () => {
      chRef.current = null;
      void supabase.removeChannel(ch);
    };
  }, [roomId, userId]);

  function sendTyping(t: Typing) {
    mine.current = t;
    void chRef.current?.send({ type: "broadcast", event: "typing", payload: { user: userId, ...t } });
  }

  return { oppTyping, setOppTyping, oppOnline, sendTyping };
}
