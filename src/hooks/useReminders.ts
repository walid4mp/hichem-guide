import { useEffect } from "react";
import { planReminders, scheduleReminders } from "@/lib/reminders";
import { native } from "@/lib/offline";
import { useSettings } from "@/store/settings";
import { usePrayerWeek } from "./usePrayer";

/** Keeps the phone's reminders in step with the times and choices. Each opening of the app plans the next seven days. */
export function useReminders() {
  const { days } = usePrayerWeek();
  const { reminders, lang } = useSettings();
  useEffect(() => {
    if (!native || !days) return;
    // Waits for quick changes to settle: two plans at once would cancel each other's work.
    const id = setTimeout(() => void scheduleReminders(planReminders(days, reminders, lang), lang).catch((e) => console.warn("reminders", e)), 1500);
    return () => clearTimeout(id);
  }, [days, reminders, lang]);
}
