import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — LETRA DUEL" },
      { name: "description", content: "Política de privacidade do jogo de palavras online LETRA DUEL." },
      { property: "og:title", content: "Política de Privacidade — LETRA DUEL" },
      { property: "og:description", content: "Política de privacidade do jogo de palavras online LETRA DUEL." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <PublicShell>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Política de Privacidade</h1>
        <p className="text-sm text-muted-foreground">Última atualização: dezembro de 2026</p>

        <section className="space-y-3 rounded-2xl border bg-card p-6 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">1. Dados coletados</h2>
          <p>
            Para permitir partidas online, ranking e histórico de duelos, coletamos apenas os dados necessários para
            autenticação e identificação da sua conta: endereço de e-mail, apelido escolhido e estatísticas de jogo
            (pontos, vitórias, derrotas e histórico de partidas).
          </p>

          <h2 className="pt-2 text-lg font-semibold text-foreground">2. Login com Google e E-mail</h2>
          <p>
            Quando você entra com sua conta Google ou com e-mail e senha, a autenticação é processada com segurança pelo
            Supabase Auth. Não vendemos nem compartilhamos seus dados pessoais com terceiros para fins publicitários.
          </p>

          <h2 className="pt-2 text-lg font-semibold text-foreground">3. Segurança e contato</h2>
          <p>
            Suas sessões e palavras secretas nas partidas são protegidas por regras de segurança no banco de dados (Row
            Level Security). Em caso de dúvidas ou solicitação de remoção de conta, entre em contato pelo e-mail de
            suporte informado na plataforma.
          </p>
        </section>

        <div>
          <Button variant="outline" asChild>
            <Link to="/">Voltar ao início</Link>
          </Button>
        </div>
      </main>
    </PublicShell>
  );
}
