-- Additive migration for GENY ZOOM LIVE inside geny-lab-app
-- Strictly prefixed with geny_zoom_ to leave all existing production tables untouched.

create table if not exists public.geny_zoom_scenarios (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  past_prices double precision[] not null,
  future_prices double precision[] not null,
  lesson text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.geny_zoom_sessions (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  title text not null default 'GENY GAME NIGHT',
  zoom_meeting_uuid text unique,
  phase text not null default 'lobby' check (phase in ('lobby', 'open', 'closed', 'reveal', 'finished')),
  current_round integer not null default 0 check (current_round >= 0),
  scenario_ids uuid[] not null default '{}',
  session_nonce text not null default substring(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.geny_zoom_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.geny_zoom_sessions(id) on delete cascade,
  alias text not null check (char_length(trim(alias)) between 1 and 40),
  token_hash text not null unique,
  xp integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_geny_zoom_participants_session_xp
  on public.geny_zoom_participants (session_id, xp desc);

create table if not exists public.geny_zoom_submissions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.geny_zoom_sessions(id) on delete cascade,
  participant_id uuid not null references public.geny_zoom_participants(id) on delete cascade,
  round_index integer not null check (round_index >= 0),
  choice text not null check (choice in ('Comprar', 'Vender', 'Esperar')),
  hypothesis text not null default '',
  invalidation text not null default '',
  lesson text not null default '',
  reviewed boolean not null default false,
  xp_awarded integer not null default 40,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, participant_id, round_index)
);

create index if not exists idx_geny_zoom_submissions_session_round
  on public.geny_zoom_submissions (session_id, round_index);

alter table public.geny_zoom_scenarios enable row level security;
alter table public.geny_zoom_sessions enable row level security;
alter table public.geny_zoom_participants enable row level security;
alter table public.geny_zoom_submissions enable row level security;

insert into public.geny_zoom_scenarios (slug, title, description, past_prices, future_prices, lesson, sort_order)
values
  (
    'la-ruptura',
    'La ruptura',
    'El precio se aproxima a una resistencia. ¿Qué evidencia exigirías?',
    array[100,101,100.4,102,101.3,103,102.6,104,103.4,104.1,103.7,104.4]::double precision[],
    array[105,106,104.5,107,106.2]::double precision[],
    'Una ruptura puede continuar o fallar. Define confirmación e invalidación antes de actuar.',
    1
  ),
  (
    'la-trampa',
    'La trampa del impulso',
    'El precio acelera tras una subida. ¿Qué podría invalidar tu hipótesis?',
    array[100,101,102,103,102.5,104,105,106,105.5,107,108,109]::double precision[],
    array[109.5,107,105,103,102]::double precision[],
    'El impulso no garantiza continuidad. Una decisión razonada puede terminar en pérdida.',
    2
  ),
  (
    'la-incertidumbre',
    'El arte de esperar',
    'El mercado oscila dentro de un rango. ¿Hay una hipótesis clara?',
    array[100,102,101,103,100,99,101,103,102,100,101,102]::double precision[],
    array[100,102,99,101,100]::double precision[],
    'Esperar es una decisión válida. No todos los escenarios ofrecen una ventaja identificable.',
    3
  )
on conflict (slug) do nothing;
