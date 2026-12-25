import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { cleanOffsets } from "@/lib/content";
import { type TKey, useT } from "@/lib/i18n";
import { native } from "@/lib/offline";
import { METHODS, type TimeName } from "@/lib/prayer";
import { allowExact, askForReminders, exactAllowed } from "@/lib/reminders";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Select } from "./ui/input";
import { Card, SettingRow, Switch } from "./ui/misc";

const NAMES: TimeName[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
const KINDS: [keyof ReturnType<typeof useSettings.getState>["reminders"], TKey][] = [["prayers", "prayerReminder"], ["friday", "fridayReminder"], ["witr", "witrReminder"], ["lastThird", "lastThird"]];

export function PrayerSettings() {
  const { t, pick } = useT();
  const { method, offsets, reminders, set } = useSettings();
  const [exact, setExact] = useState(true);
  const any = Object.values(reminders).some(Boolean);
  useEffect(() => { if (any) exactAllowed().then(setExact, () => {}); }, [any]);
  const move = (k: TimeName, by: number) => set({ offsets: cleanOffsets({ ...offsets, [k]: (offsets[k] ?? 0) + by }) });
  const remind = async (k: (typeof KINDS)[number][0], on: boolean) => {
    if (on && !(await askForReminders().catch(() => false))) return void toast.error(t("remindersDenied"));
    set({ reminders: { ...useSettings.getState().reminders, [k]: on } });
  };
  return (
    <>
      <Card>
        <label className="block space-y-2"><span className="text-lg font-bold">{t("method")}</span>
          <Select value={method ?? ""} onChange={(e) => set({ method: +e.target.value || null })}><option value="">{t("methodAuto")}</option>{METHODS.map((m) => <option key={m.id} value={m.id}>{pick(m.name)}</option>)}</Select>
        </label>
        <h2 className="mt-6 text-lg font-bold">{t("offsets")}</h2>
        <p className="text-sm text-muted-foreground">{t("offsetsHint")}</p>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8">
          {NAMES.map((k) => {
            const n = offsets[k] ?? 0;
            return (
              <SettingRow key={k} label={t(k)}>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="iconSm" aria-label={`${t(k)} −1`} disabled={n <= -30} onClick={() => move(k, -1)}><Minus className="size-4" /></Button>
                  <bdi className="w-9 text-center tabular-nums">{n > 0 ? `+${n}` : n}</bdi>
                  <Button variant="outline" size="iconSm" aria-label={`${t(k)} +1`} disabled={n >= 30} onClick={() => move(k, 1)}><Plus className="size-4" /></Button>
                </div>
              </SettingRow>
            );
          })}
        </div>
        {Object.keys(offsets).length > 0 && <Button size="sm" variant="outline" className="mt-2" onClick={() => set({ offsets: {} })}>{t("resetOffsets")}</Button>}
      </Card>
      <Card>
        <h2 className="text-lg font-bold">{t("reminders")}</h2>
        <p className="text-sm text-muted-foreground">{t(native ? "remindersHint" : "remindersWeb")}</p>
        {native && <div className="mt-1 divide-y">{KINDS.map(([k, label]) => <SettingRow key={k} label={t(label)}><Switch aria-label={t(label)} checked={reminders[k]} onCheckedChange={(on) => void remind(k, on)} /></SettingRow>)}</div>}
        {native && any && !exact && <div className="mt-2 rounded-xl bg-muted p-3 text-sm"><p className="mb-2">{t("exactNeeded")}</p><Button size="sm" onClick={() => void allowExact().then((r) => setExact(r.exact_alarm === "granted"))}>{t("allowExact")}</Button></div>}
      </Card>
    </>
  );
}
