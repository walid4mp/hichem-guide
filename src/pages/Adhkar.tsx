import {
  AlarmClock, BedDouble, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, CloudRain, Hand, HeartPulse, House, Landmark, type LucideIcon,
  Moon, Plane, RotateCcw, Sparkles, Sunrise, Sunset, Utensils, Wheat,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CopyShare, Empty, FavoriteButton, ListenButton, Page } from "@/components/common";
import { GradingBadge } from "@/components/Grading";
import { SpeechControls } from "@/components/SpeechControls";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADHKAR, type Dhikr, DHIKR_CATEGORIES } from "@/data/adhkar";
import { formatSources } from "@/data/sources";
import { LOCALE, useT } from "@/lib/i18n";
import { cn, dayKey, normalize } from "@/lib/utils";
import { streak, useProgress } from "@/store/progress";

const ICONS: Record<string, LucideIcon> = { AlarmClock, BedDouble, BookOpen, CalendarDays, CloudRain, Hand, HeartPulse, House, Landmark, Moon, Plane, Sparkles, Sunrise, Sunset, Utensils, Wheat };

function DhikrCard({ item }: { item: Dhikr }) {
  const { t, lang, pick, sep } = useT();
  const { favorites, toggle, countDhikr, resetDhikr } = useProgress();
  const count = useProgress((s) => (s.counts.day === dayKey() ? (s.counts.byId[item.id] ?? 0) : 0));
  const done = count >= item.target;
  const sources = formatSources(item.sources, pick, sep);
  const tap = () => {
    if (done) return;
    navigator.vibrate?.(countDhikr(item.id, item.target) === item.target ? [30, 40, 60] : 12);
  };
  return (
    <Card className={cn("p-0", done && "border-primary")}>
      <div className="p-4 sm:p-5">
        <p lang="ar" dir="rtl" className="arabic text-2xl leading-loose!">{item.text[0]}</p>
        {lang !== "ar" && <p className="mt-3 max-w-[70ch] text-muted-foreground">{pick(item.text)}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><GradingBadge info={{ text: item.text[0], status: item.grade, sources: item.sources, dorar: "needs_review", target: `dhikr:${item.id}` }} /><span className="text-muted-foreground">{sources}</span></div>
      </div>
      <div className="flex items-center gap-1 border-t p-2">
        <ListenButton compact id={`dhikr:${item.id}`} title={t("adhkar")} text={item.text[0]} lang="ar" />
        <FavoriteButton on={favorites.includes(item.id)} onClick={() => toggle("favorites", item.id)} />
        <CopyShare text={`${item.text[0]}\n${lang === "ar" ? "" : `${pick(item.text)}\n`}(${sources})`} />
        {count > 0 && <Button variant="ghost" size="iconSm" aria-label={t("reset")} onClick={() => resetDhikr(item.id)}><RotateCcw className="size-4" /></Button>}
        <button type="button" onClick={tap} aria-label={`${t("tapToCount")} ${count}/${item.target}`}
          className={cn("ms-auto flex h-14 min-w-28 items-center justify-center gap-2 rounded-lg px-4 text-xl font-extrabold tabular-nums transition-transform active:scale-95", done ? "bg-accent text-primary" : "bg-primary text-primary-foreground")}>
          {done && <Check className="size-5" />}<bdi>{count}/{item.target}</bdi>
        </button>
      </div>
    </Card>
  );
}

function Statistics() {
  const { t, lang } = useT();
  const stats = useProgress((s) => s.stats);
  const today = stats[dayKey()] ?? { count: 0, completed: 0 };
  const total = Object.values(stats).reduce((n, d) => n + d.count, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return { label: new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short" }).format(d), count: stats[dayKey(d)]?.count ?? 0 };
  });
  const max = Math.max(1, ...week.map((d) => d.count));
  const items: [string, number][] = [[t("countToday"), today.count], [t("completedToday"), today.completed], [t("dayStreak"), streak(stats)], [t("countTotal"), total]];
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3">{items.map(([label, n]) => <Card key={label} className="flex flex-col"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-auto text-3xl font-extrabold tabular-nums">{n}</dd></Card>)}</dl>
      <Card>
        <h2 className="mb-4 font-bold">{t("last7")}</h2>
        <ol className="grid h-44 grid-cols-7 gap-2">
          {week.map((d, i) => (
            <li key={i} className="flex min-w-0 flex-col items-center justify-end gap-1 text-xs">
              <span className="font-semibold tabular-nums">{d.count}</span>
              <span className="w-full max-w-10 rounded-t bg-primary" style={{ height: `${Math.max(2, (d.count / max) * 110)}px` }} />
              <span className="max-w-full truncate text-muted-foreground">{d.label}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

export default function Adhkar() {
  const { t, pick, dir } = useT();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const favorites = useProgress((s) => s.favorites);
  const category = DHIKR_CATEGORIES.find((c) => c.id === params.get("c"));
  const q = normalize(query);
  const cards = (list: Dhikr[]) => <div className="space-y-4">{list.map((x) => <DhikrCard key={x.id} item={x} />)}</div>;
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;

  if (category) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label={t("back")} onClick={() => setParams({})}><Back className="size-5" /></Button>
          <h1 className="min-w-0 flex-1 text-2xl font-extrabold">{pick(category.name)}</h1><SpeechControls />
        </div>
        {cards(ADHKAR.filter((x) => x.cats.includes(category.id)))}
      </div>
    );
  }
  const found = q ? ADHKAR.filter((x) => normalize(x.text.join(" ")).includes(q)) : null;
  const saved = ADHKAR.filter((x) => favorites.includes(x.id));
  return (
    <Page title={t("adhkar")} action={<SpeechControls />}>
      <SearchInput label={t("searchAdhkar")} value={query} onChange={(e) => setQuery(e.target.value)} className="mb-4" />
      {found ? (found.length ? cards(found) : <Empty>{t("noResults")}</Empty>) : (
        <Tabs value={params.get("tab") ?? "categories"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
          <TabsList><TabsTrigger value="categories">{t("categories")}</TabsTrigger><TabsTrigger value="favorites">{t("favorites")}</TabsTrigger><TabsTrigger value="statistics">{t("statistics")}</TabsTrigger></TabsList>
          <TabsContent value="categories">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {DHIKR_CATEGORIES.map((c) => {
                const Icon = ICONS[c.icon];
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => setParams({ c: c.id })} className="flex h-full w-full flex-col items-start gap-3 rounded-xl border bg-card p-4 text-start transition-colors hover:border-primary">
                      <Icon className="size-6 text-primary" /><span className="leading-snug font-bold">{pick(c.name)}</span>
                      <span className="mt-auto text-sm text-muted-foreground tabular-nums">{ADHKAR.filter((x) => x.cats.includes(c.id)).length}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </TabsContent>
          <TabsContent value="favorites">{saved.length ? cards(saved) : <Empty>{t("noFavorites")}</Empty>}</TabsContent>
          <TabsContent value="statistics"><Statistics /></TabsContent>
        </Tabs>
      )}
    </Page>
  );
}
