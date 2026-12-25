import type { Source } from "@/data/sources";
import type { L3 } from "@/data/types";
import type { TimeName } from "./prayer";
import { supabase } from "./supabase";

/** Rows an admin edits. Field names match the database so both backends share one shape. */
export type ContentTable = "hadiths_content" | "announcements" | "content_overrides";
export type GradingStatus = "sahih" | "musahhah" | "hasan" | "daif" | "mawdu" | "unverified";
export type DorarStatus = "verified" | "needs_review" | "weak_flagged" | "fabricated_flagged";
export type PublishStatus = "draft" | "review" | "published" | "archived" | "hidden" | "superseded";

export interface HadithRow {
  id: string; text_ar: string; narrator_companion: string | null; primary_book: string | null; book_ref: string | null;
  grading_status: GradingStatus; verifier_name: string | null; dorar_status: DorarStatus; dorar_notes: string | null;
  dorar_source_url: string | null; publish_status: PublishStatus; superseded_by_id: string | null; last_checked_at: string | null;
}
export interface Announcement {
  id: string; title_ar: string; title_en: string | null; title_fr: string | null; body_ar: string | null; body_en: string | null; body_fr: string | null;
  starts_at: string; ends_at: string; active: boolean;
}
export type OverrideKind = "reciter" | "audio_server" | "prayer_offset" | "challenge";
export interface Override { id: string; kind: OverrideKind; target: string; data: Record<string, unknown>; active: boolean }
export interface AuditLog {
  id: string; admin_email: string; action_type: string; target_table: string; target_id: string;
  before_json: Record<string, unknown> | null; after_json: Record<string, unknown> | null;
  source_reference: string | null; reason: string; created_at: string;
}
export type ReportKind = "text" | "audio" | "grading" | "other";
export interface Report { id: string; kind: ReportKind; target: string; message: string; status: "open" | "resolved" | "dismissed"; created_at: string }
export interface Rows { hadiths_content: HadithRow; announcements: Announcement; content_overrides: Override }

export const CONTROL_KEY = "hg-demo-control";
export interface ControlDb { hadiths_content: HadithRow[]; announcements: Announcement[]; content_overrides: Override[]; audit: AuditLog[]; reports: Report[] }
export const readControl = (): ControlDb =>
  JSON.parse(localStorage.getItem(CONTROL_KEY) ?? "null") ?? { hadiths_content: [], announcements: [], content_overrides: [], audit: [], reports: [] };

export interface PublicContent { hadiths: HadithRow[]; announcements: Announcement[]; overrides: Override[] }
export const EMPTY_CONTENT: PublicContent = { hadiths: [], announcements: [], overrides: [] };
const CACHE = "hg-public";

export const isCurrent = (a: Announcement, now = Date.now()) => a.active && Date.parse(a.starts_at) <= now && now <= Date.parse(a.ends_at);

/** What visitors see: published hadiths, current announcements, active overrides. Falls back to the last copy when offline. */
export async function loadPublic(): Promise<PublicContent> {
  if (!supabase) {
    const d = readControl();
    return {
      hadiths: d.hadiths_content.filter((h) => h.publish_status === "published"),
      announcements: d.announcements.filter((a) => isCurrent(a)), overrides: d.content_overrides.filter((o) => o.active),
    };
  }
  try {
    const [h, a, o] = await Promise.all([
      supabase.from("hadiths_content").select("*").eq("publish_status", "published").order("updated_at", { ascending: false }).limit(500),
      supabase.from("announcements").select("*").eq("active", true).order("starts_at", { ascending: false }).limit(20),
      supabase.from("content_overrides").select("*").eq("active", true).limit(500),
    ]);
    const error = h.error ?? a.error ?? o.error;
    if (error) throw error;
    const content = { hadiths: h.data, announcements: a.data, overrides: o.data } as PublicContent;
    try { localStorage.setItem(CACHE, JSON.stringify(content)); } catch { /* storage is full; the live copy still works */ }
    return content;
  } catch {
    const saved = JSON.parse(localStorage.getItem(CACHE) ?? "null") as PublicContent | null;
    return saved ? { ...saved, announcements: saved.announcements.filter((a) => isCurrent(a)) } : EMPTY_CONTENT;
  }
}

export type Offsets = Partial<Record<TimeName, number>>;
const OFFSET_NAMES: TimeName[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
/** Reads whole minutes within half an hour and drops anything else, so a typing mistake cannot move a prayer far. */
export function cleanOffsets(data: Record<string, unknown>): Offsets {
  return Object.fromEntries(OFFSET_NAMES.flatMap((k) => {
    const n = Number(data[k]);
    return Number.isInteger(n) && n !== 0 && Math.abs(n) <= 30 ? [[k, n]] : [];
  }));
}
export const addOffsets = (a: Offsets, b: Offsets): Offsets => Object.fromEntries(OFFSET_NAMES.map((k) => [k, (a[k] ?? 0) + (b[k] ?? 0)]));

const DORAR = "https://dorar.net/hadith/search?q=";
/** The opening words are enough for a search and survive small wording differences. */
export const dorarSearch = (text: string) => DORAR + encodeURIComponent(
  text.normalize("NFC").replace(/[^\u0621-\u063a\u0641-\u064a\s]/g, "").trim().split(/\s+/).slice(0, 7).join(" "),
);

/** Everything the grading drawer shows. Empty fields are shown as not recorded, never guessed. */
export interface GradingInfo {
  text: string; status: GradingStatus | "quran"; sources?: readonly Source[]; book?: string;
  narrator?: string | null; verifier?: string | null; dorar: DorarStatus; dorarUrl?: string | null; notes?: L3 | string | null; target: string;
}
