import { Minus, Plus } from "lucide-react";
import { AdhanSwitch } from "@/components/Layout";
import { Page } from "@/components/common";
import { LocationPicker } from "@/components/LocationPicker";
import { PrayerSettings } from "@/components/PrayerSettings";
import { QiblaCompass } from "@/components/QiblaCompass";
import { Button } from "@/components/ui/button";
import { Card, SettingRow } from "@/components/ui/misc";
import { useNow } from "@/hooks/useNow";
import { usePrayerWeek } from "@/hooks/usePrayer";
import { clock, gregorianDate, hijriDate } from "@/lib/dates";
import { LOCALE, useT } from "@/lib/i18n";
import { formatCountdown, type PrayerDay, type TimeName, upcoming } from "@/lib/prayer";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";
import { PrayerHero } from "./Home";

const EXTRA: TimeName[] = ["imsak", "sunrise", "midnight", "lastThird"];
const COLUMNS: TimeName[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

export function HijriAdjust() {
  const { t, lang } = useT();
  const { hijriOffset, set } = useSettings();
  return (
    <SettingRow label={t("hijriAdjust")} hint={`${hijriDate(new Date(), lang, hijriOffset)}. ${t("hijriHint")}`}>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="iconSm" aria-label={`${t("hijriAdjust")} −1`} disabled={hijriOffset <= -2} onClick={() => set({ hijriOffset: hijriOffset - 1 })}><Minus className="size-4" /></Button>
        <bdi className="w-8 text-center tabular-nums">{hijriOffset > 0 ? `+${hijriOffset}` : hijriOffset}</bdi>
        <Button variant="outline" size="iconSm" aria-label={`${t("hijriAdjust")} +1`} disabled={hijriOffset >= 2} onClick={() => set({ hijriOffset: hijriOffset + 1 })}><Plus className="size-4" /></Button>
      </div>
    </SettingRow>
  );
}

/** Imsak, sunrise and the night times, each with the time left until it next comes. */
function OtherTimes({ days, tz }: { days: PrayerDay[]; tz: string }) {
  const { t } = useT();
  const now = useNow();
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {EXTRA.map((k) => {
        const at = upcoming(days, k, now);
        return at && <Card key={k} className="p-3"><dt className="text-sm text-muted-foreground">{t(k)}</dt><dd><span className="block text-xl font-bold tabular-nums">{clock(at, tz)}</span><span className="text-sm text-muted-foreground tabular-nums">{t("in")} <bdi>{formatCountdown(at.getTime() - now.getTime())}</bdi></span></dd></Card>;
      })}
    </dl>
  );
}

export default function Prayer() {
  const { t, lang } = useT();
  const { place, days, today, offline } = usePrayerWeek();
  const offset = useSettings((s) => s.hijriOffset);
  const now = useNow(60_000);
  const dayName = (date: string) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  return (
    <Page title={t("prayerQibla")} intro={<>{gregorianDate(now, lang, place.tz)}<br />{hijriDate(now, lang, offset, place.tz)}</>}>
      <div className="space-y-5">
        <LocationPicker />
        <PrayerHero />
        {offline && <p role="status" className="rounded-xl bg-muted p-3 text-sm">{t("offlineTimes")}</p>}
        {days && <OtherTimes days={days} tz={place.tz} />}
        <Card className="divide-y py-1"><AdhanSwitch /><HijriAdjust /></Card>
        <PrayerSettings />
        <QiblaCompass />
        {days && (
          <section>
            <h2 className="mb-3 text-xl font-bold">{t("week")}</h2>
            <div className="overflow-x-auto rounded-xl border bg-card" tabIndex={0} role="region" aria-label={t("week")}>
              <table className="w-full text-center whitespace-nowrap tabular-nums">
                <thead><tr className="border-b text-sm text-muted-foreground"><th scope="col" className="sticky start-0 bg-card p-3 text-start">{t("day")}</th>{COLUMNS.map((c) => <th key={c} scope="col" className="p-3 font-semibold">{t(c)}</th>)}</tr></thead>
                <tbody>
                  {days.slice(0, 7).map((d) => (
                    <tr key={d.date} className={cn("border-b last:border-0", d.date === today && "font-bold")}>
                      <th scope="row" className={cn("sticky start-0 bg-card p-3 text-start font-semibold", d.date === today && "text-gold-ink")}>{d.date === today ? t("today") : dayName(d.date)}</th>
                      {COLUMNS.map((c) => <td key={c} className="p-3">{clock(d.times[c], place.tz)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </Page>
  );
}
