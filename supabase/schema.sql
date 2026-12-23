-- ============================================================================
-- Tabby Habit Tracker — Supabase PostgreSQL Schema & Row Level Security
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- 1. Profiles table (automatically populated when a user signs up)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Habits table
create table if not exists public.habits (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default '🎯',
  category text not null default 'health',
  color text not null default '#5B6AD0',
  difficulty text not null default 'medium',
  type text not null default 'check',
  target integer not null default 1,
  unit text not null default 'done',
  step integer not null default 1,
  frequency text not null default 'daily',
  custom_days integer[] not null default '{0,1,2,3,4,5,6}',
  time_of_day text not null default 'anytime',
  reminder_time text not null default '',
  created_at_date text not null,
  archived boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_habits_user on public.habits(user_id);
alter table public.habits enable row level security;

drop policy if exists "Users manage own habits" on public.habits;
create policy "Users manage own habits"
  on public.habits for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 3. Daily Habit Logs table
create table if not exists public.habit_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id text not null,
  log_date text not null,
  value integer not null default 0,
  completed boolean not null default false,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, habit_id, log_date)
);

create index if not exists idx_habit_logs_user_date on public.habit_logs(user_id, log_date);
alter table public.habit_logs enable row level security;

drop policy if exists "Users manage own logs" on public.habit_logs;
create policy "Users manage own logs"
  on public.habit_logs for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. Daily Reflection Notes table
create table if not exists public.day_notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  note_date text not null,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, note_date)
);

alter table public.day_notes enable row level security;

drop policy if exists "Users manage own day notes" on public.day_notes;
create policy "Users manage own day notes"
  on public.day_notes for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 5. Challenge Progress table
create table if not exists public.user_challenges (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id text not null,
  started_at text not null,
  completed_at text,
  updated_at timestamptz not null default now(),
  primary key (user_id, challenge_id)
);

alter table public.user_challenges enable row level security;

drop policy if exists "Users manage own challenges" on public.user_challenges;
create policy "Users manage own challenges"
  on public.user_challenges for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 6. Adaptive Coach Timeline Events & Metadata
create table if not exists public.coach_events (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_date text not null,
  title text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.coach_events enable row level security;

drop policy if exists "Users manage own coach events" on public.coach_events;
create policy "Users manage own coach events"
  on public.coach_events for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.coach_meta (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dismissed jsonb not null default '{}'::jsonb,
  applied jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.coach_meta enable row level security;

drop policy if exists "Users manage own coach meta" on public.coach_meta;
create policy "Users manage own coach meta"
  on public.coach_meta for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 7. Self-service permanent account deletion RPC
-- Deletes the authenticated caller from auth.users (which cascades across
-- profiles, habits, habit_logs, day_notes, user_challenges, coach_events, and coach_meta).
create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_user_account() from public, anon;
grant execute on function public.delete_user_account() to authenticated;
