// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { QUIZ } from "../src/data/quiz";

/** Runs the real migrations in an in-process Postgres with a minimal stand-in for Supabase's auth schema. */
const USER = "00000000-0000-0000-0000-000000000001";
const OTHER = "00000000-0000-0000-0000-000000000002";
const ADMIN = "00000000-0000-0000-0000-000000000003";
let db: PGlite;

async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = [], jwt: object = {}): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [uid ?? ""]);
    await tx.query("select set_config('request.jwt', $1, true)", [JSON.stringify(jwt)]);
    await tx.exec(`set local role ${uid ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
const stars = async (id: string) =>
  (await db.query<{ stars_count: number }>("select stars_count from profiles where id=$1", [id])).rows[0].stars_count;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', email_confirmed_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt', true), '')::jsonb, '{}') $$;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create publication supabase_realtime;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  const files = ["20261224000000_init", "20261224000100_seed_quiz", "20261225000000_hadith_audit"].map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
  for (const sql of [...files, ...files]) await db.exec(sql); // twice: must be idempotent
  await db.query(
    `insert into auth.users values ($1,'u@x.dz','{"full_name":"User One","avatar_url":"a.png"}'),($2,'o@x.dz','{}'),($3,'a@x.dz','{}')`,
    [USER, OTHER, ADMIN],
  );
  await db.query("update profiles set role='admin' where id=$1", [ADMIN]);
});

describe("profiles", () => {
  it("creates a profile on first sign-in", async () => {
    const [p] = await as(USER, "select full_name, avatar_url, role, stars_count from profiles");
    expect(p).toEqual({ full_name: "User One", avatar_url: "a.png", role: "user", stars_count: 0 });
  });
  it("shows users only themselves, admins everyone, and anon nothing", async () => {
    expect(await as(USER, "select id from profiles")).toHaveLength(1);
    expect(await as(ADMIN, "select id from profiles")).toHaveLength(3);
    await expect(as(null, "select id from profiles")).rejects.toThrow(/permission denied/);
  });
  it("lets users change their wilaya but not another user's", async () => {
    await as(USER, "update profiles set selected_wilaya='31' where id=$1", [USER]);
    expect(await as(USER, "update profiles set selected_wilaya='31' where id=$1 returning id", [OTHER])).toHaveLength(0);
  });
  it.each(["stars_count=99", "role='admin'", "total_time_seconds=999", "email='x'"])("rejects a user setting %s", async (set) => {
    await expect(as(USER, `update profiles set ${set} where id='${USER}'`)).rejects.toThrow(/permission denied/);
  });
  it("still rejects it if a table-wide grant is added by mistake", async () => {
    await db.exec("grant update on profiles to authenticated");
    await expect(as(USER, `update profiles set stars_count=99 where id='${USER}'`)).rejects.toThrow(/read-only/);
    await expect(as(ADMIN, `update profiles set role='admin', stars_count=5 where id='${ADMIN}'`)).rejects.toThrow(/read-only/);
    await db.exec("revoke update on profiles from authenticated; grant update (full_name, avatar_url, selected_wilaya) on profiles to authenticated");
  });
});

describe("stars", () => {
  it("only admins can award, and each award is logged", async () => {
    await expect(as(USER, "select award_motivational_star($1,'me')", [USER])).rejects.toThrow(/admin role required/);
    await expect(as(null, "select award_motivational_star($1,'me')", [USER])).rejects.toThrow(/permission denied/);
    const before = await stars(USER);
    await as(ADMIN, "select award_motivational_star($1,'أحسنت')", [USER]);
    expect(await stars(USER)).toBe(before + 1);
    expect(await as(ADMIN, "select user_id, admin_id, note from star_logs")).toEqual([{ user_id: USER, admin_id: ADMIN, note: "أحسنت" }]);
    expect(await as(USER, "select * from star_logs")).toHaveLength(0);
  });
  it("never decrease, even for the database owner", async () => {
    await expect(db.query("update profiles set stars_count=0 where id=$1", [USER])).rejects.toThrow(/never decrease/);
    expect(await stars(USER)).toBeGreaterThan(0);
  });
});

describe("heartbeat and KPIs", () => {
  const time = async () => Number((await as<{ t: string }>(USER, "select total_time_seconds t from profiles"))[0].t);
  it("adds at most 30 seconds per call and nothing for a call loop", async () => {
    await db.query("update profiles set last_seen = now() - interval '2 days' where id=$1", [USER]);
    const before = await time();
    await as(USER, "select heartbeat()");
    expect(await time()).toBe(before + 30);
    for (let i = 0; i < 20; i++) await as(USER, "select heartbeat()");
    expect(await time()).toBeLessThanOrEqual(before + 31);
  });
  it("gives totals to admins only", async () => {
    await expect(as(USER, "select admin_kpis()")).rejects.toThrow(/admin role required/);
    const [{ k }] = await as<{ k: Record<string, number> }>(ADMIN, "select admin_kpis() k");
    expect(k.total_users).toBe(3);
    expect(k.online_now).toBeGreaterThan(0);
  });
});

describe("daily quiz", () => {
  it("never exposes answers and awards one star a day", async () => {
    await expect(as(USER, "select answer from quiz_questions")).rejects.toThrow(/permission denied/);
    const [{ quiz }] = await as<{ quiz: { id: string }[] }>(USER, "select get_daily_quiz() quiz");
    expect(quiz).toHaveLength(5);
    expect(JSON.stringify(quiz)).not.toContain('"answer"');
    const answers = Object.fromEntries(quiz.map((q) => [q.id, QUIZ.find((x) => x.id === q.id)!.answer]));
    const before = await stars(USER);
    const [{ r }] = await as<{ r: Record<string, unknown> }>(USER, "select submit_daily_quiz($1) r", [JSON.stringify(answers)]);
    expect(r).toMatchObject({ score: 5, total: 5, awarded: true });
    expect(await stars(USER)).toBe(before + 1);
    await expect(as(USER, "select submit_daily_quiz($1)", [JSON.stringify(answers)])).rejects.toThrow(/already played/);
    expect(await stars(USER)).toBe(before + 1);
  });
  it("gives no star for a failed quiz", async () => {
    const [{ r }] = await as<{ r: Record<string, unknown> }>(OTHER, "select submit_daily_quiz('{}') r");
    expect(r).toMatchObject({ score: 0, awarded: false });
    expect(await stars(OTHER)).toBe(0);
  });
});

describe("hadith review, audit and star grants", () => {
  const OWNER = "mohammediibrahimhichem@gmail.com";
  const newUser = async (n: number, email: string, provider: string, confirmed = true) => {
    const id = `00000000-0000-0000-0000-0000000001${n}`;
    await db.query("insert into auth.users (id, email, raw_app_meta_data, email_confirmed_at) values ($1,$2,$3,$4)",
      [id, email, JSON.stringify({ provider, providers: [provider] }), confirmed ? new Date().toISOString() : null]);
    return id;
  };
  const role = async (id: string) => (await db.query<{ role: string }>("select role from profiles where id=$1", [id])).rows[0].role;

  it("makes the owner admin only through a confirmed Google account", async () => {
    expect(await role(await newUser(10, OWNER, "email"))).toBe("user");
    const google = await newUser(11, OWNER, "google", false);
    expect(await role(google)).toBe("user");
    await db.query("update auth.users set email_confirmed_at=now() where id=$1", [google]);
    expect(await role(google)).toBe("admin");
    expect(await role(await newUser(12, "someone@x.dz", "google"))).toBe("user");
  });
  it("does not trust an email in the token alone", async () => {
    await expect(as(USER, "select admin_grant_stars($1,1,'reason')", [USER], { email: OWNER })).rejects.toThrow(/admin privileges/);
  });
  it("grants stars to the count the app shows, and logs it", async () => {
    const before = await stars(USER);
    const [r] = await as(ADMIN, "select admin_grant_stars($1,3,'ختم جزء عمّ') as r", [USER], { email: "a@x.dz" });
    expect(r.r).toMatchObject({ previous_stars: before, granted_stars: 3, new_stars: before + 3 });
    expect(await stars(USER)).toBe(before + 3);
    expect(await as(USER, "select stars_count from user_motivation_stats")).toEqual([{ stars_count: before + 3 }]);
    expect(await as(ADMIN, "select admin_email, before_json, after_json, reason from admin_audit_logs")).toEqual([
      { admin_email: "a@x.dz", before_json: { stars_count: before }, after_json: { stars_count: before + 3 }, reason: "ختم جزء عمّ" },
    ]);
  });
  it.each([["0,'reason'", /positive/], ["-2,'reason'", /positive/], ["1,'  '", /reason is required/]])("refuses a grant of (%s)", async (args, error) => {
    await expect(as(ADMIN, `select admin_grant_stars('${USER}',${args})`)).rejects.toThrow(error);
  });
  it("keeps the stars view and the audit log from being edited", async () => {
    await expect(as(USER, "update user_motivation_stats set stars_count=99")).rejects.toThrow(/permission denied/);
    await expect(as(ADMIN, "update admin_audit_logs set reason='x'")).rejects.toThrow(/permission denied/);
    await expect(as(ADMIN, "delete from admin_audit_logs")).rejects.toThrow(/permission denied/);
    expect(await as(USER, "select id from admin_audit_logs")).toHaveLength(0);
  });
  it("lets admins add audit entries only under their own name", async () => {
    const add = (id: string, email: string) => as(ADMIN,
      "insert into admin_audit_logs (admin_user_id,admin_email,action_type,target_table,target_id,reason) values ($1,$2,'UPDATE','hadiths_content','1','fix')", [id, email], { email: "a@x.dz" });
    await add(ADMIN, "a@x.dz");
    await expect(add(OTHER, "a@x.dz")).rejects.toThrow(/row-level security/);
    await expect(add(ADMIN, "other@x.dz")).rejects.toThrow(/row-level security/);
  });
  it("shows visitors published hadiths only, and lets only admins write", async () => {
    await as(ADMIN, "insert into hadiths_content (slug,text_ar,publish_status) values ('p','نص','published'),('d','نص','draft')");
    expect(await as(null, "select slug from hadiths_content")).toEqual([{ slug: "p" }]);
    expect(await as(USER, "select slug from hadiths_content")).toEqual([{ slug: "p" }]);
    expect(await as(ADMIN, "select slug from hadiths_content")).toHaveLength(2);
    await expect(as(USER, "insert into hadiths_content (text_ar) values ('x')")).rejects.toThrow(/row-level security/);
    expect(await as(USER, "update hadiths_content set grading_status='sahih' returning id")).toHaveLength(0);
    expect(await as(null, "select id from hadiths_content where publish_status='draft'")).toHaveLength(0);
  });
  it("accepts an admin role set in app_metadata", async () => {
    expect(await as(OTHER, "select slug from hadiths_content", [], { app_metadata: { role: "super_admin" } })).toHaveLength(2);
  });
});
