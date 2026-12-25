import { Plus } from "lucide-react";
import { useState } from "react";
import { AnnouncementCard } from "@/components/AnnouncementBanner";
import { Async, Empty } from "@/components/common";
import { DORAR_TEXT, GradingBadge } from "@/components/Grading";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { CITIES, MOROCCO, TOWNS, WILAYAS } from "@/data/places";
import type { Backend, SaveAction } from "@/lib/backend";
import { type Announcement, cleanOffsets, type ContentTable, type DorarStatus, type GradingStatus, type HadithRow, type Override, type OverrideKind, type PublishStatus, type Rows } from "@/lib/content";
import { GRADES } from "@/data/sources";
import { useLoad } from "@/lib/fetch";
import { LOCALE, type TKey, useT } from "@/lib/i18n";
import { usePublic } from "@/store/content";
import { EditDialog, type Field, type Values } from "./EditDialog";

export interface PanelProps { backend: Backend }

export function useTable<T extends ContentTable>(backend: Backend, table: T) {
  const [version, setVersion] = useState(0);
  const state = useLoad<Rows[T][]>(`${table}:${version}`, () => backend.list(table));
  /** Reloads the list here and what visitors see in the app. */
  const refresh = () => { setVersion((n) => n + 1); void usePublic.getState().refresh(); };
  return { state, refresh };
}

const empty = (s?: string) => s?.trim() || null;
const GRADING: GradingStatus[] = ["unverified", "sahih", "musahhah", "hasan", "daif", "mawdu"];
const PUBLISH: PublishStatus[] = ["draft", "review", "published", "archived", "hidden", "superseded"];
export const ACTIONS: Record<SaveAction, TKey> = { GRADE_HADITH: "actGrade", DORAR_VERIFY: "actDorar", FIX_ERROR: "actFix", UPDATE: "actUpdate" };
const useGrade = () => {
  const { t, pick } = useT();
  return (g: GradingStatus) => (g === "sahih" || g === "hasan" ? pick(GRADES[g]) : t(g));
};

export function HadithEditor({ backend, row, others, onClose, onSaved }: PanelProps & { row: HadithRow | null; others: HadithRow[]; onClose: () => void; onSaved: () => void }) {
  const { t } = useT();
  const grade = useGrade();
  const fields: Field[] = [
    { key: "text_ar", label: t("textAr"), kind: "area", required: true, dir: "rtl" },
    { key: "narrator_companion", label: t("narrator") }, { key: "primary_book", label: t("sourceBook") }, { key: "book_ref", label: t("bookRef") },
    { key: "grading_status", label: t("grade"), kind: "select", options: GRADING.map((g) => [g, grade(g)]) }, { key: "verifier_name", label: t("verifier") },
    { key: "dorar_status", label: t("dorarStatus"), kind: "select", options: (Object.keys(DORAR_TEXT) as DorarStatus[]).map((k) => [k, t(DORAR_TEXT[k])]) },
    { key: "dorar_source_url", label: t("dorarUrl"), dir: "ltr" }, { key: "dorar_notes", label: t("scholarNotes"), kind: "area" },
    { key: "publish_status", label: t("publishState"), kind: "select", options: PUBLISH.map((p) => [p, t(p)]), hint: t("publishRule") },
    ...(row ? [
      { key: "superseded_by_id", label: t("supersededBy"), kind: "select", options: [["", t("none")], ...others.filter((o) => o.id !== row.id).map((o): [string, string] => [o.id, o.text_ar.slice(0, 60)])] },
      { key: "action", label: t("actionType"), kind: "select", options: Object.entries(ACTIONS).map(([k, v]) => [k, t(v)]) },
    ] as Field[] : []),
  ];
  const initial: Values = { grading_status: "unverified", dorar_status: "needs_review", publish_status: "draft", action: "UPDATE", ...Object.fromEntries(Object.entries(row ?? {}).map(([k, v]) => [k, v ?? ""])) };
  return (
    <EditDialog title={t(row ? "edit" : "addHadith")} fields={fields} initial={initial} withSource onClose={onClose} onSubmit={async (v, reason, source) => {
      const checked = v.action === "GRADE_HADITH" || v.action === "DORAR_VERIFY";
      await backend.save("hadiths_content", row?.id ?? null, {
        text_ar: v.text_ar.trim(), narrator_companion: empty(v.narrator_companion), primary_book: empty(v.primary_book), book_ref: empty(v.book_ref),
        grading_status: v.grading_status, verifier_name: empty(v.verifier_name), dorar_status: v.dorar_status, dorar_source_url: empty(v.dorar_source_url),
        dorar_notes: empty(v.dorar_notes), publish_status: v.publish_status, superseded_by_id: empty(v.superseded_by_id), ...(checked && { last_checked_at: new Date().toISOString() }),
      }, reason, v.action as SaveAction, source);
      onSaved();
    }} />
  );
}

