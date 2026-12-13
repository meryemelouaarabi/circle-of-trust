-- Circle of Trust — schéma Supabase PostgreSQL
create extension if not exists "pgcrypto";

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  room_code varchar(12) unique not null,
  host_player_id uuid,
  status varchar(16) not null default 'lobby',
  max_players integer not null default 20,
  min_players integer not null default 3,
  created_at timestamptz not null default now()
);

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  username varchar(16) not null,
  avatar text,
  connection_status varchar(16) not null default 'connected',
  game_status varchar(16) not null default 'active',
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, username)
);

create table if not exists rounds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  round_number integer not null,
  selector_id uuid references players(id) on delete set null,
  target_id uuid references players(id) on delete set null,
  status varchar(16) not null default 'finished',
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists guesses (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references rounds(id) on delete cascade,
  target_player_id uuid references players(id) on delete set null,
  guessed_player_id uuid references players(id) on delete set null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);

create table if not exists game_results (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  winner_id uuid references players(id) on delete set null,
  total_rounds integer not null,
  finished_at timestamptz not null default now()
);

create index if not exists idx_players_room on players(room_id);
create index if not exists idx_rounds_room on rounds(room_id);

-- Sécurité : RLS activé SANS aucune policy => les clés anon/authenticated n'ont aucun accès.
-- Seul le backend (SERVICE_ROLE_KEY, qui contourne RLS) lit/écrit. Le sélectionneur n'est jamais exposé au client.
alter table rooms enable row level security;
alter table players enable row level security;
alter table rounds enable row level security;
alter table guesses enable row level security;
alter table game_results enable row level security;
