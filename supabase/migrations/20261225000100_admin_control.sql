-- Hidaya admin control plane: audited content edits, rollback, announcements, user reports, star voids.
-- Run after 20261225000000_hadith_audit.sql. Idempotent.
--
-- Admins read these tables directly but change them only through the RPCs below, so no change can
-- skip the audit log.

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title_ar   text not null check (length(trim(title_ar)) between 2 and 120),
  title_en   text,
  title_fr   text,
  body_ar    text check (length(body_ar) <= 600),
  body_en    text check (length(body_en) <= 600),
  body_fr    text check (length(body_fr) <= 600),
  starts_at  timestamptz not null default now(),
  ends_at    timestamptz not null,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.content_reports (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('text', 'audio', 'grading', 'other')),
  target     text not null check (length(target) between 1 and 200),
  message    text not null check (length(trim(message)) between 3 and 1000),
  status     text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists content_reports_status_idx  on public.content_reports (status, created_at desc);
create index if not exists content_reports_user_id_idx on public.content_reports (user_id, created_at desc);

-- Reciters added by admins, replacement audio addresses, prayer corrections for a place and extra
-- daily challenges. The app applies these on top of its built-in data.
create table if not exists public.content_overrides (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('reciter', 'audio_server', 'prayer_offset', 'challenge')),
  target     text not null check (length(trim(target)) between 1 and 100),
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, target),
  check (kind not in ('reciter', 'audio_server') or coalesce(data ->> 'server', '') ~ '^https://[^/[:space:]]+/([^[:space:]]*/)?$')
);

-- A star given by mistake is marked void. The person's count never changes.
alter table public.star_logs add column if not exists voided_at   timestamptz;
alter table public.star_logs add column if not exists void_reason text;

drop trigger if exists announcements_touch_updated_at on public.announcements;
create trigger announcements_touch_updated_at before update on public.announcements
  for each row execute function public.touch_updated_at();

drop trigger if exists content_overrides_touch_updated_at on public.content_overrides;
create trigger content_overrides_touch_updated_at before update on public.content_overrides
  for each row execute function public.touch_updated_at();

-- ───────────────────────── Internal helpers ─────────────────────────
create or replace function public.require_admin(p_reason text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_hidaya_admin() then
    raise exception 'Unauthorized: admin privileges required' using errcode = 'insufficient_privilege';
  end if;
  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'Audit reason is required';
  end if;
end;
$$;

create or replace function public.write_audit(
  p_action text, p_table text, p_id text, p_before jsonb, p_after jsonb, p_source text, p_reason text
)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_audit_logs
    (admin_user_id, admin_email, action_type, target_table, target_id, before_json, after_json, source_reference, reason)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', 'unknown_admin'), p_action, p_table, p_id, p_before, p_after,
          nullif(trim(p_source), ''), trim(p_reason));
$$;

-- Nothing reaches readers before a person has graded it and recorded where they checked it.
create or replace function public.check_hadith_publishable()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.dorar_status = 'verified' and coalesce(new.dorar_source_url, '') !~ '^https://([a-z0-9-]+\.)*dorar\.net/' then
    raise exception 'a dorar.net link is required to mark a hadith as verified' using errcode = 'check_violation';
  end if;
  if new.publish_status = 'published' then
    if new.grading_status = 'unverified' or new.dorar_status = 'needs_review' then
      raise exception 'a hadith must be graded and checked before it is published' using errcode = 'check_violation';
    end if;
    if new.primary_book is null or new.book_ref is null then
      raise exception 'a published hadith needs its book and reference' using errcode = 'check_violation';
    end if;
    if new.grading_status in ('daif', 'mawdu') and new.dorar_status = 'verified' then
      raise exception 'a weak or fabricated hadith must carry its warning flag' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists hadiths_check_publishable on public.hadiths_content;
create trigger hadiths_check_publishable before insert or update on public.hadiths_content
  for each row execute function public.check_hadith_publishable();

