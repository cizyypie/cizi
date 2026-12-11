-- Life-First Content OS — Supabase Schema
-- Paste this into Supabase Dashboard -> SQL Editor and click "Run".

create table if not exists public.journals (
  date text primary key,
  text text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.kv_store (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Lock tables with RLS so only your server-side SUPABASE_SERVICE_ROLE_KEY can access them.
alter table public.journals enable row level security;
alter table public.kv_store enable row level security;

-- Create a private Storage bucket for slide/video photos and clips.
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', false)
on conflict (id) do nothing;
