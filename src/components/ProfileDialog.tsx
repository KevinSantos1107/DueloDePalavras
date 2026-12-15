import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, KeyRound, Loader2, UserCog } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/game";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const AVATAR_COLORS = [
  { id: "emerald", label: "Esmeralda", bg: "bg-primary text-brand-dark" },
  { id: "forest", label: "Floresta", bg: "bg-brand-deep text-on-dark" },
  { id: "gold", label: "Dourado", bg: "bg-tile-present text-brand-dark" },
  { id: "bronze", label: "Bronze", bg: "bg-bronze text-on-dark" },
  { id: "slate", label: "Grafite", bg: "bg-brand-ink text-on-dark" },
] as const;

export function getAvatarColorClass(colorId: unknown): string {
  const found = AVATAR_COLORS.find((c) => c.id === colorId);
  return found ? found.bg : AVATAR_COLORS[0].bg;
}

export function ProfileDialog({
  open,
  onOpenChange,
  currentNickname,
  points,
  wins,
  losses,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentNickname: string;
  points: number;
  wins: number;
  losses: number;
}) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const user = session?.user;
  const userId = user?.id;
  const metaColor = user?.user_metadata?.["avatar_color"];

  const [nickname, setNickname] = useState(currentNickname);
  const [avatarColor, setAvatarColor] = useState<string>(typeof metaColor === "string" ? metaColor : "emerald");
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setNickname(currentNickname);
      setAvatarColor(typeof metaColor === "string" ? metaColor : "emerald");
      setNewPassword("");
      setConfirmPassword("");
      setShowPassword(false);
    }
  }, [open, currentNickname, metaColor]);

  const trimmed = nickname.trim();
  const initial = (trimmed || currentNickname || "?").slice(0, 1).toUpperCase();
  const activeColorClass = getAvatarColorClass(avatarColor);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    if (trimmed.length < 2 || trimmed.length > 20) {
      toast.error("O nome de usuário deve ter entre 2 e 20 caracteres.");
      return;
    }

    if (showPassword && newPassword) {
      if (newPassword.length < 6) {
        toast.error("A nova senha deve ter pelo menos 6 caracteres.");
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error("As senhas não conferem.");
        return;
      }
    }

    setBusy(true);
    try {
      if (trimmed !== currentNickname) {
        const { error: profileErr } = await supabase
          .from("profiles")
          .update({ nickname: trimmed })
          .eq("id", userId);
        if (profileErr) {
          if (profileErr.code === "23505") {
            toast.error("Esse nome de usuário já está em uso. Escolha outro.");
            return;
          }
          throw profileErr;
        }
      }

      const authPayload: { data: Record<string, unknown>; password?: string } = {
        data: { nickname: trimmed, avatar_color: avatarColor },
      };
      if (showPassword && newPassword) {
        authPayload.password = newPassword;
      }
      const { error: authErr } = await supabase.auth.updateUser(authPayload);
      if (authErr) throw authErr;

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile", userId] }),
        qc.invalidateQueries({ queryKey: ["leaderboard"] }),
        qc.invalidateQueries({ queryKey: ["players"] }),
      ]);

      toast.success("Perfil atualizado!");
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center gap-2 pr-6 text-lg sm:text-xl">
          <UserCog className="h-5 w-5 shrink-0 text-brand-deep" /> Editar perfil
        </DialogTitle>
        <DialogDescription className="text-xs sm:text-sm">
          Personalize seu nome de usuário, cor do avatar e senha da conta.
        </DialogDescription>

        <form onSubmit={(e) => void save(e)} className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border bg-secondary/40 p-3">
            <span
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-extrabold shadow-xs transition-colors",
                activeColorClass,
              )}
            >
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{trimmed || "Jogador"}</p>
              {user?.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
              <p className="text-xs font-medium text-brand-deep">
                {points} pts · {wins}V / {losses}D
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-nickname">Nome de usuário</Label>
            <Input
              id="profile-nickname"
              required
              minLength={2}
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Seu apelido no ranking e salas"
            />
            <p className="text-[11px] text-muted-foreground">Entre 2 e 20 caracteres. Visível no ranking e nas partidas.</p>
          </div>

          <div className="space-y-2">
            <Label>Cor do avatar</Label>
            <div className="flex flex-wrap items-center gap-2">
              {AVATAR_COLORS.map((c) => {
                const selected = avatarColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    aria-pressed={selected}
                    onClick={() => setAvatarColor(c.id)}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border-2 transition active:scale-95",
                      c.bg,
                      selected ? "border-foreground ring-2 ring-primary/40" : "border-transparent opacity-80 hover:opacity-100",
                    )}
                  >
                    {selected && <Check className="h-4 w-4" strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t pt-3">
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-brand-deep hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {showPassword ? "Cancelar alteração de senha" : "Alterar senha da conta"}
            </button>

            {showPassword && (
              <div className="mt-3 space-y-3 rounded-xl border bg-secondary/30 p-3">
                <div className="space-y-1">
                  <Label htmlFor="profile-new-password" className="text-xs">
                    Nova senha
                  </Label>
                  <Input
                    id="profile-new-password"
                    type="password"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="profile-confirm-password" className="text-xs">
                    Confirmar nova senha
                  </Label>
                  <Input
                    id="profile-confirm-password"
                    type="password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a nova senha"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar alterações
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
