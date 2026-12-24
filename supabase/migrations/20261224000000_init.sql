-- Hichem Guide You to Paradise: schema, security rules and RPCs.
-- Idempotent: safe to run more than once in the Supabase SQL editor.

-- ───────────────────────── Tables ─────────────────────────
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  email              text,
  full_name          text,
  avatar_url         text,
  role               text        not null default 'user' check (role in ('user', 'admin')),
  stars_count        integer     not null default 0 check (stars_count >= 0),
  total_time_seconds bigint      not null default 0 check (total_time_seconds >= 0),
  selected_wilaya    text,
  last_seen          timestamptz,
  updated_at         timestamptz not null default now()
);

-- admin_id is null when the star came from the daily quiz instead of a person.
create table if not exists public.star_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  admin_id   uuid references public.profiles (id) on delete set null,
  note       text,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_questions (
  id       text primary key,
  question jsonb    not null,
  options  jsonb    not null,
  answer   smallint not null
);

-- The primary key is what limits everyone to one graded quiz per day.
create table if not exists public.quiz_attempts (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  quiz_date  date not null,
  score      smallint not null,
  total      smallint not null,
  awarded    boolean  not null,
  created_at timestamptz not null default now(),
  primary key (user_id, quiz_date)
);

create index if not exists profiles_last_seen_idx   on public.profiles (last_seen desc nulls last);
create index if not exists star_logs_created_at_idx on public.star_logs (created_at desc);
create index if not exists star_logs_user_id_idx    on public.star_logs (user_id);
create index if not exists star_logs_admin_id_idx   on public.star_logs (admin_id);

-- ───────────────────────── Triggers ─────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, last_seen)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Stars only ever go up. Applies to every caller, admins and service_role included.
create or replace function public.prevent_stars_decrease()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.stars_count is null or new.stars_count < old.stars_count then
    raise exception 'stars_count can never decrease (% -> %)', old.stars_count, new.stars_count
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_stars_decrease on public.profiles;
create trigger profiles_prevent_stars_decrease
  before update on public.profiles
  for each row execute function public.prevent_stars_decrease();

-- Second lock behind the column grants below: API roles cannot touch protected columns
-- even if someone later grants a table-wide UPDATE. SECURITY DEFINER RPCs run as the
-- function owner, so they pass.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and (
       new.id                 is distinct from old.id
    or new.email              is distinct from old.email
    or new.role               is distinct from old.role
    or new.stars_count        is distinct from old.stars_count
    or new.total_time_seconds is distinct from old.total_time_seconds
    or new.last_seen          is distinct from old.last_seen
  ) then
    raise exception 'this profile field is read-only' using errcode = 'insufficient_privilege';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ───────────────────────── Row level security ─────────────────────────
-- SECURITY DEFINER so policies on profiles can call it without recursing into themselves.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

alter table public.profiles       enable row level security;
alter table public.star_logs      enable row level security;
alter table public.quiz_questions enable row level security; -- no policies: answers are never readable
alter table public.quiz_attempts  enable row level security;

drop policy if exists "profiles: read own or admin" on public.profiles;
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "star_logs: admin read" on public.star_logs;
create policy "star_logs: admin read" on public.star_logs
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "quiz_attempts: read own" on public.quiz_attempts;
create policy "quiz_attempts: read own" on public.quiz_attempts
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.profiles, public.star_logs, public.quiz_questions, public.quiz_attempts from anon, authenticated;
grant select on public.profiles, public.star_logs, public.quiz_attempts to authenticated;
grant update (full_name, avatar_url, selected_wilaya) on public.profiles to authenticated;

