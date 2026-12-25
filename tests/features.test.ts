import { beforeEach, describe, expect, it } from "vitest";
import { headingFrom, smoothHeading } from "@/components/QiblaCompass";
import { FEATURED, WARSH_HAFS } from "@/data/reciters";
import { MOROCCO, WILAYAS } from "@/data/places";
import { DEMO_IDS, demoBackend } from "@/lib/backend";
import { makeBackup, restoreBackup } from "@/lib/backup";
import { cleanOffsets, dorarSearch, isCurrent, loadPublic, type Override } from "@/lib/content";
import { applyOffsets, computeDay, upcoming } from "@/lib/prayer";
import { applyOverrides, parseLibrary, recordingOf, sliceQuran, verseTrack } from "@/lib/quran";
import { planReminders } from "@/lib/reminders";
import { zakat } from "@/lib/zakat";
import { useLibrary } from "@/store/library";
import { wirdTarget } from "@/store/progress";
import { useSettings } from "@/store/settings";

beforeEach(() => localStorage.clear());
const HOUR = 3600000;

describe("reciter library", () => {
  const api = { reciters: [{ id: 27, name: "رشيد بلعالية", moshaf: [
    { id: 27, name: "ورش عن نافع - مرتل", server: "https://a/r1/", surah_list: "1,2,114" },
    { id: 261, name: "حفص عن عاصم - مرتل", server: "https://a/r2/", surah_list: "1" },
  ] }] };
  const lib = parseLibrary(api, "ar");
  it("links each mushaf to its real riwaya and surahs", () => {
    expect(lib.map((m) => [m.riwaya, m.riwayaName, m.style, m.surahs.size])).toEqual([["warsh", "ورش عن نافع", "مرتل", 3], ["hafs", "حفص عن عاصم", "مرتل", 1]]);
    expect(recordingOf(lib[0], 2)).toMatchObject({ url: "https://a/r1/002.mp3", riwaya: "warsh", reciter: "رشيد بلعالية" });
  });
  it("applies an admin's fix and added reciter without removing anything", () => {
    const o = (kind: Override["kind"], target: string, data: object) => ({ id: target, kind, target, data, active: true }) as Override;
    const out = applyOverrides(lib, [o("audio_server", "27-27", { server: "https://b/" }), o("reciter", "debbah", { name: "سعيد دباح", server: "https://c/", riwaya: "warsh", surahs: "1، 36, 200" })]);
    expect(out).toHaveLength(3);
    expect(out.find((m) => m.id === "27-27")!.server).toBe("https://b/");
    expect(out[0]).toMatchObject({ reciterId: "x:debbah", riwaya: "warsh" });
    expect([...out[0].surahs]).toEqual([1, 36]);
  });
  it("has unique featured entries, and every Warsh example really differs", () => {
    expect(new Set(FEATURED.map((f) => f.id)).size).toBe(FEATURED.length);
    for (const d of WARSH_HAFS) expect(d.hafs).not.toBe(d.warsh);
  });
  it("uses the smaller file in data saver", () => {
    expect(verseTrack("alafasy", 1, 1).urls[0]).toContain("/128/");
    useSettings.getState().set({ dataSaver: true });
    expect(verseTrack("alafasy", 1, 1).urls[0]).toContain("/64/");
    useSettings.getState().set({ dataSaver: false });
  });
  it("cuts a downloaded Quran by surah, juz and hizb", () => {
    const a = (n: number, juz: number, hizbQuarter: number) => ({ number: n, text: "", numberInSurah: n, juz, hizbQuarter });
    const whole = { data: { surahs: [{ number: 1, ayahs: [a(1, 1, 1)] }, { number: 2, ayahs: [a(1, 1, 4), a(2, 1, 5), a(3, 2, 9)] }] } };
    expect(sliceQuran(whole, "surah", 2)).toHaveLength(3);
    expect(sliceQuran(whole, "juz", 1)).toHaveLength(3);
    expect(sliceQuran(whole, "hizb", 1).map((x) => x.surah!.number)).toEqual([1, 2]);
  });
  it("keeps the place in history, one entry per recording", () => {
    const r = recordingOf(lib[0], 2);
    const { heard } = useLibrary.getState();
    heard(r); heard(r, 95, 600); heard(recordingOf(lib[0], 1)); heard(r);
    expect(useLibrary.getState().history.map((h) => [h.surah, h.position])).toEqual([[2, 95], [1, 0]]);
  });
});

