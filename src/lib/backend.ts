import type { SupabaseClient } from "@supabase/supabase-js";
import { QUIZ, type QuizQuestion } from "@/data/quiz";
import type { L3 } from "@/data/types";
import { dayKey } from "./utils";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: "user" | "admin";
  stars_count: number;
  total_time_seconds: number;
  selected_wilaya: string | null;
  last_seen: string | null;
}
export interface StarLog { id: string; user_id: string; admin_id: string | null; note: string | null; created_at: string; user_name: string; admin_name: string | null }
export interface Kpis { total_users: number; online_now: number; total_seconds: number; total_stars: number }
export interface UserFilter { search: string; wilaya: string; onlineOnly: boolean; page: number }
export interface QuizItem { id: string; question: L3; options: L3[] }
export interface QuizResult { score: number; total: number; awarded: boolean; answers: Record<string, number> }

export const PAGE_SIZE = 20;
export const ONLINE_WINDOW_MS = 90_000;
export const isOnline = (p: Pick<Profile, "last_seen">, now = Date.now()) => !!p.last_seen && now - new Date(p.last_seen).getTime() < ONLINE_WINDOW_MS;

export interface Backend {
  profile(id: string): Promise<Profile>;
  heartbeat(): Promise<void>;
  setWilaya(id: string, code: string): Promise<void>;
  awardStar(userId: string, note: string): Promise<number>;
  kpis(): Promise<Kpis>;
  users(f: UserFilter): Promise<{ rows: Profile[]; total: number }>;
  logs(): Promise<StarLog[]>;
  quizPlayedToday(id: string): Promise<boolean>;
  dailyQuiz(): Promise<QuizItem[]>;
  submitQuiz(answers: Record<string, number>): Promise<QuizResult>;
  /** Fires with the new row whenever this user's profile changes. */
  onProfile(id: string, cb: (p: Profile) => void, onReady?: () => void): () => void;
  /** Fires when anything the dashboard shows has changed. */
  onAdminChange(cb: () => void): () => void;
}

const algiersDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers" }).format(new Date());

// ───────── Supabase ─────────
export function supabaseBackend(db: SupabaseClient): Backend {
  const COLS = "id,email,full_name,avatar_url,role,stars_count,total_time_seconds,selected_wilaya,last_seen";
  const rpc = async <T,>(fn: string, args?: object): Promise<T> => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw error;
    return data as T;
  };
  return {
    async profile(id) {
      const { data, error } = await db.from("profiles").select(COLS).eq("id", id).single();
      if (error) throw error;
      return data as Profile;
    },
    heartbeat: () => rpc("heartbeat"),
    async setWilaya(id, code) {
      const { error } = await db.from("profiles").update({ selected_wilaya: code }).eq("id", id);
      if (error) throw error;
    },
    awardStar: (p_user_id, p_note) => rpc("award_motivational_star", { p_user_id, p_note }),
    kpis: () => rpc("admin_kpis"),
    async users({ search, wilaya, onlineOnly, page }) {
      let q = db.from("profiles").select(COLS, { count: "exact" });
      const term = search.trim().replace(/[\\"%_*]/g, ""); // characters with meaning inside a PostgREST pattern
      if (term) q = q.or(`full_name.ilike."%${term}%",email.ilike."%${term}%"`);
      if (wilaya) q = q.eq("selected_wilaya", wilaya);
      if (onlineOnly) q = q.gt("last_seen", new Date(Date.now() - ONLINE_WINDOW_MS).toISOString());
      const { data, count, error } = await q
        .order("last_seen", { ascending: false, nullsFirst: false }).order("id")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data as Profile[], total: count ?? 0 };
    },
    async logs() {
      const { data, error } = await db
        .from("star_logs")
        .select("id,user_id,admin_id,note,created_at,user:profiles!star_logs_user_id_fkey(full_name,email),admin:profiles!star_logs_admin_id_fkey(full_name,email)")
        .order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      type Person = { full_name: string | null; email: string | null } | null;
      return (data as unknown as (Omit<StarLog, "user_name" | "admin_name"> & { user: Person; admin: Person })[]).map(({ user, admin, ...log }) => ({
        ...log,
        user_name: user?.full_name ?? user?.email ?? "",
        admin_name: admin ? (admin.full_name ?? admin.email) : null,
      }));
    },
    async quizPlayedToday(id) {
      const { data, error } = await db.from("quiz_attempts").select("quiz_date").eq("user_id", id).eq("quiz_date", algiersDay()).maybeSingle();
      if (error) throw error;
      return !!data;
    },
    dailyQuiz: () => rpc("get_daily_quiz"),
    submitQuiz: (p_answers) => rpc("submit_daily_quiz", { p_answers }),
    onProfile(id, cb, onReady) {
      const channel = db
        .channel(`profile:${id}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${id}` }, (e) => cb(e.new as Profile))
        .subscribe((status) => status === "SUBSCRIBED" && onReady?.());
      return () => void db.removeChannel(channel);
    },
    onAdminChange(cb) {
      const channel = db
        .channel("admin")
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, cb)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "star_logs" }, cb)
        .subscribe();
      return () => void db.removeChannel(channel);
    },
  };
}

// ───────── Local demo ─────────
interface DemoDb { profiles: Profile[]; logs: StarLog[]; quizDay: Record<string, string> }
const KEY = "hg-demo";
export const DEMO_IDS = { user: "demo-user", admin: "demo-admin" };