-- ───────────────────────── RPCs ─────────────────────────
create or replace function public.award_motivational_star(p_user_id uuid, p_note text default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_stars integer;
begin
  if not public.is_admin() then
    raise exception 'admin role required' using errcode = 'insufficient_privilege';
  end if;

  update public.profiles set stars_count = stars_count + 1
   where id = p_user_id returning stars_count into v_stars;
  if v_stars is null then
    raise exception 'user not found' using errcode = 'no_data_found';
  end if;

  insert into public.star_logs (user_id, admin_id, note)
  values (p_user_id, auth.uid(), nullif(left(trim(p_note), 280), ''));
  return v_stars;
end;
$$;

-- Called every 30s while the app is in use. The server decides how much time passed,
-- so calling it in a loop cannot inflate the total.
create or replace function public.heartbeat()
returns void language sql security definer set search_path = '' as $$
  update public.profiles
     set total_time_seconds = total_time_seconds
           + least(30, greatest(0, floor(extract(epoch from now() - coalesce(last_seen, now())))))::bigint,
         last_seen = now()
   where id = (select auth.uid());
$$;

create or replace function public.admin_kpis()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin role required' using errcode = 'insufficient_privilege';
  end if;
  return (
    select json_build_object(
      'total_users',   count(*),
      'online_now',    count(*) filter (where last_seen > now() - interval '90 seconds'),
      'total_seconds', coalesce(sum(total_time_seconds), 0),
      'total_stars',   coalesce(sum(stars_count), 0))
    from public.profiles
  );
end;
$$;

-- Same five questions for everyone on a given day (Algerian time).
create or replace function public.daily_quiz_ids()
returns setof text language sql stable security definer set search_path = '' as $$
  select id from public.quiz_questions
   order by md5(id || (now() at time zone 'Africa/Algiers')::date::text) limit 5;
$$;

create or replace function public.get_daily_quiz()
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object('id', q.id, 'question', q.question, 'options', q.options) order by q.id), '[]'::json)
    from public.quiz_questions q
   where auth.uid() is not null and q.id in (select public.daily_quiz_ids());
$$;

-- p_answers: {"question id": chosen option index}. Graded here, never in the browser.
create or replace function public.submit_daily_quiz(p_answers jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_uid     uuid := auth.uid();
  v_total   integer;
  v_score   integer;
  v_awarded boolean;
  v_key     json;
begin
  if v_uid is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;

  select count(*),
         count(*) filter (where p_answers ->> q.id = q.answer::text),
         json_object_agg(q.id, q.answer)
    into v_total, v_score, v_key
    from public.quiz_questions q where q.id in (select public.daily_quiz_ids());
  if v_total = 0 then
    raise exception 'no quiz available' using errcode = 'no_data_found';
  end if;
  v_awarded := v_score >= 4;

  begin
    insert into public.quiz_attempts (user_id, quiz_date, score, total, awarded)
    values (v_uid, (now() at time zone 'Africa/Algiers')::date, v_score, v_total, v_awarded);
  exception when unique_violation then
    raise exception 'already played today' using errcode = 'unique_violation';
  end;

  if v_awarded then
    update public.profiles set stars_count = stars_count + 1 where id = v_uid;
    insert into public.star_logs (user_id, admin_id, note)
    values (v_uid, null, 'Daily quiz ' || v_score || '/' || v_total);
  end if;

  return json_build_object('score', v_score, 'total', v_total, 'awarded', v_awarded, 'answers', v_key);
end;
$$;

revoke execute on function
  public.handle_new_user(), public.prevent_stars_decrease(), public.protect_profile_columns(),
  public.is_admin(), public.award_motivational_star(uuid, text), public.heartbeat(), public.admin_kpis(),
  public.daily_quiz_ids(), public.get_daily_quiz(), public.submit_daily_quiz(jsonb)
from public, anon, authenticated;
grant execute on function
  public.is_admin(), public.award_motivational_star(uuid, text), public.heartbeat(), public.admin_kpis(),
  public.get_daily_quiz(), public.submit_daily_quiz(jsonb)
to authenticated;

-- ───────────────────────── Realtime ─────────────────────────
do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['profiles', 'star_logs'] loop
      if not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end;
$$;

-- Accounts that signed up before this migration ran.
insert into public.profiles (id, email, full_name)
select id, email, coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)) from auth.users
on conflict (id) do nothing;