describe("prayer tuning", () => {
  const day = computeDay(WILAYAS[30], "2026-12-25");
  it("moves only the chosen prayers, and the night with them", () => {
    const d = applyOffsets(day, { fajr: 5, maghrib: -3 });
    expect(+d.times.fajr - +day.times.fajr).toBe(5 * 60000);
    expect(+d.times.imsak - +day.times.imsak).toBe(5 * 60000);
    expect(d.times.asr).toEqual(day.times.asr);
    expect(+d.times.midnight - +day.times.midnight).toBe(60000);
  });
  it("ignores corrections that are not whole minutes within half an hour", () => {
    expect(cleanOffsets({ fajr: "4", dhuhr: 0, asr: 31, maghrib: "x", isha: 1.5, other: 3 })).toEqual({ fajr: 4 });
  });
  it("counts to tonight's last third before Fajr, and to the next one after", () => {
    const at = +day.times.lastThird;
    expect(+upcoming([day], "lastThird", new Date(at - 25 * HOUR))!).toBe(at - 24 * HOUR);
    expect(+upcoming([day], "lastThird", new Date(at - 23 * HOUR))!).toBe(at);
  });
  it("gives every Moroccan city Morocco's zone and method", () => {
    for (const c of MOROCCO) { expect(c.tz).toBe("Africa/Casablanca"); expect(c.method).toBe(21); }
  });
  it("plans quiet reminders for the future only, with unique ids", () => {
    const days = Array.from({ length: 8 }, (_, i) => computeDay(WILAYAS[30], `2026-12-${24 + i}`).date).map((d) => computeDay(WILAYAS[30], d));
    const now = new Date("2026-12-25T11:00:00Z");
    const all = planReminders(days, { prayers: true, friday: true, witr: true, lastThird: true }, "ar", now);
    expect(all.every((r) => r.at > now)).toBe(true);
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
    expect(planReminders(days, { prayers: false, friday: false, witr: false, lastThird: false }, "ar", now)).toHaveLength(0);
    // 25 December 2026 is a Friday, but its reminder time has passed, and the next Friday is outside the plan.
    expect(planReminders(days, { prayers: false, friday: true, witr: false, lastThird: false }, "ar", now)).toHaveLength(0);
    expect(planReminders(days, { prayers: false, friday: true, witr: false, lastThird: false }, "ar", new Date("2026-12-24T11:00:00Z"))).toHaveLength(1);
  });
});

describe("compass", () => {
  it("turns through north by the short way and settles on the reading", () => {
    let h = smoothHeading(null, 350);
    for (let i = 0; i < 80; i++) h = smoothHeading(h, 10);
    expect(h).toBeCloseTo(370, 0);
    expect(Math.abs(smoothHeading(100, 101) - 100)).toBeLessThan(0.2);
  });
  it("ignores a heading that is not measured from north", () => expect(headingFrom({ absolute: false, alpha: 20 }, 0)).toBeNull());
});

describe("zakat and wird", () => {
  const base = { cash: 0, gold: 0, silver: 0, goods: 0, owedToYou: 0, debts: 0, goldPrice: 100, silverPrice: 1, basis: "gold" as const };
  it("takes a fortieth from the nisab up", () => {
    expect(zakat({ ...base, cash: 8500 }).due).toBe(212.5);
    expect(zakat({ ...base, cash: 8499 }).due).toBe(0);
    expect(zakat({ ...base, gold: 85, debts: 1 }).due).toBe(0);
    expect(zakat({ ...base, cash: 595, basis: "silver" }).due).toBe(14.875);
    expect(zakat({ ...base, cash: 1e6, goldPrice: 0 })).toMatchObject({ nisab: null, due: 0 });
  });
  it("spreads thirty juz over the plan", () => {
    expect(wirdTarget({ days: 30, start: "2026-12-01" }, "2026-12-01")).toBe(1);
    expect(wirdTarget({ days: 10, start: "2026-12-01" }, "2026-12-02")).toBe(6);
    expect(wirdTarget({ days: 60, start: "2026-12-01" }, "2027-12-01")).toBe(30);
  });
});

