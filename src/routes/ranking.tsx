import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Medal, Search, Trophy } from "lucide-react";
import { PublicShell, useProfile } from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { MODES, isMode } from "@/lib/game";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Ranking — LETRA DUEL" },
      { name: "description", content: "Os melhores jogadores do LETRA DUEL." },
      { property: "og:title", content: "Ranking — LETRA DUEL" },
      { property: "og:description", content: "Os melhores jogadores do LETRA DUEL." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-cover.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/og-cover.jpg" },
    ],
  }),
  component: Ranking,
});

function winRateLabel(wins: number, losses: number): string {
  const total = wins + losses;
  if (total === 0) return "—";
  return `${Math.round((wins / total) * 100)}%`;
}

function Ranking() {
  const { session } = useAuth();
  return (
    <PublicShell>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
        <Board userId={session?.user.id} />
      </main>
    </PublicShell>
  );
}

const PODIUM = [
  {
    icon: Crown,
    ring: "border-tile-present bg-tile-present/15",
    tint: "text-tile-present",
    label: "1º lugar",
  },
  {
    icon: Medal,
    ring: "border-brand-gray bg-brand-gray/15",
    tint: "text-brand-gray",
    label: "2º lugar",
  },
  { icon: Medal, ring: "border-bronze bg-bronze/15", tint: "text-bronze", label: "3º lugar" },
];

