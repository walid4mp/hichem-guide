-- Hidaya: hadith grading, Dorar review, admin audit log and star grants.
-- Run after 20261224000000_init.sql. Idempotent.
--
-- Stars have one home, profiles.stars_count, already protected by profiles_prevent_stars_decrease.
-- user_motivation_stats is a read-only view of it, so the two can never disagree.

-- ───────────────────────── Hadith content ─────────────────────────
create table if not exists public.hadiths_content (
  id                 uuid primary key default gen_random_uuid(),
  slug               text unique,
  text_ar            text not null,
  narrator_companion text,
  primary_book       text,
  book_ref           text,
  grading_status     text not null default 'unverified'
    check (grading_status in ('sahih', 'musahhah', 'hasan', 'daif', 'mawdu', 'unverified')),
  verifier_name      text,
  verifier_role      text,
  dorar_status       text not null default 'needs_review'
    check (dorar_status in ('verified', 'needs_review', 'weak_flagged', 'fabricated_flagged')),
  dorar_notes        text,
  dorar_source_url   text,
  publish_status     text not null default 'draft'
    check (publish_status in ('draft', 'review', 'published', 'archived', 'hidden', 'superseded')),
  superseded_by_id   uuid references public.hadiths_content (id) on delete set null,
  last_checked_at    timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists idx_hadiths_grading_status on public.hadiths_content (grading_status);
create index if not exists idx_hadiths_dorar_status   on public.hadiths_content (dorar_status);
create index if not exists idx_hadiths_publish_status on public.hadiths_content (publish_status);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists hadiths_touch_updated_at on public.hadiths_content;
create trigger hadiths_touch_updated_at
  before update on public.hadiths_content
  for each row execute function public.touch_updated_at();

-- ───────────────────────── Audit log ─────────────────────────
create table if not exists public.admin_audit_logs (
  id               uuid primary key default gen_random_uuid(),
  admin_user_id    uuid references auth.users (id) on delete set null,
  admin_email      text not null,
  action_type      text not null
    check (action_type in (
      'CREATE', 'UPDATE', 'FIX_ERROR', 'DORAR_VERIFY',
      'GRADE_HADITH', 'GRANT_STARS', 'ADJUST_MOTIVATION', 'ROLLBACK'
    )),
  target_table     text not null,
  target_id        text not null,
  before_json      jsonb,
  after_json       jsonb,
  source_reference text,
  reason           text not null,
  created_at       timestamptz not null default now()
);

create index if not exists idx_audit_target     on public.admin_audit_logs (target_table, target_id);
create index if not exists idx_audit_created_at on public.admin_audit_logs (created_at desc);

-- ───────────────────────── Admins ─────────────────────────
-- The owner becomes admin on signing in with Google. An email typed into a password sign-up is not
-- proof of owning it, so the address alone is not enough.
create or replace function public.promote_owner()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if lower(new.email) = 'mohammediibrahimhichem@gmail.com'
     and new.email_confirmed_at is not null
     and coalesce(new.raw_app_meta_data -> 'providers' ? 'google' or new.raw_app_meta_data ->> 'provider' = 'google', false) then
    update public.profiles set role = 'admin' where id = new.id and role <> 'admin';
  end if;
  return new;
end;
$$;

-- Triggers fire in name order, so this runs after on_auth_user_created has made the profile.
drop trigger if exists on_auth_user_owner on auth.users;
create trigger on_auth_user_owner
  after insert or update of email, email_confirmed_at, raw_app_meta_data on auth.users
  for each row execute function public.promote_owner();

-- The owner may have signed in before this migration ran.
update public.profiles p set role = 'admin'
  from auth.users u
 where u.id = p.id and p.role <> 'admin'
   and lower(u.email) = 'mohammediibrahimhichem@gmail.com'
   and u.email_confirmed_at is not null
   and (u.raw_app_meta_data -> 'providers' ? 'google' or u.raw_app_meta_data ->> 'provider' = 'google');

create or replace function public.is_hidaya_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin()
      or coalesce((auth.jwt() -> 'app_metadata' ->> 'role') in ('admin', 'super_admin'), false);
$$;

-- ───────────────────────── Stars ─────────────────────────
create or replace view public.user_motivation_stats with (security_invoker = true) as
  select id as user_id, stars_count, updated_at from public.profiles;

create or replace function public.admin_grant_stars(
  p_target_user_id   uuid,
  p_stars_delta      integer,
  p_reason           text,
  p_source_reference text default 'admin_control_plane'
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_old integer;
  v_new integer;
begin
  if not public.is_hidaya_admin() then
    raise exception 'Unauthorized: admin privileges required' using errcode = 'insufficient_privilege';
  end if;
  if p_stars_delta is null or p_stars_delta <= 0 then
    raise exception 'Invalid stars delta: must be a positive integer (invariant: stars_count cannot decrease)';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Audit reason is required';
  end if;

  select stars_count into v_old from public.profiles where id = p_target_user_id for update;
  if v_old is null then
    raise exception 'user not found' using errcode = 'no_data_found';
  end if;
  update public.profiles set stars_count = stars_count + p_stars_delta
   where id = p_target_user_id returning stars_count into v_new;

  -- star_logs feeds the live list on the dashboard.
  insert into public.star_logs (user_id, admin_id, note)
  values (p_target_user_id, auth.uid(), left('+' || p_stars_delta || ' ' || trim(p_reason), 280));

  insert into public.admin_audit_logs
    (admin_user_id, admin_email, action_type, target_table, target_id, before_json, after_json, source_reference, reason)
  values (
    auth.uid(), coalesce(auth.jwt() ->> 'email', 'unknown_admin'), 'GRANT_STARS', 'profiles', p_target_user_id::text,
    jsonb_build_object('stars_count', v_old), jsonb_build_object('stars_count', v_new), p_source_reference, trim(p_reason)
  );

  return jsonb_build_object(
    'user_id', p_target_user_id, 'previous_stars', v_old, 'granted_stars', p_stars_delta, 'new_stars', v_new);
end;
$$;

-- ───────────────────────── Row level security ─────────────────────────
alter table public.hadiths_content  enable row level security;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "hadiths_public_read" on public.hadiths_content;
create policy "hadiths_public_read" on public.hadiths_content
  for select using (publish_status = 'published' or (select public.is_hidaya_admin()));

drop policy if exists "hadiths_admin_write" on public.hadiths_content;
create policy "hadiths_admin_write" on public.hadiths_content
  for all to authenticated
  using ((select public.is_hidaya_admin())) with check ((select public.is_hidaya_admin()));

drop policy if exists "audit_admin_read" on public.admin_audit_logs;
create policy "audit_admin_read" on public.admin_audit_logs
  for select to authenticated using ((select public.is_hidaya_admin()));

-- Admins can add entries only under their own name. Nobody can edit or delete one through the API.
drop policy if exists "audit_admin_insert" on public.admin_audit_logs;
create policy "audit_admin_insert" on public.admin_audit_logs
  for insert to authenticated with check (
    (select public.is_hidaya_admin())
    and admin_user_id = (select auth.uid())
    and admin_email = (select auth.jwt() ->> 'email')
  );

revoke all on public.hadiths_content, public.admin_audit_logs, public.user_motivation_stats from anon, authenticated;
grant select on public.hadiths_content to anon, authenticated;
grant insert, update, delete on public.hadiths_content to authenticated;
grant select, insert on public.admin_audit_logs to authenticated;
grant select on public.user_motivation_stats to authenticated;

revoke execute on function
  public.touch_updated_at(), public.promote_owner(), public.is_hidaya_admin(),
  public.admin_grant_stars(uuid, integer, text, text)
from public, anon, authenticated;
grant execute on function public.is_hidaya_admin() to anon, authenticated; -- the public read policy calls it
grant execute on function public.admin_grant_stars(uuid, integer, text, text) to authenticated;
