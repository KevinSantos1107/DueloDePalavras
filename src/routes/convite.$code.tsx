import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { errorMessage } from "@/lib/game";

export const Route = createFileRoute("/convite/$code")({
  head: () => ({
    meta: [
      { title: "Convite para duelo — LETRA DUEL" },
      { name: "description", content: "Você foi desafiado para um duelo de palavras." },
      { property: "og:title", content: "Convite para duelo — LETRA DUEL" },
      { property: "og:description", content: "Você foi desafiado para um duelo de palavras." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Invite,
});

function Invite() {
  const { code } = Route.useParams();
  return <AppShell>{() => <Joiner code={code} />}</AppShell>;
}

function Joiner({ code }: { code: string }) {
  const navigate = useNavigate();
  const [err, setErr] = useState("");
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    void supabase.rpc("join_private_room", { p_code: code }).then(({ data, error }) => {
      if (error || !data) setErr(errorMessage(error));
      else void navigate({ to: "/sala/$roomId", params: { roomId: data }, replace: true });
    });
  }, [code, navigate]);
  return (
    <div className="py-20 text-center">
      {err ? (
        <>
          <p className="font-semibold">{err}</p>
          <Link to="/" className="mt-4 inline-block underline">Voltar ao lobby</Link>
        </>
      ) : (
        <p className="text-muted-foreground">Entrando na sala {code}…</p>
      )}
    </div>
  );
}