function Board({ userId }: { userId: string | undefined }) {
  const [search, setSearch] = useState("");
  const { data: myProfile } = useProfile(userId);

  const top = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("leaderboard", { p_limit: 50 });
      if (error) throw error;
      return data;
    },
  });
  const history = useQuery({
    queryKey: ["history", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("match_history")
        .select("*")
        .eq("user_id", userId ?? "")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data;
    },
  });

  const rows = useMemo(() => top.data ?? [], [top.data]);
  const myIndex = useMemo(
    () => (userId ? rows.findIndex((r) => r.id === userId) : -1),
    [rows, userId],
  );
  const normalizedSearch = search.trim().toLowerCase();
  const filteredRows = useMemo(
    () =>
      normalizedSearch
        ? rows
            .map((p, idx) => ({ ...p, rank: idx + 1 }))
            .filter((p) => p.nickname.toLowerCase().includes(normalizedSearch))
        : rows.map((p, idx) => ({ ...p, rank: idx + 1 })),
    [rows, normalizedSearch],
  );

  return (
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
      <section className="min-w-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
              Os melhores duelistas
            </h1>
            <p className="mt-1.5 text-[15px] text-muted-foreground">
              Confira quem está dominando o LETRA DUEL.
            </p>
          </div>
          {rows.length > 0 && (
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Buscar jogador no ranking"
                placeholder="Buscar jogador..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-h-10 bg-card pl-9"
              />
            </div>
          )}
        </div>

        {userId && myProfile && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-brand-soft/70 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={myProfile.nickname} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-foreground">
                  {myProfile.nickname} · {myIndex >= 0 ? `${myIndex + 1}º lugar` : "Fora do Top 50"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {myProfile.wins}V · {myProfile.losses}D ·{" "}
                  {winRateLabel(myProfile.wins, myProfile.losses)} de vitórias
                </p>
              </div>
            </div>
            <span className="rounded-xl bg-primary px-3 py-1.5 text-sm font-extrabold text-brand-dark">
              {myProfile.points} pts
            </span>
          </div>
        )}

        {rows.length > 0 && !normalizedSearch && (
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {rows.slice(0, 3).map((p, i) => {
              const pod = PODIUM[i];
              if (!pod) return null;
              const Icon = pod.icon;
              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col items-center rounded-[18px] border-2 p-5 text-center",
                    pod.ring,
                  )}
                >
                  <Icon className={cn("h-7 w-7", pod.tint)} aria-label={pod.label} />
                  <Avatar name={p.nickname} big />
                  <p className="mt-2 w-full truncate font-semibold">{p.nickname}</p>
                  <p className="text-2xl font-extrabold">
                    {p.points}{" "}
                    <span className="text-sm font-semibold text-muted-foreground">pts</span>
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {p.wins}V · {p.losses}D · {winRateLabel(p.wins, p.losses)}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 overflow-hidden rounded-[18px] border bg-card shadow-card">
          <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem_2.75rem_2.75rem_3.25rem] gap-2 border-b bg-secondary px-3 py-2.5 text-xs font-semibold text-muted-foreground sm:px-4 sm:text-[13px]">
            <span>#</span>
            <span>Jogador</span>
            <span className="text-right">Pts</span>
            <span className="text-right">V</span>
            <span className="text-right">D</span>
            <span className="text-right">Taxa</span>
          </div>
          <ol>
            {top.isLoading && (
              <li className="p-6 text-center text-sm text-muted-foreground">Carregando ranking…</li>
            )}
            {filteredRows.map((p) => (
              <li
                key={p.id}
                className={cn(
                  "grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem_2.75rem_2.75rem_3.25rem] items-center gap-2 border-b px-3 py-3 text-sm last:border-b-0 sm:px-4",
                  p.id === userId && "bg-mine-soft",
                )}
              >
                <span
                  className={cn(
                    "font-bold",
                    p.rank <= 3 ? PODIUM[p.rank - 1]?.tint : "text-muted-foreground",
                  )}
                >
                  {p.rank}
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={p.nickname} />
                  <span className="truncate font-medium">{p.nickname}</span>
                </span>
                <b className="text-right">{p.points}</b>
                <span className="text-right text-tile-correct">{p.wins}</span>
                <span className="text-right text-muted-foreground">{p.losses}</span>
                <span className="text-right text-xs font-semibold text-muted-foreground">
                  {winRateLabel(p.wins, p.losses)}
                </span>
              </li>
            ))}
            {!top.isLoading && rows.length === 0 && (
              <li className="flex flex-col items-center gap-2 p-10 text-center">
                <Trophy className="h-8 w-8 text-muted-foreground" />
                <p className="font-semibold">O ranking ainda está vazio</p>
                <p className="text-sm text-muted-foreground">Seja o primeiro a vencer um duelo!</p>
              </li>
            )}
            {!top.isLoading && rows.length > 0 && filteredRows.length === 0 && (
              <li className="p-8 text-center text-sm text-muted-foreground">
                Nenhum jogador encontrado para &ldquo;{search.trim()}&rdquo;.
              </li>
            )}
          </ol>
        </div>
        <p className="mt-3 text-[13px] text-muted-foreground">
          Vitória: Termo +10, Dueto +20, Quarteto +35. Derrota: −5.
        </p>
      </section>

      <section>
        <h2 className="text-2xl font-bold">Suas últimas partidas</h2>
        {!userId ? (
          <div className="mt-4 rounded-[18px] border bg-card p-6 text-center">
            <p className="font-semibold">Entre para ver seu histórico</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Suas vitórias e derrotas aparecem aqui.
            </p>
            <Link
              to="/entrar"
              className="mt-4 inline-block rounded-xl bg-primary px-4 py-2 text-[15px] font-semibold text-brand-dark hover:bg-brand-vivid"
            >
              Entrar
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {history.data?.map((h) => (
              <li
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-xl border bg-card px-4 py-3 text-sm"
              >
                <span>
                  <b className={h.result === "win" ? "text-tile-correct" : "text-opponent"}>
                    {h.result === "win" ? "Vitória" : "Derrota"}
                  </b>{" "}
                  · {isMode(h.mode) ? MODES[h.mode].name : h.mode}
                </span>
                <span className="text-muted-foreground">
                  {h.points_delta > 0 ? "+" : ""}
                  {h.points_delta} · {new Date(h.created_at).toLocaleDateString("pt-BR")}
                </span>
              </li>
            ))}
            {history.data?.length === 0 && (
              <li className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhuma partida no histórico ainda.
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  );
}

function Avatar({ name, big }: { name: string; big?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-brand-deep font-bold text-on-dark",
        big ? "mt-2 h-12 w-12 text-lg" : "h-7 w-7 text-xs",
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
