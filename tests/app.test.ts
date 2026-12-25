import { beforeEach, describe, expect, it } from "vitest";
import { citedNumber } from "../src/lib/hadith";
import { verseCount } from "../src/lib/i18n";
import { ADHKAR, DHIKR_CATEGORIES } from "../src/data/adhkar";
import { ASBAB } from "../src/data/asbab";
import { AQEEDAH, FIQH, FIQH_TOPICS } from "../src/data/fiqh";
import { HADITH_BOOKS } from "../src/data/hadithBooks";
import { WILAYAS } from "../src/data/places";
import { QUIZ } from "../src/data/quiz";
import { QUOTES, VERSES_OF_DAY } from "../src/data/quotes";
import { STORIES } from "../src/data/stories";
import { SURAHS, TOTAL_VERSES } from "../src/data/surahs";
import { headingFrom } from "../src/components/QiblaCompass";
import { DEMO_IDS, demoBackend, type Profile } from "../src/lib/backend";
import { hijriParts } from "../src/lib/dates";
import { resolvePlace } from "../src/lib/location";
import { computeDay, dateIn, formatCountdown, nextPrayer, qiblaBearing, nightTimes } from "../src/lib/prayer";
import { stripBasmala, verseTrack } from "../src/lib/quran";
import { splitForSpeech } from "../src/lib/speech";
import { htmlToParagraphs } from "../src/lib/tafsir";
import { dayKey, normalize } from "../src/lib/utils";
import { mergeProfile } from "../src/store/auth";
import { streak } from "../src/store/progress";

const profile = (p: Partial<Profile>): Profile => ({
  id: "a", email: null, full_name: null, avatar_url: null, role: "user", stars_count: 5, total_time_seconds: 0, selected_wilaya: null, last_seen: null, ...p,
});

describe("stars only go up", () => {
  it("celebrates a real increase", () => expect(mergeProfile(profile({}), profile({ stars_count: 6 }))).toMatchObject({ gained: true, profile: { stars_count: 6 } }));
  it("ignores a stale lower count but keeps other fields fresh", () =>
    expect(mergeProfile(profile({}), profile({ stars_count: 3, total_time_seconds: 90 }))).toMatchObject({ gained: false, profile: { stars_count: 5, total_time_seconds: 90 } }));
  it("does not celebrate the first load or another account", () => {
    expect(mergeProfile(null, profile({})).gained).toBe(false);
    expect(mergeProfile(profile({}), profile({ id: "b", stars_count: 9 })).gained).toBe(false);
  });
});

describe("demo backend follows the database rules", () => {
  beforeEach(() => localStorage.clear());
  it("only lets an admin award, and logs it", async () => {
    await expect(demoBackend(DEMO_IDS.user).grantStars(DEMO_IDS.user, 1, "reason", "")).rejects.toThrow(/admin/);
    const admin = demoBackend(DEMO_IDS.admin);
    const before = (await admin.profile(DEMO_IDS.user)).stars_count;
    expect(await admin.grantStars(DEMO_IDS.user, 2, "أحسنت", "ختمة")).toBe(before + 2);
    await expect(admin.grantStars(DEMO_IDS.user, -1, "reason", "")).rejects.toThrow(/Invalid/);
    expect((await admin.auditLogs())[0]).toMatchObject({ action_type: "GRANT_STARS", reason: "أحسنت", source_reference: "ختمة" });
    expect((await admin.logs())[0]).toMatchObject({ user_id: DEMO_IDS.user, note: "+2 أحسنت" });
  });
  it("allows one graded quiz a day", async () => {
    const b = demoBackend(DEMO_IDS.user);
    const answers = Object.fromEntries((await b.dailyQuiz()).map((q) => [q.id, QUIZ.find((x) => x.id === q.id)!.answer]));
    expect(await b.submitQuiz(answers)).toMatchObject({ score: 5, awarded: true });
    await expect(b.submitQuiz(answers)).rejects.toThrow(/already played/);
  });
});

