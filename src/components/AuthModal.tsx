import { Crown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthForm } from "./AuthScreen";

export function AuthModal({ open, onClose, reason }: { open: boolean; onClose: () => void; reason?: string }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl p-6">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-brand-dark shadow-glow">
            <Crown className="h-6 w-6" />
          </span>
          <DialogTitle className="mt-3 text-2xl font-bold">Pronto para o duelo?</DialogTitle>
          <DialogDescription className="mt-1 text-[15px]">
            {reason ?? "Entre ou crie sua conta gratuitamente para desafiar outros jogadores."}
          </DialogDescription>
        </div>
        <AuthForm />
      </DialogContent>
    </Dialog>
  );
}
