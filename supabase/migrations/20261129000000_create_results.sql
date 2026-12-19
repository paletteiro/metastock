create table public.results (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  file_id text not null,
  file jsonb not null,
  title text not null default '',
  description text not null default '',
  category text not null default '',
  keywords text[] not null default '{}',
  colors text[] not null default '{}',
  model_release boolean not null default false,
  property_release boolean not null default false,
  score integer not null default 0,
  platforms text[] not null default '{}',
  created_at timestamptz not null default now(),
  status text not null default 'done'
);

alter table public.results enable row level security;

create policy "users_own_results" on public.results
  for all using (auth.uid() = user_id);
