import { Megaphone, X } from "lucide-react";
import { useState } from "react";
import type { Announcement } from "@/lib/content";
import { isCurrent } from "@/lib/content";
import { useT } from "@/lib/i18n";
import { usePublic } from "@/store/content";
import { Button } from "./ui/button";

export function AnnouncementCard({ item, onClose }: { item: Pick<Announcement, "title_ar" | "title_en" | "title_fr" | "body_ar" | "body_en" | "body_fr">; onClose?: () => void }) {
  const { t, pick } = useT();
  // Arabic is required and stands in for a missing translation.
  const title = pick([item.title_ar, item.title_en || item.title_ar, item.title_fr || item.title_ar]);
  const body = pick([item.body_ar ?? "", item.body_en || item.body_ar || "", item.body_fr || item.body_ar || ""]);
  return (
    <section className="flex items-start gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-4">
      <Megaphone className="mt-1 size-5 shrink-0 text-gold-ink" aria-hidden />
      <div className="min-w-0 flex-1"><h2 dir="auto" className="font-bold break-words">{title}</h2>{body && <p dir="auto" className="mt-1 break-words whitespace-pre-line">{body}</p>}</div>
      {onClose && <Button variant="ghost" size="iconSm" aria-label={t("close")} onClick={onClose}><X className="size-4" /></Button>}
    </section>
  );
}

const KEY = "hg-dismissed";
export function AnnouncementBanner() {
  const announcements = usePublic((s) => s.announcements);
  const [closed, setClosed] = useState<string[]>(() => JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  const item = announcements.find((a) => isCurrent(a) && !closed.includes(a.id));
  if (!item) return null;
  return <AnnouncementCard item={item} onClose={() => { const next = [...closed.slice(-49), item.id]; localStorage.setItem(KEY, JSON.stringify(next)); setClosed(next); }} />;
}
