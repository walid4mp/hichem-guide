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

async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [uid ?? ""]);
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
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    create publication supabase_realtime;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  const files = ["20261224000000_init", "20261224000100_seed_quiz"].map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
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