export function HadithRowCard({ h, onEdit }: { h: HadithRow; onEdit: () => void }) {
  const { t, sep } = useT();
  const book = [h.primary_book, h.book_ref].filter(Boolean).join(sep);
  return (
    <Card>
      <p lang="ar" dir="rtl" className="arabic line-clamp-3 text-lg">{h.text_ar}</p>
      <p className="mt-1 text-sm text-muted-foreground">{book || t("notRecorded")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <GradingBadge info={{ text: h.text_ar, status: h.grading_status, book, narrator: h.narrator_companion, verifier: h.verifier_name, dorar: h.dorar_status, dorarUrl: h.dorar_source_url, notes: h.dorar_notes, target: `reviewed:${h.id}` }} />
        <span className="me-auto text-sm font-semibold">{t(h.publish_status)}</span>
        <Button size="sm" variant="outline" onClick={onEdit}>{t("edit")}</Button>
      </div>
    </Card>
  );
}

export function HadithPanel({ backend }: PanelProps) {
  const { t } = useT();
  const { state, refresh } = useTable(backend, "hadiths_content");
  const [editing, setEditing] = useState<HadithRow | "new" | null>(null);
  const [status, setStatus] = useState("");
  return (
    <div className="space-y-4">
      <div className="flex gap-2"><Select wrapperClassName="flex-1" aria-label={t("publishState")} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t("publishState")}</option>{PUBLISH.map((p) => <option key={p} value={p}>{t(p)}</option>)}</Select>
        <Button onClick={() => setEditing("new")}><Plus className="size-4" />{t("addHadith")}</Button></div>
      <Async state={state}>
        {(list) => {
          const shown = list.filter((h) => !status || h.publish_status === status);
          return <>{shown.length ? <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{shown.map((h) => <li key={h.id}><HadithRowCard h={h} onEdit={() => setEditing(h)} /></li>)}</ul> : <Empty>{t("noItems")}</Empty>}
            {editing && <HadithEditor backend={backend} row={editing === "new" ? null : editing} others={list} onClose={() => setEditing(null)} onSaved={refresh} />}</>;
        }}
      </Async>
    </div>
  );
}

/** datetime-local fields hold local time without a zone. */
const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function AnnouncementPanel({ backend }: PanelProps) {
  const { t, lang } = useT();
  const { state, refresh } = useTable(backend, "announcements");
  const [editing, setEditing] = useState<Announcement | "new" | null>(null);
  const date = (iso: string) => new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const status = (a: Announcement): TKey => (!a.active ? "inactive" : Date.parse(a.ends_at) < Date.now() ? "expired" : Date.parse(a.starts_at) > Date.now() ? "scheduled" : "liveNow");
  const fields: Field[] = [
    { key: "title_ar", label: t("titleAr"), required: true, max: 120, dir: "rtl" }, { key: "body_ar", label: t("bodyAr"), kind: "area", max: 600, dir: "rtl" },
    { key: "title_en", label: t("titleEn"), max: 120, dir: "ltr" }, { key: "body_en", label: t("bodyEn"), kind: "area", max: 600, dir: "ltr" },
    { key: "title_fr", label: t("titleFr"), max: 120, dir: "ltr" }, { key: "body_fr", label: t("bodyFr"), kind: "area", max: 600, dir: "ltr" },
    { key: "starts_at", label: t("startsAt"), kind: "date", required: true }, { key: "ends_at", label: t("endsAt"), kind: "date", required: true },
    { key: "active", label: t("active"), kind: "select", options: [["true", t("active")], ["false", t("inactive")]] },
  ];
  const row = editing === "new" ? null : editing;
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing("new")}><Plus className="size-4" />{t("addAnnouncement")}</Button>
      <Async state={state}>
        {(list) => list.length ? (
          <ul className="space-y-3">{list.map((a) => <li key={a.id}><Card><h3 dir="auto" className="font-bold break-words">{a.title_ar}</h3><p className="text-sm text-muted-foreground">{t("startsAt")} {date(a.starts_at)}<br />{t("endsAt")} {date(a.ends_at)}</p>
            <div className="mt-2 flex items-center justify-between"><span className="text-sm font-semibold">{t(status(a))}</span><Button size="sm" variant="outline" onClick={() => setEditing(a)}>{t("edit")}</Button></div></Card></li>)}</ul>
        ) : <Empty>{t("noItems")}</Empty>}
      </Async>
      {editing && (
        <EditDialog title={t(row ? "edit" : "addAnnouncement")} fields={fields} onClose={() => setEditing(null)}
          initial={row ? { ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")])), starts_at: toLocal(row.starts_at), ends_at: toLocal(row.ends_at) }
            : { active: "true", starts_at: toLocal(new Date().toISOString()), ends_at: toLocal(new Date(Date.now() + 86400000).toISOString()) }}
          preview={(v) => <AnnouncementCard item={{ title_ar: v.title_ar || t("titleAr"), title_en: v.title_en, title_fr: v.title_fr, body_ar: v.body_ar, body_en: v.body_en, body_fr: v.body_fr }} />}
          onSubmit={async (v, reason) => {
            await backend.save("announcements", row?.id ?? null, {
              title_ar: v.title_ar.trim(), title_en: empty(v.title_en), title_fr: empty(v.title_fr), body_ar: empty(v.body_ar), body_en: empty(v.body_en), body_fr: empty(v.body_fr),
              starts_at: new Date(v.starts_at).toISOString(), ends_at: new Date(v.ends_at).toISOString(), active: v.active === "true",
            }, reason);
            refresh();
          }} />
      )}
    </div>
  );
}