-- Writes the given fields and leaves the rest alone. Unknown keys are ignored.
create or replace function public.apply_content(p_table text, p_id uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cols  text;
  v_after jsonb;
begin
  if p_table not in ('hadiths_content', 'announcements', 'content_overrides') then
    raise exception 'table not allowed: %', p_table;
  end if;
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
    from information_schema.columns
   where table_schema = 'public' and table_name = p_table
     and column_name not in ('id', 'created_at', 'updated_at') and p_data ? column_name;
  if v_cols is null then
    raise exception 'nothing to save';
  end if;
  if p_id is null then
    execute format('insert into public.%1$I as t (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) returning to_jsonb(t)', p_table, v_cols)
      using p_data into v_after;
  else
    execute format('update public.%1$I as t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where t.id = $2 returning to_jsonb(t)', p_table, v_cols)
      using p_data, p_id into v_after;
  end if;
  if v_after is null then
    raise exception 'content not found' using errcode = 'no_data_found';
  end if;
  return v_after;
end;
$$;

-- ───────────────────────── Admin RPCs ─────────────────────────
create or replace function public.admin_save_content(
  p_table text, p_id uuid, p_data jsonb, p_reason text, p_action text default null, p_source text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_before jsonb;
  v_after  jsonb;
  v_action text := case when p_id is null then 'CREATE' else coalesce(p_action, 'UPDATE') end;
begin
  perform public.require_admin(p_reason);
  if v_action not in ('CREATE', 'UPDATE', 'FIX_ERROR', 'DORAR_VERIFY', 'GRADE_HADITH') then
    raise exception 'action not allowed: %', v_action;
  end if;
  if p_table not in ('hadiths_content', 'announcements', 'content_overrides') then
    raise exception 'table not allowed: %', p_table;
  end if;
  if p_id is not null then
    execute format('select to_jsonb(t) from public.%I t where id = $1 for update', p_table) using p_id into v_before;
  end if;
  v_after := public.apply_content(p_table, p_id, p_data);
  perform public.write_audit(v_action, p_table, v_after ->> 'id', v_before, v_after, p_source, p_reason);
  return v_after;
end;
$$;

-- Restores the content as it was before one audit entry. Undoing a creation hides the item, because
-- deleting it would break favorites and links. Stars cannot be rolled back.
create or replace function public.admin_rollback(p_audit_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_log     public.admin_audit_logs;
  v_current jsonb;
  v_after   jsonb;
begin
  perform public.require_admin(p_reason);
  select * into v_log from public.admin_audit_logs where id = p_audit_id;
  if v_log.id is null then
    raise exception 'audit entry not found' using errcode = 'no_data_found';
  end if;
  if v_log.target_table not in ('hadiths_content', 'announcements', 'content_overrides') then
    raise exception 'this entry cannot be rolled back';
  end if;
  execute format('select to_jsonb(t) from public.%I t where id = $1 for update', v_log.target_table)
    using v_log.target_id::uuid into v_current;
  v_after := public.apply_content(v_log.target_table, v_log.target_id::uuid, coalesce(
    v_log.before_json,
    case v_log.target_table when 'hadiths_content' then '{"publish_status": "hidden"}'::jsonb else '{"active": false}'::jsonb end));
  perform public.write_audit('ROLLBACK', v_log.target_table, v_log.target_id, v_current, v_after, 'audit:' || p_audit_id, p_reason);
  return v_after;
end;
$$;

create or replace function public.admin_void_star(p_log_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  perform public.require_admin(p_reason);
  update public.star_logs set voided_at = now(), void_reason = trim(p_reason)
   where id = p_log_id and voided_at is null returning user_id into v_user;
  if v_user is null then
    raise exception 'star entry not found or already void' using errcode = 'no_data_found';
  end if;
  perform public.write_audit('ADJUST_MOTIVATION', 'star_logs', p_log_id::text,
    jsonb_build_object('voided', false), jsonb_build_object('voided', true, 'user_id', v_user), null, p_reason);
end;
$$;

create or replace function public.admin_close_report(p_id uuid, p_status text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  perform public.require_admin(p_reason);
  if p_status is null or p_status not in ('resolved', 'dismissed') then
    raise exception 'status not allowed: %', p_status;
  end if;
  select status into v_old from public.content_reports where id = p_id for update;
  if v_old is null then
    raise exception 'report not found' using errcode = 'no_data_found';
  end if;
  update public.content_reports set status = p_status where id = p_id;
  perform public.write_audit('FIX_ERROR', 'content_reports', p_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', p_status), null, p_reason);
end;
$$;

-- The first star button kept no audit entry. It now goes through admin_grant_stars, which does.
create or replace function public.award_motivational_star(p_user_id uuid, p_note text default null)
returns integer language sql security definer set search_path = '' as $$
  select (public.admin_grant_stars(p_user_id, 1, case when length(trim(p_note)) >= 3 then p_note else 'Motivational star' end) ->> 'new_stars')::integer;
$$;

-- ───────────────────────── User RPC ─────────────────────────
create or replace function public.report_content(p_kind text, p_target text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.content_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many reports today';
  end if;
  insert into public.content_reports (user_id, kind, target, message) values (auth.uid(), p_kind, p_target, trim(p_message));
end;
$$;

-- ───────────────────────── Row level security ─────────────────────────
alter table public.announcements   enable row level security;
alter table public.content_reports enable row level security;
alter table public.content_overrides enable row level security;

drop policy if exists "content_overrides: read active or admin" on public.content_overrides;
create policy "content_overrides: read active or admin" on public.content_overrides
  for select using (active or (select public.is_hidaya_admin()));

drop policy if exists "announcements: read current or admin" on public.announcements;
create policy "announcements: read current or admin" on public.announcements
  for select using ((active and now() between starts_at and ends_at) or (select public.is_hidaya_admin()));

drop policy if exists "content_reports: read own or admin" on public.content_reports;
create policy "content_reports: read own or admin" on public.content_reports
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_hidaya_admin()));

revoke all on public.announcements, public.content_reports, public.content_overrides from anon, authenticated;
grant select on public.announcements, public.content_overrides to anon, authenticated;
grant select on public.content_reports to authenticated;

-- From here on hadiths and audit entries are written only by the RPCs above.
drop policy if exists "hadiths_admin_write" on public.hadiths_content;
drop policy if exists "audit_admin_insert" on public.admin_audit_logs;
revoke insert, update, delete on public.hadiths_content, public.admin_audit_logs from anon, authenticated;

revoke execute on function
  public.require_admin(text), public.write_audit(text, text, text, jsonb, jsonb, text, text), public.check_hadith_publishable(),
  public.apply_content(text, uuid, jsonb), public.admin_save_content(text, uuid, jsonb, text, text, text),
  public.admin_rollback(uuid, text), public.admin_void_star(uuid, text), public.admin_close_report(uuid, text, text),
  public.report_content(text, text, text)
from public, anon, authenticated;
grant execute on function
  public.admin_save_content(text, uuid, jsonb, text, text, text), public.admin_rollback(uuid, text),
  public.admin_void_star(uuid, text), public.admin_close_report(uuid, text, text), public.report_content(text, text, text)
to authenticated;