function seed(): DemoDb {
  const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  const p = (id: string, full_name: string, wilaya: string, stars: number, time: number, seen: number, role: Profile["role"] = "user"): Profile => ({
    id, full_name, email: `${id}@example.com`, avatar_url: null, role, stars_count: stars, total_time_seconds: time, selected_wilaya: wilaya, last_seen: ago(seen),
  });
  return {
    profiles: [
      p(DEMO_IDS.admin, "مدير تجريبي", "31", 0, 41200, 0, "admin"), p(DEMO_IDS.user, "مستخدم تجريبي", "31", 3, 9300, 1),
      p("demo-3", "Demo Amina", "16", 12, 86400, 0.5), p("demo-4", "Demo Yacine", "25", 7, 32100, 45), p("demo-5", "Demo Sara", "13", 1, 1500, 2880),
    ],
    logs: [{ id: "seed", user_id: "demo-3", admin_id: DEMO_IDS.admin, note: "بارك الله فيك", created_at: ago(120), user_name: "Demo Amina", admin_name: "مدير تجريبي" }],
    quizDay: {},
  };
}

/** The five questions for a day. The live server picks its own five; this only needs to be stable. */
export function pickDaily(day: string, from: QuizQuestion[] = QUIZ): QuizQuestion[] {
  const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  return [...from].sort((a, b) => hash(day + a.id) - hash(day + b.id)).slice(0, 5);
}

/** Same interface over localStorage, with the same rules: awards need an admin and stars only go up. */
export function demoBackend(uid: string): Backend {
  const read = (): DemoDb => JSON.parse(localStorage.getItem(KEY) ?? "null") ?? seed();
  const listeners = new Set<() => void>();
  const write = (next: DemoDb) => {
    const before = read();
    for (const p of next.profiles) {
      const old = before.profiles.find((o) => o.id === p.id);
      if (old && p.stars_count < old.stars_count) throw new Error("stars_count can never decrease");
    }
    localStorage.setItem(KEY, JSON.stringify(next));
    listeners.forEach((l) => l());
  };
  const requireAdmin = (d: DemoDb) => {
    if (d.profiles.find((p) => p.id === uid)?.role !== "admin") throw new Error("admin role required");
  };
  const addStar = (d: DemoDb, id: string, admin: string | null, note: string | null) => {
    const user = d.profiles.find((p) => p.id === id)!;
    user.stars_count++;
    d.logs.unshift({
      id: crypto.randomUUID(), user_id: id, admin_id: admin, note, created_at: new Date().toISOString(),
      user_name: user.full_name ?? "", admin_name: d.profiles.find((p) => p.id === admin)?.full_name ?? null,
    });
    return user.stars_count;
  };
  const listen = (cb: () => void) => {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  };
  return {
    profile: async (id) => read().profiles.find((p) => p.id === id)!,
    async heartbeat() {
      const d = read();
      const me = d.profiles.find((p) => p.id === uid)!;
      const elapsed = me.last_seen ? (Date.now() - new Date(me.last_seen).getTime()) / 1000 : 0;
      me.total_time_seconds += Math.floor(Math.min(30, Math.max(0, elapsed)));
      me.last_seen = new Date().toISOString();
      write(d);
    },
    async setWilaya(id, code) {
      const d = read();
      d.profiles.find((p) => p.id === id)!.selected_wilaya = code;
      write(d);
    },
    async awardStar(id, note) {
      const d = read();
      requireAdmin(d);
      const n = addStar(d, id, uid, note.trim() || null);
      write(d);
      return n;
    },
    async kpis() {
      const { profiles } = read();
      return {
        total_users: profiles.length,
        online_now: profiles.filter((p) => isOnline(p)).length,
        total_seconds: profiles.reduce((n, p) => n + p.total_time_seconds, 0),
        total_stars: profiles.reduce((n, p) => n + p.stars_count, 0),
      };
    },
    async users({ search, wilaya, onlineOnly, page }) {
      const s = search.trim().toLowerCase();
      const rows = read().profiles.filter((p) =>
        (!s || `${p.full_name} ${p.email}`.toLowerCase().includes(s)) && (!wilaya || p.selected_wilaya === wilaya) && (!onlineOnly || isOnline(p)),
      );
      return { rows: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), total: rows.length };
    },
    logs: async () => read().logs.slice(0, 50),
    quizPlayedToday: async (id) => read().quizDay[id] === dayKey(),
    dailyQuiz: async () => pickDaily(dayKey()).map(({ id, question, options }) => ({ id, question, options })),
    async submitQuiz(answers) {
      const d = read();
      if (d.quizDay[uid] === dayKey()) throw new Error("already played today");
      const quiz = pickDaily(dayKey());
      const score = quiz.filter((q) => answers[q.id] === q.answer).length;
      d.quizDay[uid] = dayKey();
      if (score >= 4) addStar(d, uid, null, `Daily quiz ${score}/${quiz.length}`);
      write(d);
      return { score, total: quiz.length, awarded: score >= 4, answers: Object.fromEntries(quiz.map((q) => [q.id, q.answer])) };
    },
    onProfile: (id, cb) => listen(() => cb(read().profiles.find((p) => p.id === id)!)),
    onAdminChange: listen,
  };
}
