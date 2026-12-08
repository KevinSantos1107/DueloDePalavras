import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/AppShell";
import { Tile } from "@/components/game/Tile";
import { Button } from "@/components/ui/button";
import { MODES, type Mode } from "@/lib/game";

export const Route = createFileRoute("/como-jogar")({
  head: () => ({
    meta: [
      { title: "Como jogar — LETRA DUEL" },
      { name: "description", content: "Aprenda as regras do LETRA DUEL: modos, turnos, cores das letras e pontuação." },
      { property: "og:title", content: "Como jogar — LETRA DUEL" },
      { property: "og:description", content: "Aprenda as regras do LETRA DUEL: modos, turnos, cores das letras e pontuação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HowTo,
});

const STEPS = [
  ["Escolha seu modo", "Termo, Dueto ou Quarteto. Entre na fila para enfrentar alguém ou convide um amigo por link."],
  ["Defina sua palavra secreta", "Escolha em segredo sua(s) palavra(s) de 5 letras. O adversário nunca vê."],
  ["Descubra a palavra do adversário antes dele", "Cada um faz uma tentativa por vez, sem limite. Quem resolver tudo primeiro vence."],
];

function HowTo() {
  return (
    <PublicShell>
      <main className="mx-auto max-w-4xl space-y-14 px-4 py-12">
        <section>
          <h1 className="text-4xl font-bold tracking-tight">Como jogar</h1>
          <p className="mt-2 text-[15px] text-muted-foreground">Em poucos minutos você está pronto para o primeiro duelo.</p>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border bg-card p-5 shadow-card">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-bold text-brand-dark">{i + 1}</span>
                <h2 className="mt-3 text-lg font-semibold">{t}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Cores das letras</h2>
          <div className="mt-5 space-y-4 rounded-2xl border bg-card p-5">
            <Example word="CARRO" marks={["c", undefined, undefined, undefined, undefined]} text="Verde: a letra C está na posição certa." />
            <Example word="PRATO" marks={[undefined, undefined, "p", undefined, undefined]} text="Amarelo: a letra A existe, mas em outra posição." />
            <Example word="LIVRO" marks={[undefined, undefined, "a", undefined, undefined]} text="Cinza: a letra V não existe na palavra." />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Dica: clique em qualquer quadrado para digitar naquela posição. As palavras são escritas sem acento.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold">Modos de jogo</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {(Object.keys(MODES) as Mode[]).map((m) => (
              <div key={m} className="rounded-2xl border bg-card p-5">
                <h3 className="text-lg font-semibold">{MODES[m].name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{MODES[m].description}</p>
                <p className="mt-3 text-sm font-semibold text-brand-deep">+{MODES[m].points} pontos por vitória</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Derrota tira 5 pontos. Se o adversário ficar 90 segundos parado na vez dele, você pode pedir a vitória por W.O.
          </p>
        </section>

        <div className="flex justify-center">
          <Button size="lg" asChild>
            <Link to="/">Começar a jogar</Link>
          </Button>
        </div>
      </main>
    </PublicShell>
  );
}

function Example({ word, marks, text }: { word: string; marks: ("c" | "p" | "a" | undefined)[]; text: string }) {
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
