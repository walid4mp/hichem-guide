import { CircleHelp, ExternalLink, ShieldCheck, TriangleAlert } from "lucide-react";
import { formatSources, GRADES } from "@/data/sources";
import type { L3 } from "@/data/types";
import { type DorarStatus, dorarSearch, type GradingInfo } from "@/lib/content";
import { type TKey, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ReportButton } from "./ReportButton";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";

export const DORAR_TEXT: Record<DorarStatus, TKey> = { verified: "dorarVerified", needs_review: "dorarNeeds", weak_flagged: "dorarWeak", fabricated_flagged: "dorarFabricated" };

/** The grade on every hadith and dhikr. Tapping it shows where the grade comes from, and says so when that is not recorded. */
export function GradingBadge({ info }: { info: GradingInfo }) {
  const { t, pick, sep } = useT();
  const { status } = info;
  const bad = status === "daif" || status === "mawdu";
  const label = status === "quran" || status === "sahih" || status === "hasan" ? pick(GRADES[status]) : t(status);
  const Icon = bad ? TriangleAlert : status === "unverified" ? CircleHelp : ShieldCheck;
  const inSahih = info.sources?.some(([id]) => id === "bukhari" || id === "muslim");
  const book = info.book ?? (info.sources ? formatSources(info.sources, pick, sep) : null);
  const notes = Array.isArray(info.notes) ? pick(info.notes as unknown as L3) : (info.notes as string | null | undefined);
  const rows: [string, string][] = [
    [t("grade"), label],
    [t("narrator"), info.narrator || t("notRecorded")],
    [t("sourceBook"), book || t("notRecorded")],
    [t("verifier"), info.verifier || t(inSahih ? "sahihayn" : "notRecorded")],
    [t("dorarStatus"), t(DORAR_TEXT[info.dorar])],
  ];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors", bad ? "border-destructive text-destructive hover:bg-destructive/10" : status === "unverified" ? "text-muted-foreground hover:bg-muted" : "border-gold/50 text-gold-ink hover:bg-gold/10")}>
          <Icon className="size-4 shrink-0" aria-hidden />{label}
        </button>
      </DialogTrigger>
      <DialogContent title={t("gradingTitle")}>
        <div className="space-y-4">
          {bad && <p role="alert" className="flex gap-2 rounded-xl border border-destructive p-3 font-semibold text-destructive"><TriangleAlert className="mt-1 size-4 shrink-0" />{t(status === "daif" ? "weakWarning" : "mawduWarning")}</p>}
          <p lang="ar" dir="rtl" className="arabic line-clamp-4 text-lg">{info.text}</p>
          {status !== "quran" && (
            <dl className="divide-y rounded-xl border">
              {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 p-3"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 font-semibold break-words">{v}</dd></div>)}
              {notes && <div className="p-3"><dt className="mb-1 text-muted-foreground">{t("scholarNotes")}</dt><dd dir="auto">{notes}</dd></div>}
            </dl>
          )}
          {status === "quran" && <p className="font-semibold">{book}</p>}
          <div className="flex flex-wrap gap-2">
            {status !== "quran" && <Button asChild size="sm"><a href={info.dorarUrl ?? dorarSearch(info.text)} target="_blank" rel="noreferrer"><ExternalLink className="size-4" />{t(info.dorarUrl ? "openDorar" : "searchDorar")}</a></Button>}
            <ReportButton kind="grading" target={info.target} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
