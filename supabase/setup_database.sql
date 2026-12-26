-- === drizzle/migrations/0000_migration.sql ===
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  points int not null default 0,
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select to authenticated using (true);
create policy "own nickname" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
revoke update on public.profiles from authenticated;
grant update (nickname) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'nickname'), ''), split_part(new.email, '@', 1)), 20));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.words (word text primary key, display text not null);
grant all on public.words to service_role;
alter table public.words enable row level security;

create table public.queue (
  user_id uuid primary key,
  mode text not null,
  joined_at timestamptz not null default now(),
  heartbeat timestamptz not null default now(),
  matched_room uuid
);
grant all on public.queue to service_role;
alter table public.queue enable row level security;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  mode text not null check (mode in ('termo','dueto','quarteto')),
  player1 uuid not null,
  player2 uuid,
  status text not null default 'setup' check (status in ('waiting','setup','playing','finished')),
  current_turn uuid,
  p1_ready boolean not null default false,
  p2_ready boolean not null default false,
  p1_solved int[] not null default '{}',
  p2_solved int[] not null default '{}',
  p1_words_display text[],
  p2_words_display text[],
  winner uuid,
  win_reason text,
  points_win int,
  points_loss int,
  p1_rematch boolean not null default false,
  p2_rematch boolean not null default false,
  rematch_room uuid,
  last_activity timestamptz not null default now(),
  created_at timestamptz not null default now()
);
grant select on public.rooms to authenticated;
grant all on public.rooms to service_role;
alter table public.rooms enable row level security;
create policy "participants read rooms" on public.rooms for select to authenticated using (auth.uid() = player1 or auth.uid() = player2);

create table public.secrets (
  room_id uuid not null,
  user_id uuid not null,
  words text[] not null,
  displays text[] not null,
  primary key (room_id, user_id)
);
grant select on public.secrets to authenticated;
grant all on public.secrets to service_role;
alter table public.secrets enable row level security;
create policy "own secrets" on public.secrets for select to authenticated using (auth.uid() = user_id);

create table public.guesses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  user_id uuid not null,
  turn_no int not null,
  guess text not null,
  feedback jsonb not null,
  solved_now jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (room_id, turn_no)
);
grant select on public.guesses to authenticated;
grant all on public.guesses to service_role;
alter table public.guesses enable row level security;
create policy "participants read guesses" on public.guesses for select to authenticated
  using (exists (select 1 from public.rooms r where r.id = room_id and (r.player1 = auth.uid() or r.player2 = auth.uid())));

create table public.match_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  room_id uuid not null,
  opponent_id uuid,
  mode text not null,
  result text not null,
  points_delta int not null,
  created_at timestamptz not null default now()
);
grant select on public.match_history to authenticated;
grant all on public.match_history to service_role;
alter table public.match_history enable row level security;
create policy "own history" on public.match_history for select to authenticated using (auth.uid() = user_id);

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.guesses;

-- helpers
create or replace function public.mode_size(m text) returns int language sql immutable as $$
  select case m when 'termo' then 1 when 'dueto' then 2 else 4 end $$;