describe("prayer", () => {
  const oran = WILAYAS[30];
  it("keeps times in order in every wilaya, summer and winter", () => {
    for (const w of WILAYAS) for (const date of ["2026-06-21", "2026-12-21"]) {
      const { times: t } = computeDay(w, date);
      const order = [t.imsak, t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha, t.midnight, t.lastThird].map(Number);
      expect(order, `${w.name[1]} ${date}`).toEqual([...order].sort((a, b) => a - b));
      expect(order.some(Number.isNaN)).toBe(false);
    }
  });
  it("rolls over to tomorrow's Fajr after Isha", () => {
    const days = ["2026-12-24", "2026-12-25"].map((d) => computeDay(oran, d));
    const next = nextPrayer(days, new Date(days[0].times.isha.getTime() + 1000));
    expect(next).toEqual({ name: "fajr", at: days[1].times.fajr });
  });
  it("takes the date from the chosen place, across month ends", () => {
    const now = new Date("2026-12-31T23:30:00Z"); // already 00:30 in Algiers
    expect(dateIn("Africa/Algiers", now)).toBe("2027-01-01");
    expect(dateIn("America/New_York", now, 1)).toBe("2027-01-01");
  });
  it("points to Makkah", () => {
    expect(qiblaBearing(oran.lat, oran.lng)).toBeCloseTo(100, -1);
    expect(qiblaBearing(31.95, 35.93)).toBeCloseTo(161, 0); // Amman, published value 160-161°
  });
  it("formats the countdown", () => expect(formatCountdown(3_725_000)).toBe("01:02:05"));
  it("reads iPhone and Android compasses", () => {
    expect(headingFrom({ webkitCompassHeading: 90, absolute: false, alpha: 10 }, 0)).toBe(90);
    expect(headingFrom({ absolute: true, alpha: 270 }, 0)).toBe(90);
    expect(headingFrom({ absolute: false, alpha: 270 }, 0)).toBeNull();
  });
});

describe("location and dates", () => {
  it("names the nearest place for GPS, including Bir El Djir", () => {
    expect(resolvePlace({ kind: "gps", lat: 35.721, lng: -0.55 }).name[1]).toMatch(/Bir El Djir/);
    expect(resolvePlace({ kind: "gps", lat: 35.7, lng: -0.64 }).name[1]).toBe("Oran");
    expect(resolvePlace({ kind: "gps", lat: -33.9, lng: 151.2 }).method).toBeUndefined();
  });
  it("matches a known Hijri date and applies the adjustment", () => {
    const noon = new Date("2025-03-01T12:00:00Z"); // 1 Ramadan 1446, Umm al-Qura
    expect(hijriParts(noon, 0, "UTC")).toEqual({ day: 1, month: 9, year: 1446 });
    expect(hijriParts(noon, 1, "UTC").day).toBe(2);
  });
  it("counts streaks and survives a day not started yet", () => {
    const today = new Date(2026, 11, 24);
    const day = (n: number) => dayKey(new Date(2026, 11, n));
    const s = { count: 1, completed: 0 };
    expect(streak({ [day(23)]: s, [day(22)]: s, [day(20)]: s }, today)).toBe(2);
    expect(streak({}, today)).toBe(0);
  });
});

describe("quran", () => {
  it("has 114 surahs and 6236 verses", () => {
    expect(SURAHS).toHaveLength(114);
    expect(TOTAL_VERSES).toBe(6236);
  });
  it("numbers verses across the whole Quran for audio", () => {
    expect(verseTrack("alafasy", 2, 255).urls[0]).toMatch(/\/128\/ar\.alafasy\/262\.mp3$/);
    expect(verseTrack("ghamdi", 114, 6).urls).toEqual(["https://everyayah.com/data/Ghamadi_40kbps/114006.mp3"]);
  });
  it("removes the Basmala only where the API adds it", () => {
    const b = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
    expect(stripBasmala(`\ufeff${b} الٓمٓ`, 2, 1)).toBe("الٓمٓ");
    expect(stripBasmala(b, 1, 1)).toBe(b);
    expect(stripBasmala("تَبَٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ", 67, 1)).toBe("تَبَٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ");
  });
});

