import { createFileRoute, Link } from "@tanstack/react-router";
import { Bot, CalendarDays, Swords } from "lucide-react";
import { PublicShell } from "@/components/AppShell";
import { Tile } from "@/components/game/Tile";
import { Button } from "@/components/ui/button";
import { MODES, type Mode } from "@/lib/game";

export const Route = createFileRoute("/como-jogar")({
  head: () => ({
    meta: [
      { title: "Como jogar — LETRA DUEL" },
      {
        name: "description",
        content:
          "Aprenda as regras do LETRA DUEL: Desafio Diário, Duelo Online, Modo Solo, cores das letras e pontuação.",
      },
      { property: "og:title", content: "Como jogar — LETRA DUEL" },
      {
        property: "og:description",
        content:
          "Aprenda as regras do LETRA DUEL: Desafio Diário, Duelo Online, Modo Solo, cores das letras e pontuação.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/og-cover.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "/og-cover.jpg" },
    ],
  }),
  component: HowTo,
});

const STEPS = [
  [
    "Escolha como quer jogar",
    "Encare o Desafio Diário, enfrente alguém no Duelo Online (1 vs 1) ou treine no Modo Solo contra a IA.",
  ],
  [
    "Defina sua palavra (nos duelos)",
    "No Duelo Online e no Solo, escolha sua(s) palavra(s) de 5 letras em segredo. O adversário nunca vê.",
  ],
  [
    "Descubra antes do adversário",
    "Cada um faz uma tentativa por vez. No Desafio Diário, você tem um limite de tentativas por nível.",
  ],
];

const EXPERIENCES = [
  {
    icon: CalendarDays,
    title: "Desafio Diário",
    badge: "Renova às 00h",
    description:
      "As mesmas palavras do dia para todos os jogadores em Termo, Dueto e Quarteto, com sequência e estatísticas próprias por modo.",
    to: "/desafio-diario" as const,
    cta: "Jogar Desafio Diário",
  },
  {
    icon: Swords,
    title: "Duelo Online (1 vs 1)",
    badge: "Vale pontos",
    description:
      "Entre na fila automática ou crie uma sala privada com código para desafiar um amigo em tempo real.",
    to: "/" as const,
    cta: "Ir para o Duelo Online",
  },
  {
    icon: Bot,
    title: "Treinar Solo (vs IA)",
    badge: "Sem ranking",
    description:
      "Pratique contra a Inteligência Artificial no nível Fácil, Normal ou Difícil sem arriscar sua pontuação.",
    to: "/solo" as const,
    cta: "Treinar agora",
  },
];

function HowTo() {
  return (
    <PublicShell>
      <main className="mx-auto max-w-4xl space-y-12 px-4 py-10 sm:space-y-14 sm:py-12">
        <section>
          <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">Como jogar</h1>
          <p className="mt-2 text-[15px] text-muted-foreground">
            Em poucos minutos você está pronto para o primeiro duelo.
          </p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border bg-card p-5 shadow-card">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-bold text-brand-dark">
                  {i + 1}
                </span>
                <h2 className="mt-3 text-lg font-semibold">{t}</h2>
                <p className="mt-1 text-pretty text-sm text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Formas de jogar</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {EXPERIENCES.map((exp) => {
              const Icon = exp.icon;
              return (
                <div
                  key={exp.title}
                  className="flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-card"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-brand-dark">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-deep">
                        {exp.badge}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-semibold">{exp.title}</h3>
                    <p className="mt-1 text-pretty text-sm text-muted-foreground">
                      {exp.description}
                    </p>
                  </div>
                  <Link
                    to={exp.to}
                    className="mt-4 inline-flex text-sm font-semibold text-brand-deep hover:underline"
                  >
                    {exp.cta} →
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Cores das letras</h2>
          <div className="mt-5 space-y-4 rounded-2xl border bg-card p-5">
            <Example
              word="CARRO"
              marks={["c", undefined, undefined, undefined, undefined]}
              text="Verde: a letra C está na posição certa."
            />
            <Example
              word="PRATO"
              marks={[undefined, undefined, "p", undefined, undefined]}
              text="Amarelo: a letra A existe, mas em outra posição."
            />
            <Example
              word="LIVRO"
              marks={[undefined, undefined, "a", undefined, undefined]}
              text="Cinza: a letra V não existe na palavra."
            />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Dica: clique em qualquer quadrado para digitar naquela posição. As palavras são escritas
            sem acento.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Níveis e pontuação no Duelo Online</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <div key={m} className="rounded-2xl border bg-card p-5">
                <h3 className="text-lg font-semibold">{MODES[m].name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{MODES[m].description}</p>
                <p className="mt-3 text-sm font-semibold text-brand-deep">
                  +{MODES[m].points} pontos por vitória
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Derrota no Duelo Online tira 5 pontos. Se o adversário ficar 90 segundos parado na vez
            dele, você pode pedir a vitória por W.O.
          </p>
        </section>

        <div className="flex justify-center gap-3">
          <Button size="lg" asChild>
            <Link to="/desafio-diario">Jogar Desafio Diário</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/">Voltar ao início</Link>
          </Button>
        </div>
      </main>
    </PublicShell>
  );
}

function Example({
  word,
  marks,
  text,
}: {
  word: string;
  marks: ("c" | "p" | "a" | undefined)[];
  text: string;
}) {
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex gap-1">
        {Array.from(word).map((l, i) => (
          <Tile key={i} letter={l} size="sm" mark={marks[i]} />
        ))}
      </div>
      <p className="text-sm">{text}</p>
    </div>
  );
}
