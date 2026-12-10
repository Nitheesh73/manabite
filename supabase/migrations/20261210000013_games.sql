-- Group games (original, food-themed):
--   masala : Masala Match  - match the spice colour or the number, empty your hand first (2-6 players)
--   chili  : Chili Bomb    - draw from the pot, dodge the chili bombs with curd rice (2-5 players)
--   dash   : Dosa Dash     - roll the dice, race two dosas round the tawa (2-4 players)
-- Server-authoritative: decks, hands and dice live in private.game_secrets and change only through these RPCs.
-- Members of the group can read the public table state (whose turn, card counts, top card, tokens), never hands.

create table public.games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  kind text not null check (kind in ('masala', 'chili', 'dash')),
  created_by uuid references auth.users(id) on delete set null,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'done', 'cancelled')),
  players uuid[] not null default '{}',
  state jsonb not null default '{}'::jsonb,
  version integer not null default 0,
  winner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index games_group_recent on public.games (group_id, updated_at desc);

alter table public.games enable row level security;
create policy games_select on public.games for select to authenticated using (public.is_group_member(group_id));
revoke insert, update, delete, truncate on public.games from anon, authenticated;
revoke all on public.games from anon;
grant select on public.games to authenticated;

create table private.game_secrets (
  game_id uuid primary key references public.games(id) on delete cascade,
  deck jsonb not null default '[]'::jsonb,
  discard jsonb not null default '[]'::jsonb,
  hands jsonb not null default '{}'::jsonb
);
alter table private.game_secrets enable row level security;
revoke all on private.game_secrets from public, anon, authenticated;

-- ------------------------------------------------------------------ helpers (private, not callable by clients)

create or replace function private.g_shuffle(p jsonb) returns jsonb language sql volatile set search_path = '' as $$
  select coalesce(jsonb_agg(e order by random()), '[]'::jsonb) from jsonb_array_elements(p) e
$$;

-- Remove ONE occurrence of v from a jsonb text array (unchanged if absent).
create or replace function private.g_remove_one(p jsonb, v text) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(e) order by i), '[]'::jsonb)
  from jsonb_array_elements_text(p) with ordinality t(e, i)
  where i is distinct from (select min(i2) from jsonb_array_elements_text(p) with ordinality t2(e2, i2) where e2 = v)
$$;

create or replace function private.g_has(p jsonb, v text) returns boolean language sql immutable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements_text(coalesce(p, '[]'::jsonb)) e where e = v)
$$;

-- Next alive seat, p_steps alive seats away in direction p_dir.
create or replace function private.g_next(p_alive jsonb, p_from integer, p_dir integer, p_steps integer) returns integer
language plpgsql immutable set search_path = '' as $$
declare n integer := jsonb_array_length(p_alive); i integer := p_from; s integer := 0; guard integer := 0;
begin
  while s < p_steps and guard < n * (p_steps + 1) loop
    i := ((i + p_dir) % n + n) % n;
    guard := guard + 1;
    if (p_alive ->> i)::boolean then s := s + 1; end if;
  end loop;
  return i;
end $$;

create or replace function private.g_alive_count(p_alive jsonb) returns integer language sql immutable set search_path = '' as $$
  select count(*)::int from jsonb_array_elements_text(p_alive) e where e = 'true'
$$;

create or replace function private.g_first_alive(p_alive jsonb) returns integer language sql immutable set search_path = '' as $$
  select (min(i) - 1)::int from jsonb_array_elements_text(p_alive) with ordinality t(e, i) where e = 'true'
$$;