describe("text", () => {
  it("splits speech without losing words", () => {
    const text = "قال رسول الله ".repeat(60) + "انتهى. جملة ثانية؟ نعم";
    const parts = splitForSpeech(text);
    expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(180);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(text.replace(/\s+/g, " "));
  });
  it("ignores diacritics and alef forms in search", () => expect(normalize("ٱلرَّحْمَةُ الأُولَى")).toBe(normalize("الرحمه الاولي")));
  it("never lets tafsir HTML through", () => expect(htmlToParagraphs('<h2>A</h2><p>B<script>alert(1)</script></p><img src=x onerror=1>')).not.toContain("<img"));
});

describe("content is complete and well formed", () => {
  const range = (s: number, from: number, to: number) => s >= 1 && s <= 114 && from >= 1 && from <= to && to <= SURAHS[s - 1].verses;
  it("quran references exist", () => {
    const refs = [...ADHKAR, ...ASBAB, ...FIQH, ...AQEEDAH].flatMap((x) => x.sources).concat(QUOTES.map((q) => q.source)).filter(([id]) => id === "quran");
    for (const [, ref] of refs) {
      const m = String(ref).match(/^(\d+):(\d+)(?:-(\d+))?$/)!;
      expect(range(+m[1], +m[2], +(m[3] ?? m[2])), String(ref)).toBe(true);
    }
    for (const c of STORIES.flatMap((s) => s.chapters)) if (c.quran) expect(range(...c.quran), c.title[1]).toBe(true);
    for (const a of ASBAB) expect(range(a.surah, a.from, a.to), a.id).toBe(true);
    for (const [s, a] of VERSES_OF_DAY) expect(range(s, a, a)).toBe(true);
  });
  it("ids are unique", () => {
    for (const ids of [ADHKAR, ASBAB, STORIES, QUIZ, QUOTES, [...FIQH, ...AQEEDAH]].map((l) => l.map((x) => x.id))) expect(new Set(ids).size).toBe(ids.length);
  });
  it("covers what the brief lists", () => {
    expect(WILAYAS.map((w) => w.code)).toEqual(Array.from({ length: 58 }, (_, i) => i + 1));
    expect(DHIKR_CATEGORIES.length).toBeGreaterThanOrEqual(15);
    for (const c of DHIKR_CATEGORIES) expect(ADHKAR.some((d) => d.cats.includes(c.id)), c.id).toBe(true);
    for (const d of ADHKAR) for (const c of d.cats) expect(DHIKR_CATEGORIES.some((x) => x.id === c), `${d.id} ${c}`).toBe(true);
    for (const t of FIQH_TOPICS) expect(FIQH.some((l) => l.topic === t.id)).toBe(true);
    expect([HADITH_BOOKS.bukhari.length, HADITH_BOOKS.muslim.length]).toEqual([97, 56]);
  });
  it("quiz answers point at an option", () => { for (const q of QUIZ) expect(q.options[q.answer], q.id).toBeDefined(); });
});

describe("Arabic verse counts", () => {
  it("uses the plural only for 3 to 10", () => {
    expect(verseCount(7, "ar")).toBe("7 آيات");
    expect(verseCount(286, "ar")).toBe("286 آية");
    expect(verseCount(110, "ar")).toBe("110 آيات");
  });
});

describe("hadith numbers", () => {
  it("shows the cited number and falls back when the service has none", () => {
    expect(citedNumber({ hadithnumber: 93, arabicnumber: 8.01 })).toBe(8);
    expect(citedNumber({ hadithnumber: 1, arabicnumber: 1 })).toBe(1);
    expect(citedNumber({ hadithnumber: 12 })).toBe(12);
  });
});

describe("night times", () => {
  it("splits the night between Maghrib and Fajr, not sunrise", () => {
    const { midnight, lastThird } = nightTimes(new Date("2026-12-24T18:00:00+01:00"), new Date("2026-12-24T06:00:00+01:00"));
    expect(midnight).toEqual(new Date("2026-12-25T00:00:00+01:00"));
    expect(lastThird).toEqual(new Date("2026-12-25T02:00:00+01:00"));
  });
});
