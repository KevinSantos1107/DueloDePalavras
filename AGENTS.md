<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## LETRA DUEL architecture
- All game rules (matchmaking, word validation, feedback, turns, scoring) live in Postgres SECURITY DEFINER RPCs; clients only read tables via RLS. Why: no client trust, anti-cheat.
- Secret words live in `public.secrets`, readable only by their owner; revealed words are copied to `rooms` only when the match finishes.
- Home, /entrar and /como-jogar are public (PublicShell); game pages use AppShell, which shows sign-in when signed out.
- Live typing uses Realtime broadcast + presence on `room-live-<roomId>`, never stored as guesses; official state syncs via postgres_changes on `rooms`/`guesses`.
- Dictionary is the `public.words` table (normalized word + accented display), loaded from the user's old project list.