describe("backup", () => {
  it("round-trips, and leaves this device's downloads alone", () => {
    localStorage.setItem("hg-progress", JSON.stringify({ state: { khatma: [1, 2] }, version: 0 }));
    localStorage.setItem("hg-library", JSON.stringify({ state: { history: [], downloads: { a: 1 } }, version: 0 }));
    const file = makeBackup();
    expect(file).not.toContain('"a":1');
    localStorage.setItem("hg-progress", JSON.stringify({ state: { khatma: [] }, version: 0 }));
    restoreBackup(file);
    expect(JSON.parse(localStorage.getItem("hg-progress")!).state.khatma).toEqual([1, 2]);
    expect(JSON.parse(localStorage.getItem("hg-library")!).state.downloads).toEqual({ a: 1 });
  });
  it("refuses other files and wrong types", () => {
    for (const bad of ["{}", "null", '{"app":"hidaya","version":1,"data":{}}', '{"app":"hidaya","version":1,"data":{"hg-progress":3}}']) expect(() => restoreBackup(bad)).toThrow();
    localStorage.setItem("hg-progress", JSON.stringify({ state: { khatma: [3] }, version: 0 }));
    restoreBackup('{"app":"hidaya","version":1,"data":{"hg-progress":{"state":{"khatma":"x"},"version":0}}}');
    expect(JSON.parse(localStorage.getItem("hg-progress")!).state.khatma).toEqual([3]);
  });
});

describe("demo control plane", () => {
  const checked = { text_ar: "نص", primary_book: "صحيح البخاري", book_ref: "1", grading_status: "sahih", dorar_status: "verified", dorar_source_url: "https://dorar.net/h/x", publish_status: "published" };
  it("publishes only checked hadiths, logs, and rolls back", async () => {
    const admin = demoBackend(DEMO_IDS.admin);
    await expect(demoBackend(DEMO_IDS.user).save("hadiths_content", null, checked, "reason")).rejects.toThrow(/admin/);
    await expect(admin.save("hadiths_content", null, checked, "")).rejects.toThrow(/reason/);
    await expect(admin.save("hadiths_content", null, { ...checked, dorar_source_url: "https://evil.test/" }, "reason")).rejects.toThrow(/dorar/);
    await admin.save("hadiths_content", null, checked, "reason");
    const [h] = await admin.list("hadiths_content");
    await admin.save("hadiths_content", h.id, { text_ar: "خطأ" }, "edit it");
    await admin.rollback((await admin.auditLogs())[0].id, "undo it");
    expect((await loadPublic()).hadiths[0].text_ar).toBe("نص");
    expect((await admin.auditLogs()).map((l) => l.action_type)).toEqual(["ROLLBACK", "UPDATE", "CREATE"]);
  });
  it("voids a star entry without lowering the count", async () => {
    const admin = demoBackend(DEMO_IDS.admin);
    const n = await admin.grantStars(DEMO_IDS.user, 1, "by mistake", "");
    await admin.voidStar((await admin.logs())[0].id, "wrong person");
    expect((await admin.profile(DEMO_IDS.user)).stars_count).toBe(n);
    expect((await admin.logs())[0].void_reason).toBe("wrong person");
  });
  it("takes a report and closes it", async () => {
    await demoBackend(DEMO_IDS.user).report("audio", "surah:2", "no sound");
    const admin = demoBackend(DEMO_IDS.admin);
    const [r] = await admin.reports();
    await admin.closeReport(r.id, "resolved", "fixed it");
    expect((await admin.reports())[0].status).toBe("resolved");
  });
  it("ends announcements by themselves", () => {
    const a = { id: "1", title_ar: "x", title_en: null, title_fr: null, body_ar: null, body_en: null, body_fr: null, active: true, starts_at: "2026-01-01T00:00:00Z", ends_at: "2026-01-02T00:00:00Z" };
    expect(isCurrent(a, Date.parse("2026-01-01T12:00:00Z"))).toBe(true);
    expect(isCurrent(a, Date.parse("2026-01-03T00:00:00Z"))).toBe(false);
  });
  it("searches Dorar by the opening words without marks", () => expect(decodeURIComponent(dorarSearch("إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا"))).toMatch(/q=إنما الأعمال بالنيات وإنما$/));
});
