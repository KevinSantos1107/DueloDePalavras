import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut, Menu, Trophy, User, UserCog } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthScreen } from "./AuthScreen";
import { Logo } from "./Logo";
import { ProfileDialog, getAvatarColorClass } from "./ProfileDialog";
import { POST_AUTH_RETURN_KEY } from "@/lib/dailyChallenge";

export function useProfile(id: string | undefined) {
  return useQuery({
    queryKey: ["profile", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id ?? "")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Counts players online through a shared presence room. */
export function useOnlineCount(userId: string | undefined) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!userId) return;
    const ch = supabase.channel("lobby-presence", { config: { presence: { key: userId } } });
    ch.on("presence", { event: "sync" }, () =>
      setCount(Object.keys(ch.presenceState()).length),
    ).subscribe((s) => {
      if (s === "SUBSCRIBED") void ch.track({ at: Date.now() });
    });
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [userId]);
  return count;
}

const NAV = [
  { to: "/", label: "Início" },
  { to: "/desafio-diario", label: "Desafio diário" },
  { to: "/solo", label: "Treinar Solo" },
  { to: "/ranking", label: "Ranking" },
  { to: "/como-jogar", label: "Como jogar" },
] as const;

export function SiteHeader() {
  const { session, loading } = useAuth();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const [profileOpen, setProfileOpen] = useState(false);
  const initial = (profile?.nickname ?? "?").slice(0, 1).toUpperCase();
  const avatarClass = getAvatarColorClass(session?.user.user_metadata?.["avatar_color"]);

  return (
    <header className="sticky top-0 z-40 border-b border-brand-deep bg-brand-dark/95 backdrop-blur">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:h-16 md:grid-cols-[1fr_auto_1fr]">
        <Link to="/" aria-label="LETRA DUEL — início" className="min-w-0">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: true }}
              className="rounded-lg px-3 py-2 text-[15px] font-semibold text-brand-gray transition hover:bg-brand-deep hover:text-on-dark data-[status=active]:text-brand-vivid"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Menu"
              className="rounded-lg p-2 text-on-dark transition hover:bg-brand-deep active:scale-95 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {NAV.map((n) => (
                <DropdownMenuItem key={n.to} asChild>
                  <Link
                    to={n.to}
                    activeOptions={{ exact: true }}
                    className="w-full cursor-pointer data-[status=active]:bg-primary/20 data-[status=active]:font-bold data-[status=active]:text-foreground"
                  >
                    {n.label}
                  </Link>
                </DropdownMenuItem>
              ))}
              {!loading && !userId && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link
                      to="/entrar"
                      className="w-full cursor-pointer font-semibold text-primary-foreground"
                    >
                      <User className="h-4 w-4" /> Entrar / Criar conta
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {loading ? null : userId ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Menu do perfil"
                  className="flex items-center gap-2 rounded-full bg-brand-deep py-1 pl-1 pr-3 text-on-dark transition hover:brightness-110 active:scale-95"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${avatarClass}`}
                  >
                    {initial}
                  </span>
                  <span className="hidden max-w-28 truncate text-sm font-semibold sm:inline">
                    {profile?.nickname}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <p className="truncate">{profile?.nickname}</p>
                    <p className="text-xs font-normal text-muted-foreground">
                      {profile?.points ?? 0} pts · {profile?.wins ?? 0}V / {profile?.losses ?? 0}D
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                    <UserCog className="h-4 w-4" /> Editar perfil
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/ranking">
                      <Trophy className="h-4 w-4" /> Ranking e histórico
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void supabase.auth.signOut()}>
                    <LogOut className="h-4 w-4" /> Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <ProfileDialog
                open={profileOpen}
                onOpenChange={setProfileOpen}
                currentNickname={profile?.nickname ?? ""}
                points={profile?.points ?? 0}
                wins={profile?.wins ?? 0}
                losses={profile?.losses ?? 0}
              />
            </>
          ) : (
            <>
              <span className="hidden items-center gap-1.5 text-sm text-brand-gray lg:flex">
                <User className="h-4 w-4" /> Visitante
              </span>
              <Link
                to="/entrar"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    window.location.pathname === "/desafio-diario"
                  ) {
                    window.sessionStorage.setItem(POST_AUTH_RETURN_KEY, "/desafio-diario");
                  }
                }}
                className="rounded-xl bg-primary px-4 py-2 text-[15px] font-semibold text-brand-dark transition hover:bg-brand-vivid active:scale-95"
              >
                Entrar
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-border/80 bg-card/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground sm:flex-row">
        <div className="flex items-center gap-2 text-center sm:text-left">
          <span className="font-bold tracking-tight text-foreground">LETRA DUEL</span>
          <span>·</span>
          <span>Duelo de palavras em português</span>
        </div>
        <nav
          aria-label="Links do rodapé"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
        >
          <Link to="/desafio-diario" className="transition hover:text-foreground">
            Desafio diário
          </Link>
          <Link to="/solo" className="transition hover:text-foreground">
            Treinar Solo
          </Link>
          <Link to="/ranking" className="transition hover:text-foreground">
            Ranking
          </Link>
          <Link to="/como-jogar" className="transition hover:text-foreground">
            Como jogar
          </Link>
          <Link to="/privacidade" className="transition hover:text-foreground">
            Privacidade
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicShell({
  children,
  hideFooter,
}: {
  children: ReactNode;
  hideFooter?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      {!hideFooter && <SiteFooter />}
    </div>
  );
}

/** Pages that need a signed-in player. */
export function AppShell({
  children,
  fullHeight,
}: {
  children: (userId: string) => ReactNode;
  fullHeight?: boolean;
}) {
  const { session, loading } = useAuth();
  const userId = session?.user.id;
  return (
    <PublicShell hideFooter={!!fullHeight}>
      {loading ? (
        <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">
          Carregando…
        </div>
      ) : !userId ? (
        <AuthScreen />
      ) : fullHeight ? (
        <main className="mx-auto max-w-6xl">{children(userId)}</main>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-8">{children(userId)}</main>
      )}
    </PublicShell>
  );
}
