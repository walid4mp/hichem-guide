import { Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { create } from "zustand";
import { Async, Empty } from "@/components/common";
import { useMushafs } from "@/components/ReciterLibrary";
import { Button } from "@/components/ui/button";
import { Card, Progress } from "@/components/ui/misc";
import { FEATURED } from "@/data/reciters";
import type { AuditLog, HadithRow, Report, ReportKind } from "@/lib/content";
import { useLoad } from "@/lib/fetch";
import { timeAgo, type TKey, useT } from "@/lib/i18n";
import { checkAudio, SERVICES, timeService, usedStorage } from "@/lib/health";
import { type Mushaf, recordingOf } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { HadithEditor, HadithRowCard, OverrideEditor, type PanelProps, useTable } from "./Content";
import { EditDialog } from "./EditDialog";

/** Results of the last audio check, shared by the health and queue tabs until the page is closed. */
const useBroken = create<{ checked: number; broken: Mushaf[] }>(() => ({ checked: 0, broken: [] }));

function BrokenLinks({ backend }: PanelProps) {
  const { t, sep } = useT();
  const { broken } = useBroken();
  const { refresh } = useTable(backend, "content_overrides");
  const [fixing, setFixing] = useState<Mushaf | null>(null);
  return (
    <>
      <ul className="divide-y rounded-xl border bg-card">{broken.map((m) => <li key={m.id} className="flex items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-bold">{m.reciter}{sep}{m.riwayaName}</p><p dir="ltr" className="truncate text-sm text-muted-foreground">{m.server}</p></div><Button size="sm" variant="outline" onClick={() => setFixing(m)}>{t("fixLink")}</Button></li>)}</ul>
      {fixing && <OverrideEditor backend={backend} kind="audio_server" initial={{ target: fixing.id, server: fixing.server }} onClose={() => setFixing(null)} onSaved={() => { refresh(); useBroken.setState((s) => ({ broken: s.broken.filter((b) => b.id !== fixing.id) })); }} />}
    </>
  );
}

const REPORT_KIND: Record<ReportKind, TKey> = { text: "kindText", audio: "kindAudioShort", grading: "kindGrading", other: "kindOther" };

export function QueuePanel({ backend }: PanelProps) {
  const { t, lang } = useT();
  const [version, setVersion] = useState(0);
  const reports = useLoad(`reports:${version}`, () => backend.reports());
  const { state: hadiths, refresh } = useTable(backend, "hadiths_content");
  const [closing, setClosing] = useState<{ report: Report; status: "resolved" | "dismissed" } | null>(null);
  const [editing, setEditing] = useState<HadithRow | null>(null);
  const { broken } = useBroken();
  return (
    <div className="space-y-8">
      <section><h2 className="mb-3 text-xl font-bold">{t("openReports")}</h2>
        <Async state={reports} lines={2}>{(all) => {
          const open = all.filter((r) => r.status === "open");
          return open.length ? (
            <ul className="space-y-3">{open.map((r) => <li key={r.id}><Card>
              <div className="flex justify-between gap-2 text-sm text-muted-foreground"><span>{t(REPORT_KIND[r.kind])}</span><time dateTime={r.created_at}>{timeAgo(r.created_at, lang)}</time></div>
              <p dir="auto" className="my-1 font-semibold break-words">{r.message}</p><p dir="ltr" className="text-sm break-all text-muted-foreground">{r.target}</p>
              <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => setClosing({ report: r, status: "resolved" })}>{t("resolveReport")}</Button><Button size="sm" variant="outline" onClick={() => setClosing({ report: r, status: "dismissed" })}>{t("dismissReport")}</Button></div>
            </Card></li>)}</ul>
          ) : <Empty>{t("noItems")}</Empty>;
        }}</Async>
      </section>
      <section><h2 className="mb-3 text-xl font-bold">{t("toReview")}</h2>
        <Async state={hadiths} lines={2}>{(all) => {
          const waiting = all.filter((h) => ["draft", "review"].includes(h.publish_status) || h.grading_status === "unverified");
          return <>{waiting.length ? <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{waiting.map((h) => <li key={h.id}><HadithRowCard h={h} onEdit={() => setEditing(h)} /></li>)}</ul> : <Empty>{t("noItems")}</Empty>}
            {editing && <HadithEditor backend={backend} row={editing} others={all} onClose={() => setEditing(null)} onSaved={refresh} />}</>;
        }}</Async>
      </section>
      {broken.length > 0 && <section><h2 className="mb-3 text-xl font-bold">{t("audioLinks")}</h2><BrokenLinks backend={backend} /></section>}
      {closing && <EditDialog title={t(closing.status === "resolved" ? "resolveReport" : "dismissReport")} description={closing.report.message} onClose={() => setClosing(null)} onSubmit={async (_, reason) => { await backend.closeReport(closing.report.id, closing.status, reason); setVersion(version + 1); }} />}
    </div>
  );
}

const ACTION_TEXT: Record<string, TKey> = {
  CREATE: "actCreate", UPDATE: "actUpdate", FIX_ERROR: "actFix", DORAR_VERIFY: "actDorar", GRADE_HADITH: "actGrade", GRANT_STARS: "actStars", ADJUST_MOTIVATION: "actAdjust", ROLLBACK: "actRollback",
};
const UNDOABLE = ["hadiths_content", "announcements", "content_overrides"];

