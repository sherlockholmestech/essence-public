-- Notes table
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  file_path text not null,
  file_type text not null check (file_type in ('pdf', 'txt', 'md')),
  parsed_text text,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'error')),
  created_at timestamptz default now() not null
);

-- Sessions table
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  note_id uuid references public.notes(id) on delete cascade not null,
  topic text not null,
  status text not null default 'active' check (status in ('active', 'completed')),
  agent_personas jsonb not null default '[]'::jsonb,
  summary jsonb,
  created_at timestamptz default now() not null
);

-- Messages table
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete cascade not null,
  role text not null check (role in ('user', 'agent')),
  agent_name text,
  content text not null,
  created_at timestamptz default now() not null
);

-- RLS
alter table public.notes enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;

create policy "Users can manage own notes" on public.notes
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage own sessions" on public.sessions
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage messages in own sessions" on public.messages
  using (exists (select 1 from public.sessions where id = session_id and user_id = auth.uid()))
  with check (exists (select 1 from public.sessions where id = session_id and user_id = auth.uid()));

-- Storage bucket
insert into storage.buckets (id, name, public) values ('notes', 'notes', false);

create policy "Users can manage own files" on storage.objects
  using (bucket_id = 'notes' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'notes' and auth.uid()::text = (storage.foldername(name))[1]);
