drop policy "profiles readable" on public.profiles;
create policy "read own or opponent profiles" on public.profiles for select to authenticated
using (
  auth.uid() = id
  or exists (
    select 1 from public.rooms r
    where (r.player1 = auth.uid() and r.player2 = profiles.id)
       or (r.player2 = auth.uid() and r.player1 = profiles.id)
  )
);

create or replace function public.leaderboard(p_limit int default 20)
returns table (id uuid, nickname text, points int, wins int, losses int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, p.points, p.wins, p.losses
  from public.profiles p
  order by p.points desc, p.wins desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke execute on function public.leaderboard(int) from public, anon;
grant execute on function public.leaderboard(int) to authenticated;