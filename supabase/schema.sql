-- THROUGH CHART database schema
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null default 'New member',
  district text not null default '',
  phone text not null default '',
  college text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint messages_not_self check (sender_id <> recipient_id)
);

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists messages_sender_recipient_idx on public.messages(sender_id, recipient_id, created_at);
create index if not exists messages_recipient_sender_idx on public.messages(recipient_id, sender_id, created_at);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.messages enable row level security;

-- Authenticated members can see public profile cards; only owners can edit their profile.
drop policy if exists "Profiles visible to authenticated users" on public.profiles;
create policy "Profiles visible to authenticated users" on public.profiles
for select to authenticated using (true);

drop policy if exists "Users can create own profile" on public.profiles;
create policy "Users can create own profile" on public.profiles
for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Posts are visible to logged-in members; members can only create/delete their own.
drop policy if exists "Members can read posts" on public.posts;
create policy "Members can read posts" on public.posts
for select to authenticated using (true);

drop policy if exists "Members can create own posts" on public.posts;
create policy "Members can create own posts" on public.posts
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Authors can delete own posts" on public.posts;
create policy "Authors can delete own posts" on public.posts
for delete to authenticated using (auth.uid() = user_id);

-- Likes can be read by authenticated members and created/removed only by their owner.
drop policy if exists "Members can read likes" on public.likes;
create policy "Members can read likes" on public.likes
for select to authenticated using (true);

drop policy if exists "Members can like as themselves" on public.likes;
create policy "Members can like as themselves" on public.likes
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Members can remove own likes" on public.likes;
create policy "Members can remove own likes" on public.likes
for delete to authenticated using (auth.uid() = user_id);

-- Messages can only be read by their sender or recipient.
drop policy if exists "Participants can read messages" on public.messages;
create policy "Participants can read messages" on public.messages
for select to authenticated using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "Senders can send messages" on public.messages;
create policy "Senders can send messages" on public.messages
for insert to authenticated with check (auth.uid() = sender_id);

-- Enable Realtime for feed and chat updates.
do $$
begin
  alter publication supabase_realtime add table public.posts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