create or replace function public.normalize_word(w text) returns text language sql immutable as $$
  select regexp_replace(upper(translate(coalesce(w,''), 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')), '[^A-Z]', '', 'g') $$;

create or replace function public.evaluate_guess(g text, s text) returns text[] language plpgsql immutable as $$
declare res text[] := array['a','a','a','a','a']; pool text[] := '{}'; i int; idx int;
begin
  for i in 1..5 loop
    if substr(g,i,1) = substr(s,i,1) then res[i] := 'c'; else pool := pool || substr(s,i,1); end if;
  end loop;
  for i in 1..5 loop
    if res[i] <> 'c' then
      idx := array_position(pool, substr(g,i,1));
      if idx is not null then res[i] := 'p'; pool := pool[1:idx-1] || pool[idx+1:]; end if;
    end if;
  end loop;
  return res;
end $$;

create or replace function public.check_word(w text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.words where word = public.normalize_word(w)) $$;

create or replace function public.finish_room(r_id uuid, winner_id uuid, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; loser uuid; pw int; pl int; s1 text[]; s2 text[];
begin
  select * into r from public.rooms where id = r_id for update;
  if r.status = 'finished' then return; end if;
  loser := case when winner_id = r.player1 then r.player2 else r.player1 end;
  pw := case r.mode when 'termo' then 10 when 'dueto' then 20 else 35 end;
  select greatest(-5, -points) into pl from public.profiles where id = loser;
  select displays into s1 from public.secrets where room_id = r_id and user_id = r.player1;
  select displays into s2 from public.secrets where room_id = r_id and user_id = r.player2;
  update public.rooms set status='finished', winner=winner_id, win_reason=reason, points_win=pw, points_loss=coalesce(pl,0),
    p1_words_display=s1, p2_words_display=s2, current_turn=null, last_activity=now() where id = r_id;
  update public.profiles set points = points + pw, wins = wins + 1 where id = winner_id;
  update public.profiles set points = points + coalesce(pl,0), losses = losses + 1 where id = loser;
  insert into public.match_history (user_id, room_id, opponent_id, mode, result, points_delta)
  values (winner_id, r_id, loser, r.mode, 'win', pw), (loser, r_id, winner_id, r.mode, 'loss', coalesce(pl,0));
end $$;
revoke execute on function public.finish_room(uuid, uuid, text) from public, anon, authenticated;

-- matchmaking
create or replace function public.matchmake(p_mode text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); q public.queue; other public.queue; new_id uuid;
begin
  if me is null then raise exception 'Faça login'; end if;
  if p_mode not in ('termo','dueto','quarteto') then raise exception 'Modo inválido'; end if;
  select * into q from public.queue where user_id = me for update;
  if found and q.matched_room is not null then
    delete from public.queue where user_id = me;
    return q.matched_room;
  end if;
  select * into other from public.queue
    where mode = p_mode and user_id <> me and matched_room is null and heartbeat > now() - interval '8 seconds'
    order by joined_at limit 1 for update skip locked;
  if found then
    insert into public.rooms (mode, player1, player2, status) values (p_mode, other.user_id, me, 'setup') returning id into new_id;
    update public.queue set matched_room = new_id where user_id = other.user_id;
    delete from public.queue where user_id = me;
    return new_id;
  end if;
  insert into public.queue (user_id, mode) values (me, p_mode)
    on conflict (user_id) do update set mode = excluded.mode, heartbeat = now(),
      joined_at = case when public.queue.mode = excluded.mode then public.queue.joined_at else now() end;
  return null;
end $$;

create or replace function public.leave_queue() returns void language sql security definer set search_path = '' as $$
  delete from public.queue where user_id = auth.uid() and matched_room is null $$;

create or replace function public.queue_count(p_mode text) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.queue where mode = p_mode and matched_room is null and heartbeat > now() - interval '8 seconds' $$;

create or replace function public.create_private_room(p_mode text) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  if p_mode not in ('termo','dueto','quarteto') then raise exception 'Modo inválido'; end if;
  loop
    c := upper(substr(md5(random()::text), 1, 6));
    exit when not exists (select 1 from public.rooms where code = c);
  end loop;
  insert into public.rooms (code, mode, player1, status) values (c, p_mode, auth.uid(), 'waiting');
  return c;
end $$;

create or replace function public.join_private_room(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.rooms;
begin
  if auth.uid() is null then raise exception 'Faça login'; end if;
  select * into r from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Código não encontrado'; end if;
  if r.player1 = auth.uid() or r.player2 = auth.uid() then return r.id; end if;
  if r.status <> 'waiting' then raise exception 'Esta sala já está cheia'; end if;
  update public.rooms set player2 = auth.uid(), status = 'setup', last_activity = now() where id = r.id;
  return r.id;
end $$;

create or replace function public.set_words(p_room uuid, p_words text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; me uuid := auth.uid(); n text[] := '{}'; d text[] := '{}'; w text; nw text; disp text;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or (me <> r.player1 and me is distinct from r.player2) then raise exception 'Sala inválida'; end if;
  if r.status <> 'setup' then raise exception 'A partida não está na fase de definição'; end if;
  if exists (select 1 from public.secrets where room_id = p_room and user_id = me) then raise exception 'Palavras já definidas'; end if;
  if coalesce(array_length(p_words,1),0) <> public.mode_size(r.mode) then raise exception 'Quantidade de palavras incorreta'; end if;
  foreach w in array p_words loop
    nw := public.normalize_word(w);
    if length(nw) <> 5 then raise exception 'Cada palavra precisa ter 5 letras'; end if;
    select display into disp from public.words where word = nw;
    if not found then raise exception 'A palavra % não existe no dicionário', nw; end if;
    if nw = any(n) then raise exception 'Use palavras diferentes'; end if;
    n := n || nw; d := d || disp;
  end loop;
  insert into public.secrets values (p_room, me, n, d);
  if me = r.player1 then r.p1_ready := true; else r.p2_ready := true; end if;
  update public.rooms set p1_ready = r.p1_ready, p2_ready = r.p2_ready, last_activity = now(),
    status = case when r.p1_ready and r.p2_ready then 'playing' else 'setup' end,
    current_turn = case when r.p1_ready and r.p2_ready then (case when random() < 0.5 then r.player1 else r.player2 end) else null end
  where id = p_room;
end $$;

create or replace function public.submit_guess(p_room uuid, p_guess text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; me uuid := auth.uid(); opp uuid; g text; sec public.secrets; solved int[]; fb jsonb := '[]'; sn jsonb := '{}'; i int; n int; tn int;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or (me <> r.player1 and me is distinct from r.player2) then raise exception 'Sala inválida'; end if;
  if r.status <> 'playing' then raise exception 'A partida não está em andamento'; end if;
  if r.current_turn is distinct from me then raise exception 'Não é a sua vez'; end if;
  g := public.normalize_word(p_guess);
  if length(g) <> 5 then raise exception 'A tentativa precisa ter 5 letras'; end if;
  if not exists (select 1 from public.words where word = g) then raise exception 'Palavra não está no dicionário'; end if;
  opp := case when me = r.player1 then r.player2 else r.player1 end;
  select * into sec from public.secrets where room_id = p_room and user_id = opp;
  solved := case when me = r.player1 then r.p1_solved else r.p2_solved end;
  n := public.mode_size(r.mode);
  for i in 1..n loop
    if i = any(solved) then fb := fb || 'null'::jsonb;
    else
      fb := fb || jsonb_build_array(to_jsonb(public.evaluate_guess(g, sec.words[i])));
      if g = sec.words[i] then solved := solved || i; sn := sn || jsonb_build_object(i::text, sec.displays[i]); end if;
    end if;
  end loop;
  select coalesce(max(turn_no),0)+1 into tn from public.guesses where room_id = p_room;
  insert into public.guesses (room_id, user_id, turn_no, guess, feedback, solved_now) values (p_room, me, tn, g, fb, sn);
  if me = r.player1 then update public.rooms set p1_solved = solved where id = p_room;
  else update public.rooms set p2_solved = solved where id = p_room; end if;
  if coalesce(array_length(solved,1),0) >= n then
    perform public.finish_room(p_room, me, 'solved');
  else
    update public.rooms set current_turn = opp, last_activity = now() where id = p_room;
  end if;
end $$;

create or replace function public.forfeit(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; me uuid := auth.uid();
begin
  select * into r from public.rooms where id = p_room;
  if not found or (me <> r.player1 and me is distinct from r.player2) then raise exception 'Sala inválida'; end if;
  if r.status = 'waiting' then delete from public.rooms where id = p_room; return; end if;
  if r.status = 'finished' then return; end if;
  perform public.finish_room(p_room, case when me = r.player1 then r.player2 else r.player1 end, 'forfeit');
end $$;

create or replace function public.claim_timeout(p_room uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; me uuid := auth.uid(); opp uuid; my_ready boolean; opp_ready boolean;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or (me <> r.player1 and me is distinct from r.player2) then raise exception 'Sala inválida'; end if;
  opp := case when me = r.player1 then r.player2 else r.player1 end;
  my_ready := case when me = r.player1 then r.p1_ready else r.p2_ready end;
  opp_ready := case when me = r.player1 then r.p2_ready else r.p1_ready end;
  if r.status = 'playing' and r.current_turn is not null and r.last_activity < now() - interval '60 seconds' then
    update public.rooms
    set current_turn = case when r.current_turn = r.player1 then r.player2 else r.player1 end,
        last_activity = now()
    where id = p_room;
    return true;
  end if;
  if r.status = 'setup' and my_ready and not opp_ready and r.last_activity < now() - interval '180 seconds' then
    perform public.finish_room(p_room, me, 'timeout'); return true;
  end if;
  return false;
end $$;

create or replace function public.request_rematch(p_room uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.rooms; me uuid := auth.uid(); new_id uuid;
begin
  select * into r from public.rooms where id = p_room for update;
  if not found or (me <> r.player1 and me is distinct from r.player2) then raise exception 'Sala inválida'; end if;
  if r.status <> 'finished' then raise exception 'A partida ainda não terminou'; end if;
  if r.rematch_room is not null then return r.rematch_room; end if;
  if me = r.player1 then r.p1_rematch := true; else r.p2_rematch := true; end if;
  if r.p1_rematch and r.p2_rematch then
    insert into public.rooms (mode, player1, player2, status) values (r.mode, r.player2, r.player1, 'setup') returning id into new_id;
  end if;
  update public.rooms set p1_rematch = r.p1_rematch, p2_rematch = r.p2_rematch, rematch_room = new_id where id = p_room;
  return new_id;
end $$;

revoke execute on function public.matchmake(text), public.leave_queue(), public.queue_count(text), public.create_private_room(text),
  public.join_private_room(text), public.set_words(uuid, text[]), public.submit_guess(uuid, text), public.forfeit(uuid),
  public.claim_timeout(uuid), public.request_rematch(uuid), public.check_word(text) from public, anon;
grant execute on function public.matchmake(text), public.leave_queue(), public.queue_count(text), public.create_private_room(text),
  public.join_private_room(text), public.set_words(uuid, text[]), public.submit_guess(uuid, text), public.forfeit(uuid),
  public.claim_timeout(uuid), public.request_rematch(uuid), public.check_word(text) to authenticated;

-- === drizzle/migrations/0001_restrict_profiles_read.sql ===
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

-- === drizzle/migrations/0002_public_leaderboard.sql ===
grant execute on function public.leaderboard(int) to anon;