const KINDS: Record<OverrideKind, TKey> = { reciter: "kindReciter", audio_server: "kindAudio", prayer_offset: "kindPrayer", challenge: "kindChallenge" };

export function OverrideEditor({ backend, kind, row, initial, onClose, onSaved }: PanelProps & { kind: OverrideKind; row?: Override; initial?: Values; onClose: () => void; onSaved: () => void }) {
  const { t, pick } = useT();
  const server: Field = { key: "server", label: t("audioServer"), required: true, dir: "ltr", hint: t("audioServerHint") };
  const fields: Record<OverrideKind, Field[]> = {
    reciter: [
      { key: "target", label: t("reciterId"), required: true, dir: "ltr", max: 60 }, { key: "name", label: t("reciterName"), required: true }, server,
      { key: "riwaya", label: t("riwaya"), kind: "select", options: [["hafs", t("hafs")], ["warsh", t("warsh")], ["other", t("otherRiwayat")]] },
      { key: "surahs", label: t("surahList"), dir: "ltr" },
    ],
    audio_server: [{ key: "target", label: t("mushafId"), required: true, dir: "ltr" }, server],
    prayer_offset: [
      { key: "target", label: t("place"), kind: "select", options: [...WILAYAS, ...TOWNS, ...MOROCCO, ...CITIES].map((p) => [p.id, pick(p.name)]) },
      ...(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const).map((k): Field => ({ key: k, label: t(k), kind: "number", min: -30, max: 30, dir: "ltr" })),
    ],
    challenge: [{ key: "ar", label: t("challengeAr"), required: true, dir: "rtl", max: 200 }, { key: "en", label: t("challengeEn"), dir: "ltr", max: 200 }, { key: "fr", label: t("challengeFr"), dir: "ltr", max: 200 }],
  };
  const all: Field[] = [...fields[kind], { key: "active", label: t("active"), kind: "select", options: [["true", t("active")], ["false", t("inactive")]] }];
  const start: Values = { riwaya: "warsh", target: kind === "prayer_offset" ? WILAYAS[30].id : "", ...initial, ...(row && { ...Object.fromEntries(Object.entries(row.data).map(([k, v]) => [k, String(v ?? "")])), target: row.target }), active: String(row?.active ?? true) };
  return (
    <EditDialog title={t(KINDS[kind])} fields={all} initial={start} withSource={kind !== "challenge"} onClose={onClose} onSubmit={async ({ target, active, ...v }, reason, source) => {
      const wanted = Object.fromEntries(fields[kind].filter((f) => f.key !== "target").map((f) => [f.key, (v[f.key] ?? "").trim()]));
      await backend.save("content_overrides", row?.id ?? null, {
        kind, target: target.trim() || row?.target || crypto.randomUUID(), data: kind === "prayer_offset" ? cleanOffsets(wanted) : wanted, active: active === "true",
      }, reason, "FIX_ERROR", source);
      onSaved();
    }} />
  );
}

export function OverridePanel({ backend }: PanelProps) {
  const { t, pick } = useT();
  const { state, refresh } = useTable(backend, "content_overrides");
  const [editing, setEditing] = useState<{ kind: OverrideKind; row?: Override } | null>(null);
  const label = (o: Override) => {
    if (o.kind === "prayer_offset") {
      const place = [...WILAYAS, ...TOWNS, ...MOROCCO, ...CITIES].find((p) => p.id === o.target);
      return `${place ? pick(place.name) : o.target}: ${Object.entries(cleanOffsets(o.data)).map(([k, n]) => `${t(k as "fajr")} ${n! > 0 ? "+" : ""}${n}`).join(" ")}`;
    }
    return String(o.data.name ?? o.data.ar ?? o.target);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{(Object.keys(KINDS) as OverrideKind[]).map((k) => <Button key={k} size="sm" variant="outline" onClick={() => setEditing({ kind: k })}><Plus className="size-4" />{t(KINDS[k])}</Button>)}</div>
      <Async state={state}>
        {(list) => list.length ? (
          <ul className="divide-y rounded-xl border bg-card">{list.map((o) => <li key={o.id} className="flex items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-bold break-words">{label(o)}</p><p className="text-sm text-muted-foreground">{t(KINDS[o.kind])}</p></div><span className="text-sm">{t(o.active ? "active" : "inactive")}</span><Button size="sm" variant="outline" onClick={() => setEditing({ kind: o.kind, row: o })}>{t("edit")}</Button></li>)}</ul>
        ) : <Empty>{t("noItems")}</Empty>}
      </Async>
      {editing && <OverrideEditor backend={backend} {...editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </div>
  );
}