-- Persist the public state; card counts and pot size are derived from the secrets so they can never drift.
create or replace function private.g_save(p_game uuid, p_state jsonb, p_status text default null, p_winner uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_players uuid[]; v_sec private.game_secrets; v_counts jsonb;
begin
  select players into v_players from public.games where id = p_game;
  select * into v_sec from private.game_secrets where game_id = p_game;
  select coalesce(jsonb_agg(coalesce(jsonb_array_length(v_sec.hands -> (p::text)), 0) order by o), '[]'::jsonb)
    into v_counts from unnest(v_players) with ordinality u(p, o);
  update public.games set
    state = p_state || jsonb_build_object('counts', v_counts, 'deck', coalesce(jsonb_array_length(v_sec.deck), 0)),
    status = coalesce(p_status, status),
    winner_id = coalesce(p_winner, winner_id),
    version = version + 1,
    updated_at = now()
  where id = p_game;
end $$;

-- ------------------------------------------------------------------ Masala Match
-- Cards: colour R(tomato) Y(turmeric) G(mint) P(brinjal) + value 0-9, S skip, R reverse, D draw-two. Wild: W, W4.

create or replace function private.mm_color(c text) returns text language sql immutable set search_path = '' as $$
  select case when c in ('W', 'W4') then null else left(c, 1) end
$$;
create or replace function private.mm_value(c text) returns text language sql immutable set search_path = '' as $$
  select case when c in ('W', 'W4') then c else substr(c, 2) end
$$;
create or replace function private.mm_playable(c text, p_top text, p_color text) returns boolean language sql immutable set search_path = '' as $$
  select c in ('W', 'W4') or private.mm_color(c) = p_color or (p_top not in ('W', 'W4') and private.mm_value(c) = private.mm_value(p_top))
$$;

-- Draw p_n cards for p_uid, reshuffling the discard pile into the pot when it runs out. Returns the cards drawn.
create or replace function private.mm_draw(p_game uuid, p_uid uuid, p_n integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sec private.game_secrets; v_drawn jsonb := '[]'::jsonb; v_card jsonb; k integer;
begin
  select * into v_sec from private.game_secrets where game_id = p_game for update;
  for k in 1..p_n loop
    if jsonb_array_length(v_sec.deck) = 0 then
      if jsonb_array_length(v_sec.discard) = 0 then exit; end if;
      v_sec.deck := private.g_shuffle(v_sec.discard);
      v_sec.discard := '[]'::jsonb;
    end if;
    v_card := v_sec.deck -> 0;
    v_sec.deck := v_sec.deck - 0;
    v_drawn := v_drawn || jsonb_build_array(v_card);
  end loop;
  update private.game_secrets set deck = v_sec.deck, discard = v_sec.discard,
    hands = jsonb_set(hands, array[p_uid::text], coalesce(hands -> (p_uid::text), '[]'::jsonb) || v_drawn)
  where game_id = p_game;
  return v_drawn;
end $$;

create or replace function private.mm_start(p_game uuid, p_players uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_deck jsonb; v_hands jsonb := '{}'::jsonb; v_top text; i integer; n integer := array_length(p_players, 1); v_alive jsonb;
begin
  select private.g_shuffle(jsonb_agg(c)) into v_deck from (
    select col || v as c from unnest(array['R', 'Y', 'G', 'P']) col,
      unnest(array['0','1','1','2','2','3','3','4','4','5','5','6','6','7','7','8','8','9','9','S','S','R','R','D','D']) v
    union all select 'W' from generate_series(1, 4)
    union all select 'W4' from generate_series(1, 4)) s;
  for i in 1..n loop
    v_hands := v_hands || jsonb_build_object(p_players[i]::text, jsonb_path_query_array(v_deck, '$[0 to 6]'));
    v_deck := jsonb_path_query_array(v_deck, '$[7 to last]');
  end loop;
  -- First face-up card is a number card.
  select e into v_top from jsonb_array_elements_text(v_deck) e where e ~ '^[RYGP][0-9]$' limit 1;
  v_deck := private.g_remove_one(v_deck, v_top);
  insert into private.game_secrets (game_id, deck, discard, hands) values (p_game, v_deck, '[]'::jsonb, v_hands)
  on conflict (game_id) do update set deck = excluded.deck, discard = excluded.discard, hands = excluded.hands;
  select jsonb_agg(true) into v_alive from generate_series(1, n);
  return jsonb_build_object('turn', 0, 'dir', 1, 'top', v_top, 'color', left(v_top, 1), 'drew', false, 'alive', v_alive,
    'last', jsonb_build_object('ev', 'start'));
end $$;

create or replace function private.mm_act(p_game uuid, p_me integer, p_uid uuid, p_action text, p_card text, p_color text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games; s jsonb; v_hand jsonb; v_next integer; v_dir integer; v_drawn jsonb; v_val text; v_victim integer; v_alive integer;
begin
  select * into g from public.games where id = p_game;
  s := g.state; v_dir := (s ->> 'dir')::int; v_alive := private.g_alive_count(s -> 'alive');
  select hands -> (p_uid::text) into v_hand from private.game_secrets where game_id = p_game;
  if p_action = 'draw' then
    if (s ->> 'drew')::boolean then raise exception 'You already drew this turn. Play it or pass.' using errcode = 'P0001'; end if;
    v_drawn := private.mm_draw(p_game, p_uid, 1);
    if jsonb_array_length(v_drawn) > 0 and private.mm_playable(v_drawn ->> 0, s ->> 'top', s ->> 'color') then
      s := s || jsonb_build_object('drew', true, 'last', jsonb_build_object('ev', 'draw', 'seat', p_me, 'n', 1));
    else
      s := s || jsonb_build_object('drew', false, 'turn', private.g_next(s -> 'alive', p_me, v_dir, 1),
        'last', jsonb_build_object('ev', 'draw_pass', 'seat', p_me, 'n', jsonb_array_length(v_drawn)));
    end if;
    perform private.g_save(p_game, s);
    return jsonb_build_object('drawn', v_drawn);
  elsif p_action = 'pass' then
    if not (s ->> 'drew')::boolean then raise exception 'Draw a card before passing.' using errcode = 'P0001'; end if;
    s := s || jsonb_build_object('drew', false, 'turn', private.g_next(s -> 'alive', p_me, v_dir, 1),
      'last', jsonb_build_object('ev', 'pass', 'seat', p_me));
    perform private.g_save(p_game, s);
    return '{}'::jsonb;
  elsif p_action = 'play' then
    if p_card is null or not private.g_has(v_hand, p_card) then raise exception 'That card is not in your hand.' using errcode = 'P0001'; end if;
    if not private.mm_playable(p_card, s ->> 'top', s ->> 'color') then
      raise exception 'That card does not match the colour or number.' using errcode = 'P0001';
    end if;
    if p_card in ('W', 'W4') and (p_color is null or p_color not in ('R', 'Y', 'G', 'P')) then
      raise exception 'Pick a colour for the wild card.' using errcode = 'P0001';
    end if;
    update private.game_secrets set hands = jsonb_set(hands, array[p_uid::text], private.g_remove_one(hands -> (p_uid::text), p_card)),
      discard = discard || jsonb_build_array(s ->> 'top') where game_id = p_game;
    v_val := private.mm_value(p_card);
    s := s || jsonb_build_object('top', p_card, 'color', coalesce(private.mm_color(p_card), p_color), 'drew', false,
      'last', jsonb_build_object('ev', 'play', 'seat', p_me, 'card', p_card, 'color', coalesce(private.mm_color(p_card), p_color)));
    if jsonb_array_length(private.g_remove_one(v_hand, p_card)) = 0 then
      perform private.g_save(p_game, s || jsonb_build_object('last', jsonb_build_object('ev', 'win', 'seat', p_me, 'card', p_card)), 'done', p_uid);
      return jsonb_build_object('won', true);
    end if;
    if v_val = 'R' then
      v_dir := -v_dir;
      s := s || jsonb_build_object('dir', v_dir);
      v_next := private.g_next(s -> 'alive', p_me, v_dir, case when v_alive = 2 then 2 else 1 end);
    elsif v_val = 'S' then
      v_next := private.g_next(s -> 'alive', p_me, v_dir, 2);
    elsif v_val in ('D', 'W4') then
      v_victim := private.g_next(s -> 'alive', p_me, v_dir, 1);
      perform private.mm_draw(p_game, g.players[v_victim + 1], case when v_val = 'D' then 2 else 4 end);
      s := jsonb_set(s, '{last,victim}', to_jsonb(v_victim));
      v_next := private.g_next(s -> 'alive', p_me, v_dir, 2);
    else
      v_next := private.g_next(s -> 'alive', p_me, v_dir, 1);
    end if;
    perform private.g_save(p_game, s || jsonb_build_object('turn', v_next));
    return '{}'::jsonb;
  end if;
  raise exception 'Unknown move' using errcode = '22023';
end $$;

-- ------------------------------------------------------------------ Chili Bomb
-- Cards: B chili bomb, D curd rice (defuse), P taste test (peek 3), S full tummy (skip), A extra spicy (next player
-- takes two turns), X masala mix (shuffle), T tiffin raid (steal a random card).

create or replace function private.cb_start(p_game uuid, p_players uuid[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_deck jsonb; v_hands jsonb := '{}'::jsonb; i integer; n integer := array_length(p_players, 1); v_alive jsonb;
begin
  select private.g_shuffle(jsonb_agg(c)) into v_deck from (
    select c from unnest(array['P', 'S', 'A', 'X', 'T']) c, generate_series(1, n + 2)) s;
  for i in 1..n loop
    v_hands := v_hands || jsonb_build_object(p_players[i]::text, jsonb_build_array('D') || jsonb_path_query_array(v_deck, '$[0 to 3]'));
    v_deck := jsonb_path_query_array(v_deck, '$[4 to last]');
  end loop;
  select private.g_shuffle(v_deck || coalesce(jsonb_agg('B'::text), '[]'::jsonb) || '["D","D"]'::jsonb) into v_deck from generate_series(1, n - 1);
  insert into private.game_secrets (game_id, deck, discard, hands) values (p_game, v_deck, '[]'::jsonb, v_hands)
  on conflict (game_id) do update set deck = excluded.deck, discard = excluded.discard, hands = excluded.hands;
  select jsonb_agg(true) into v_alive from generate_series(1, n);
  return jsonb_build_object('turn', 0, 'left', 1, 'alive', v_alive, 'last', jsonb_build_object('ev', 'start'));
end $$;

-- Finish one of the current player's turns (attacks can leave them with more than one).
create or replace function private.cb_end_turn(s jsonb, p_me integer) returns jsonb language sql immutable set search_path = '' as $$
  select case when (s ->> 'left')::int > 1 then s || jsonb_build_object('left', (s ->> 'left')::int - 1)
    else s || jsonb_build_object('left', 1, 'turn', private.g_next(s -> 'alive', p_me, 1, 1)) end
$$;

create or replace function private.cb_draw(p_game uuid, p_me integer, p_uid uuid, s jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sec private.game_secrets; v_card text; v_pos integer; v_alive jsonb; g public.games; v_winner integer;
begin
  select * into v_sec from private.game_secrets where game_id = p_game for update;
  v_card := v_sec.deck ->> 0;
  v_sec.deck := v_sec.deck - 0;
  if v_card is null then
    perform private.g_save(p_game, private.cb_end_turn(s, p_me));
    return '{}'::jsonb;
  end if;
  if v_card = 'B' then
    if private.g_has(v_sec.hands -> (p_uid::text), 'D') then
      -- Curd rice cools it down; the bomb goes back into the pot at a secret spot.
      v_pos := floor(random() * (jsonb_array_length(v_sec.deck) + 1))::int;
      select coalesce(jsonb_agg(e order by k), '[]'::jsonb) into v_sec.deck from (
        select e, (i * 2)::int as k from jsonb_array_elements(v_sec.deck) with ordinality t(e, i)
        union all select '"B"'::jsonb, (v_pos * 2 + 1)::int) x;
      update private.game_secrets set deck = v_sec.deck, discard = discard || '["D"]'::jsonb,
        hands = jsonb_set(hands, array[p_uid::text], private.g_remove_one(hands -> (p_uid::text), 'D')) where game_id = p_game;
      s := private.cb_end_turn(s, p_me) || jsonb_build_object('last', jsonb_build_object('ev', 'defuse', 'seat', p_me));
      perform private.g_save(p_game, s);
      return jsonb_build_object('drawn', 'B', 'defused', true);
    end if;
    -- Boom. Out of the game; the hand goes to the discard pile.
    update private.game_secrets set deck = v_sec.deck,
      discard = discard || coalesce(hands -> (p_uid::text), '[]'::jsonb) || '["B"]'::jsonb,
      hands = jsonb_set(hands, array[p_uid::text], '[]'::jsonb) where game_id = p_game;
    v_alive := jsonb_set(s -> 'alive', array[p_me::text], 'false'::jsonb);
    s := s || jsonb_build_object('alive', v_alive, 'last', jsonb_build_object('ev', 'boom', 'seat', p_me));
    if private.g_alive_count(v_alive) <= 1 then
      select * into g from public.games where id = p_game;
      v_winner := private.g_first_alive(v_alive);
      perform private.g_save(p_game, s, 'done', g.players[v_winner + 1]);
    else
      perform private.g_save(p_game, s || jsonb_build_object('left', 1, 'turn', private.g_next(v_alive, p_me, 1, 1)));
    end if;
    return jsonb_build_object('drawn', 'B', 'defused', false);
  end if;
  update private.game_secrets set deck = v_sec.deck,
    hands = jsonb_set(hands, array[p_uid::text], coalesce(hands -> (p_uid::text), '[]'::jsonb) || jsonb_build_array(v_card)) where game_id = p_game;
  s := private.cb_end_turn(s, p_me) || jsonb_build_object('last', jsonb_build_object('ev', 'draw', 'seat', p_me));
  perform private.g_save(p_game, s);
  return jsonb_build_object('drawn', v_card);
end $$;

create or replace function private.cb_act(p_game uuid, p_me integer, p_uid uuid, p_action text, p_card text, p_target integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games; s jsonb; v_hand jsonb; v_target_hand jsonb; v_stolen text; v_peek jsonb; v_next integer;
begin
  select * into g from public.games where id = p_game;
  s := g.state;
  if p_action = 'draw' then return private.cb_draw(p_game, p_me, p_uid, s); end if;
  if p_action <> 'play' then raise exception 'Unknown move' using errcode = '22023'; end if;
  select hands -> (p_uid::text) into v_hand from private.game_secrets where game_id = p_game;
  if p_card is null or p_card not in ('P', 'S', 'A', 'X', 'T') or not private.g_has(v_hand, p_card) then
    raise exception 'You cannot play that card.' using errcode = 'P0001';
  end if;
  if p_card = 'T' then
    if p_target is null or p_target < 0 or p_target >= array_length(g.players, 1) or p_target = p_me
       or not (s -> 'alive' ->> p_target)::boolean then
      raise exception 'Pick a friend who is still in the game.' using errcode = 'P0001';
    end if;
    select hands -> (g.players[p_target + 1]::text) into v_target_hand from private.game_secrets where game_id = p_game;
    if coalesce(jsonb_array_length(v_target_hand), 0) = 0 then
      raise exception 'Their tiffin is empty. Pick someone else.' using errcode = 'P0001';
    end if;
  end if;
  update private.game_secrets set hands = jsonb_set(hands, array[p_uid::text], private.g_remove_one(hands -> (p_uid::text), p_card)),
    discard = discard || jsonb_build_array(p_card) where game_id = p_game;
  s := s || jsonb_build_object('last', jsonb_build_object('ev', 'play', 'seat', p_me, 'card', p_card));
  if p_card = 'P' then
    select jsonb_path_query_array(deck, '$[0 to 2]') into v_peek from private.game_secrets where game_id = p_game;
    perform private.g_save(p_game, s);
    return jsonb_build_object('peek', v_peek);
  elsif p_card = 'X' then
    update private.game_secrets set deck = private.g_shuffle(deck) where game_id = p_game;
    perform private.g_save(p_game, s);
  elsif p_card = 'T' then
    v_stolen := v_target_hand ->> floor(random() * jsonb_array_length(v_target_hand))::int;
    update private.game_secrets set hands = jsonb_set(jsonb_set(hands, array[g.players[p_target + 1]::text],
        private.g_remove_one(hands -> (g.players[p_target + 1]::text), v_stolen)),
      array[p_uid::text], hands -> (p_uid::text) || jsonb_build_array(v_stolen)) where game_id = p_game;
    perform private.g_save(p_game, jsonb_set(s, '{last,victim}', to_jsonb(p_target)));
    return jsonb_build_object('stolen', v_stolen);
  elsif p_card = 'S' then
    perform private.g_save(p_game, private.cb_end_turn(s, p_me));
  elsif p_card = 'A' then
    v_next := private.g_next(s -> 'alive', p_me, 1, 1);
    perform private.g_save(p_game, jsonb_set(s, '{last,victim}', to_jsonb(v_next)) || jsonb_build_object('turn', v_next, 'left', 2));
  end if;
  return '{}'::jsonb;
end $$;

-- ------------------------------------------------------------------ Dosa Dash
-- 28-square tawa loop, two dosas each. pos -1 = still in the batter bowl, 0..27 = steps from your start, 28 = served.
-- A 6 brings a dosa out and gives another roll. Landing on a friend's dosa sends it back to the bowl (not on start
-- squares, which are safe banana leaves). Exact roll needed to serve. First to serve both dosas wins.

create or replace function private.dd_start(p_players uuid[]) returns jsonb language plpgsql immutable set search_path = '' as $$
declare n integer := array_length(p_players, 1);
begin
  return jsonb_build_object('turn', 0, 'dice', null, 'rolled', false, 'sixes', 0,
    'seats', case n when 2 then '[0,2]'::jsonb when 3 then '[0,1,2]'::jsonb else '[0,1,2,3]'::jsonb end,
    'tokens', (select jsonb_agg('[-1,-1]'::jsonb) from generate_series(1, n)),
    'alive', (select jsonb_agg(true) from generate_series(1, n)),
    'last', jsonb_build_object('ev', 'start'));
end $$;

create or replace function private.dd_legal(p_pos integer, p_dice integer) returns boolean language sql immutable set search_path = '' as $$
  select (p_pos = -1 and p_dice = 6) or (p_pos between 0 and 27 and p_pos + p_dice <= 28)
$$;

create or replace function private.dd_move(p_game uuid, s jsonb, p_me integer, p_token integer, p_uid uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_dice integer := (s ->> 'dice')::int; v_pos integer; v_new integer; v_abs integer; v_seat integer; o integer; t integer;
  v_captured jsonb := '[]'::jsonb; v_extra boolean; v_tokens jsonb := s -> 'tokens'; n integer;
begin
  v_pos := (v_tokens -> p_me ->> p_token)::int;
  if not private.dd_legal(v_pos, v_dice) then raise exception 'That dosa cannot move.' using errcode = 'P0001'; end if;
  v_new := case when v_pos = -1 then 0 else v_pos + v_dice end;
  v_tokens := jsonb_set(v_tokens, array[p_me::text, p_token::text], to_jsonb(v_new));
  n := jsonb_array_length(v_tokens);
  if v_new < 28 then
    v_seat := (s -> 'seats' ->> p_me)::int;
    v_abs := (v_seat * 7 + v_new) % 28;
    if v_abs % 7 <> 0 then
      for o in 0..n - 1 loop
        continue when o = p_me or not (s -> 'alive' ->> o)::boolean;
        for t in 0..1 loop
          v_pos := (v_tokens -> o ->> t)::int;
          if v_pos between 0 and 27 and ((s -> 'seats' ->> o)::int * 7 + v_pos) % 28 = v_abs then
            v_tokens := jsonb_set(v_tokens, array[o::text, t::text], '-1'::jsonb);
            v_captured := v_captured || to_jsonb(o);
          end if;
        end loop;
      end loop;
    end if;
  end if;
  s := s || jsonb_build_object('tokens', v_tokens, 'rolled', false,
    'last', jsonb_build_object('ev', case when v_new = 28 then 'serve' when jsonb_array_length(v_captured) > 0 then 'capture'
      when v_new = 0 then 'out' else 'move' end, 'seat', p_me, 'dice', v_dice, 'victims', v_captured));
  if (v_tokens -> p_me ->> 0)::int = 28 and (v_tokens -> p_me ->> 1)::int = 28 then
    perform private.g_save(p_game, s || jsonb_build_object('last', jsonb_build_object('ev', 'win', 'seat', p_me)), 'done', p_uid);
    return jsonb_build_object('won', true);
  end if;
  v_extra := (v_dice = 6 and (s ->> 'sixes')::int < 3) or jsonb_array_length(v_captured) > 0 or v_new = 28;
  if v_extra then
    s := s || jsonb_build_object('dice', null);
  else
    s := s || jsonb_build_object('dice', null, 'sixes', 0, 'turn', private.g_next(s -> 'alive', p_me, 1, 1));
  end if;
  perform private.g_save(p_game, s);
  return jsonb_build_object('extra', v_extra);
end $$;

create or replace function private.dd_act(p_game uuid, p_me integer, p_uid uuid, p_action text, p_token integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games; s jsonb; v_dice integer; v_legal integer[] := '{}'; t integer; v_sixes integer;
begin
  select * into g from public.games where id = p_game;
  s := g.state;
  if p_action = 'roll' then
    if (s ->> 'rolled')::boolean then raise exception 'Move a dosa first.' using errcode = 'P0001'; end if;
    v_dice := 1 + floor(random() * 6)::int;
    v_sixes := case when v_dice = 6 then (s ->> 'sixes')::int + 1 else (s ->> 'sixes')::int end;
    s := s || jsonb_build_object('dice', v_dice, 'sixes', v_sixes);
    if v_sixes >= 3 then
      -- Three sixes in a row: the tawa is too hot, turn over.
      perform private.g_save(p_game, s || jsonb_build_object('rolled', false, 'sixes', 0, 'turn', private.g_next(s -> 'alive', p_me, 1, 1),
        'last', jsonb_build_object('ev', 'three_sixes', 'seat', p_me, 'dice', v_dice)));
      return jsonb_build_object('dice', v_dice);
    end if;
    for t in 0..1 loop
      if private.dd_legal((s -> 'tokens' -> p_me ->> t)::int, v_dice) then v_legal := v_legal || t; end if;
    end loop;
    if cardinality(v_legal) = 0 then
      perform private.g_save(p_game, s || jsonb_build_object('rolled', false, 'sixes', 0, 'turn', private.g_next(s -> 'alive', p_me, 1, 1),
        'last', jsonb_build_object('ev', 'no_move', 'seat', p_me, 'dice', v_dice)));
      return jsonb_build_object('dice', v_dice);
    end if;
    s := s || jsonb_build_object('rolled', true);
    -- One sensible move (or both dosas on the same spot): make it for them.
    if cardinality(v_legal) = 1 or (s -> 'tokens' -> p_me ->> 0) = (s -> 'tokens' -> p_me ->> 1) then
      return jsonb_build_object('dice', v_dice) || private.dd_move(p_game, s, p_me, v_legal[1], p_uid);
    end if;
    perform private.g_save(p_game, s || jsonb_build_object('last', jsonb_build_object('ev', 'roll', 'seat', p_me, 'dice', v_dice)));
    return jsonb_build_object('dice', v_dice);
  elsif p_action = 'move' then
    if not (s ->> 'rolled')::boolean then raise exception 'Roll the dice first.' using errcode = 'P0001'; end if;
    if p_token is null or p_token not in (0, 1) then raise exception 'Pick a dosa.' using errcode = '22023'; end if;
    return private.dd_move(p_game, s, p_me, p_token, p_uid);
  end if;
  raise exception 'Unknown move' using errcode = '22023';
end $$;

-- ------------------------------------------------------------------ public RPCs

create or replace function private.g_max_players(p_kind text) returns integer language sql immutable set search_path = '' as $$
  select case p_kind when 'masala' then 6 when 'chili' then 5 else 4 end
$$;

create or replace function public.game_create(p_group_id uuid, p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_id uuid;
begin
  if not public.is_group_member(p_group_id) then raise exception 'Not a member of this group' using errcode = '42501'; end if;
  if p_kind not in ('masala', 'chili', 'dash') then raise exception 'Unknown game' using errcode = '22023'; end if;
  perform private.check_rate_limit('game:' || v_uid, 30, interval '1 hour');
  -- Tidy up tables nobody touched for a day.
  update public.games set status = 'cancelled', updated_at = now()
  where group_id = p_group_id and status in ('lobby', 'playing') and updated_at < now() - interval '1 day';
  insert into public.games (group_id, kind, created_by, players, state)
  values (p_group_id, p_kind, v_uid, array[v_uid], jsonb_build_object('last', jsonb_build_object('ev', 'open')))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.game_join(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or not public.is_group_member(g.group_id) then raise exception 'Game not found' using errcode = 'P0002'; end if;
  if v_uid = any (g.players) then return; end if;
  if g.status <> 'lobby' then raise exception 'This game already started. Catch the next one!' using errcode = 'P0001'; end if;
  if cardinality(g.players) >= private.g_max_players(g.kind) then raise exception 'This table is full.' using errcode = 'P0001'; end if;
  update public.games set players = players || v_uid, version = version + 1, updated_at = now() where id = p_game;
end $$;

create or replace function public.game_start(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games; s jsonb;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or not public.is_group_member(g.group_id) then raise exception 'Game not found' using errcode = 'P0002'; end if;
  if g.status <> 'lobby' then raise exception 'This game already started.' using errcode = 'P0001'; end if;
  if g.players[1] is distinct from v_uid then raise exception 'Only the host can start the game.' using errcode = '42501'; end if;
  if cardinality(g.players) < 2 then raise exception 'Wait for at least one friend to join.' using errcode = 'P0001'; end if;
  s := case g.kind when 'masala' then private.mm_start(p_game, g.players)
    when 'chili' then private.cb_start(p_game, g.players) else private.dd_start(g.players) end;
  if g.kind = 'dash' then
    insert into private.game_secrets (game_id) values (p_game) on conflict do nothing;
  end if;
  update public.games set status = 'playing' where id = p_game;
  perform private.g_save(p_game, s);
end $$;

-- Leave: in the lobby you just step out (the next player becomes host); mid-game you fold.
create or replace function public.game_leave(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games; s jsonb; v_me integer; v_alive jsonb; v_hand jsonb;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or not public.is_group_member(g.group_id) then raise exception 'Game not found' using errcode = 'P0002'; end if;
  v_me := array_position(g.players, v_uid) - 1;
  if v_me is null then return; end if;
  if g.status = 'lobby' then
    update public.games set players = array_remove(players, v_uid),
      status = case when cardinality(players) = 1 then 'cancelled' else status end,
      version = version + 1, updated_at = now() where id = p_game;
    return;
  end if;
  if g.status <> 'playing' then return; end if;
  s := g.state;
  if not (s -> 'alive' ->> v_me)::boolean then return; end if;
  v_alive := jsonb_set(s -> 'alive', array[v_me::text], 'false'::jsonb);
  -- Their cards go back under the pot (Masala Match) or onto the discard pile (Chili Bomb) so nothing is lost.
  select hands -> (v_uid::text) into v_hand from private.game_secrets where game_id = p_game;
  if g.kind = 'masala' then
    update private.game_secrets set deck = deck || coalesce(v_hand, '[]'::jsonb), hands = jsonb_set(hands, array[v_uid::text], '[]'::jsonb)
    where game_id = p_game;
  elsif g.kind = 'chili' then
    update private.game_secrets set discard = discard || coalesce(v_hand, '[]'::jsonb), hands = jsonb_set(hands, array[v_uid::text], '[]'::jsonb)
    where game_id = p_game;
  end if;
  -- A Chili Bomb pot always holds (players still in - 1) bombs; drop one so the last two are not stuck with an extra.
  if g.kind = 'chili' then
    update private.game_secrets set deck = private.g_remove_one(deck, 'B') where game_id = p_game;
  end if;
  s := s || jsonb_build_object('alive', v_alive, 'last', jsonb_build_object('ev', 'left', 'seat', v_me));
  if private.g_alive_count(v_alive) <= 1 then
    perform private.g_save(p_game, s, 'done', g.players[private.g_first_alive(v_alive) + 1]);
    return;
  end if;
  if (s ->> 'turn')::int = v_me then
    s := s || jsonb_build_object('turn', private.g_next(v_alive, v_me, coalesce((s ->> 'dir')::int, 1), 1),
      'drew', false, 'left', 1, 'rolled', false, 'dice', null, 'sixes', 0);
  end if;
  perform private.g_save(p_game, s);
end $$;

-- Host (or a group admin) can close a table at any time.
create or replace function public.game_cancel(p_game uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or not public.is_group_member(g.group_id) then raise exception 'Game not found' using errcode = 'P0002'; end if;
  if g.players[1] is distinct from v_uid and g.created_by is distinct from v_uid and not public.is_group_admin(g.group_id) then
    raise exception 'Only the host can close this table.' using errcode = '42501';
  end if;
  if g.status in ('lobby', 'playing') then
    update public.games set status = 'cancelled', version = version + 1, updated_at = now() where id = p_game;
  end if;
end $$;

-- My own cards. Never anyone else's.
create or replace function public.game_hand(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games; v_hand jsonb;
begin
  select * into g from public.games where id = p_game;
  if g.id is null or not public.is_group_member(g.group_id) or not (v_uid = any (g.players)) then return '[]'::jsonb; end if;
  select hands -> (v_uid::text) into v_hand from private.game_secrets where game_id = p_game;
  return coalesce(v_hand, '[]'::jsonb);
end $$;

-- One move. p_version must match the table's current version so double taps and stale screens are rejected.
create or replace function public.game_act(p_game uuid, p_version integer, p_action text,
  p_card text default null, p_color text default null, p_target integer default null, p_token integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); g public.games; v_me integer;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or not public.is_group_member(g.group_id) then raise exception 'Game not found' using errcode = 'P0002'; end if;
  if g.status <> 'playing' then raise exception 'This game is not running.' using errcode = 'P0001'; end if;
  v_me := array_position(g.players, v_uid) - 1;
  if v_me is null then raise exception 'You are watching this game, not playing.' using errcode = '42501'; end if;
  if not (g.state -> 'alive' ->> v_me)::boolean then raise exception 'You are out of this round.' using errcode = 'P0001'; end if;
  if p_version is distinct from g.version then raise exception 'The table moved on. Try again.' using errcode = '40001'; end if;
  if p_action = 'nudge' then
    -- Anyone at the table can hurry a friend who has been idle for a minute: their turn is played for them.
    if (g.state ->> 'turn')::int = v_me then raise exception 'It is your turn!' using errcode = 'P0001'; end if;
    if g.updated_at > now() - interval '60 seconds' then raise exception 'Give them a minute.' using errcode = 'P0001'; end if;
    perform private.check_rate_limit('game_nudge:' || p_game, 30, interval '1 hour');
    v_me := (g.state ->> 'turn')::int;
    v_uid := g.players[v_me + 1];
    if g.kind = 'masala' then
      if not (g.state ->> 'drew')::boolean then perform private.mm_act(p_game, v_me, v_uid, 'draw', null, null); end if;
      select * into g from public.games where id = p_game;
      if g.status = 'playing' and (g.state ->> 'turn')::int = v_me then perform private.mm_act(p_game, v_me, v_uid, 'pass', null, null); end if;
    elsif g.kind = 'chili' then
      perform private.cb_act(p_game, v_me, v_uid, 'draw', null, null);
    else
      perform private.g_save(p_game, g.state || jsonb_build_object('rolled', false, 'dice', null, 'sixes', 0,
        'turn', private.g_next(g.state -> 'alive', v_me, 1, 1), 'last', jsonb_build_object('ev', 'nudged', 'seat', v_me)));
    end if;
    return '{}'::jsonb;
  end if;
  if (g.state ->> 'turn')::int <> v_me then raise exception 'Not your turn yet.' using errcode = 'P0001'; end if;
  return case g.kind
    when 'masala' then private.mm_act(p_game, v_me, v_uid, p_action, p_card, p_color)
    when 'chili' then private.cb_act(p_game, v_me, v_uid, p_action, p_card, p_target)
    else private.dd_act(p_game, v_me, v_uid, p_action, p_token) end;
end $$;

-- Lock down: helpers are internal; RPCs are for signed-in users only.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname ~ '^(g|mm|cb|dd)_' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
revoke all on function public.game_create(uuid, text), public.game_join(uuid), public.game_start(uuid), public.game_leave(uuid),
  public.game_cancel(uuid), public.game_hand(uuid), public.game_act(uuid, integer, text, text, text, integer, integer) from public, anon;
grant execute on function public.game_create(uuid, text), public.game_join(uuid), public.game_start(uuid), public.game_leave(uuid),
  public.game_cancel(uuid), public.game_hand(uuid), public.game_act(uuid, integer, text, text, text, integer, integer) to authenticated;

alter table public.games replica identity full;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'games') then
    alter publication supabase_realtime add table public.games;
  end if;
end $$;