/** Only the fields that changed: a full row twice over hides the change it is meant to show. */
function Changes({ log }: { log: AuditLog }) {
  const { t } = useT();
  const a = log.before_json ?? {};
  const b = log.after_json ?? {};
  const text = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !["id", "created_at", "updated_at"].includes(k) && JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
  return (
    <dl className="mt-3 space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
      {log.source_reference && <div><dt className="text-muted-foreground">{t("sourceBook")}</dt><dd dir="auto" className="break-all">{log.source_reference}</dd></div>}
      {keys.map((k) => <div key={k}><dt dir="ltr" className="font-semibold">{k}</dt><dd className="break-words">{log.before_json && <span className="block"><span className="text-muted-foreground">{t("before")}: </span><bdi>{text(a[k])}</bdi></span>}<span className="block"><span className="text-muted-foreground">{t("after")}: </span><bdi>{text(b[k])}</bdi></span></dd></div>)}
    </dl>
  );
}

export function AuditPanel({ backend }: PanelProps) {
  const { t, lang, sep } = useT();
  const [version, setVersion] = useState(0);
  const state = useLoad(`audit:${version}`, () => backend.auditLogs());
  const { refresh } = useTable(backend, "hadiths_content");
  const [undo, setUndo] = useState<AuditLog | null>(null);
  return (
    <>
      <Async state={state}>{(logs) => logs.length ? (
        <ol className="divide-y rounded-xl border bg-card">{logs.map((l) => (
          <li key={l.id} className="p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3"><p className="font-bold">{t(ACTION_TEXT[l.action_type] ?? "actUpdate")}</p><time dateTime={l.created_at} className="text-sm text-muted-foreground">{timeAgo(l.created_at, lang)}</time></div>
            <p dir="auto" className="break-words">{l.reason}</p><p className="text-sm break-all text-muted-foreground"><bdi>{l.admin_email}</bdi>{sep}<bdi>{l.target_table}</bdi></p>
            <details className="mt-2"><summary className="cursor-pointer text-sm font-semibold text-primary">{t("details")}</summary><Changes log={l} />
              {UNDOABLE.includes(l.target_table) && <Button size="sm" variant="outline" className="mt-3" onClick={() => setUndo(l)}><RotateCcw className="size-4" />{t("rollback")}</Button>}</details>
          </li>
        ))}</ol>
      ) : <Empty>{t("noAudit")}</Empty>}</Async>
      {undo && <EditDialog title={t("rollback")} description={t("rollbackHint")} submitLabel={t("rollback")} onClose={() => setUndo(null)} onSubmit={async (_, reason) => { await backend.rollback(undo.id, reason); setVersion(version + 1); refresh(); }} />}
    </>
  );
}

export function HealthPanel({ backend }: PanelProps) {
  const { t } = useT();
  const library = useMushafs();
  const [services, setServices] = useState<Record<string, number | null>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const { checked, broken } = useBroken();
  const storage = useLoad("storage", usedStorage);
  const run = async () => {
    setServices({});
    setProgress(0);
    const ids = new Set(FEATURED.map((f) => String(f.source)));
    const list = (library.data ?? []).filter((m) => ids.has(m.reciterId) || m.id.startsWith("x-"));
    const failed: Mushaf[] = [];
    let done = 0;
    const queue = [...list];
    const worker = async () => {
      for (let m = queue.shift(); m; m = queue.shift()) {
        if (!(await checkAudio(recordingOf(m, Math.min(...m.surahs)).url))) failed.push(m);
        setProgress(++done / list.length);
      }
    };
    await Promise.all([
      ...SERVICES.map(async (s) => { const ms = await timeService(s.url); setServices((v) => ({ ...v, [s.name]: ms })); }),
      ...Array.from({ length: 6 }, worker),
    ]);
    useBroken.setState({ checked: list.length, broken: failed });
    setProgress(null);
  };
  const busy = progress !== null;
  return (
    <div className="space-y-6">
      <p>{t("healthIntro")}</p>
      <Button disabled={busy || library.loading} onClick={run}>{busy && <Loader2 className="size-4 animate-spin" />}{t(busy ? "checking" : "runChecks")}</Button>
      {busy && <Progress value={progress} label={t("checking")} />}
      <section><h2 className="mb-3 text-xl font-bold">{t("services")}</h2>
        <ul className="divide-y rounded-xl border bg-card">{SERVICES.map((s) => {
          const ms = services[s.name];
          return <li key={s.name} className="flex items-center justify-between gap-3 p-4"><bdi className="font-semibold">{s.name}</bdi><span className={cn("text-sm", ms === null ? "font-bold text-destructive" : "text-muted-foreground")}>{ms === undefined ? "—" : ms === null ? t("broken") : <>{t("works")} <bdi className="tabular-nums">{ms} ms</bdi></>}</span></li>;
        })}</ul>
      </section>
      {checked > 0 && !busy && <section><h2 className="mb-3 text-xl font-bold">{t("audioLinks")}</h2>{broken.length ? <><p className="mb-3 font-semibold text-destructive">{t("brokenLinks", { a: broken.length, b: checked })}</p><BrokenLinks backend={backend} /></> : <p>{t("allLinksOk", { n: checked })}</p>}</section>}
      <p className="text-sm text-muted-foreground">{t("deviceStorage")}: <bdi>{storage.data ?? "—"}</bdi></p>
    </div>
  );
}
