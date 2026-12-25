import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import type { Lang } from "@/data/types";
import type { useSettings } from "@/store/settings";
import { type TKey, translate } from "./i18n";
import { native } from "./offline";
import { PRAYERS, type PrayerDay } from "./prayer";

type Choice = ReturnType<typeof useSettings.getState>["reminders"];
export interface Reminder { id: number; at: Date; title: string; body: string }

/** The coming week's reminders. Ids are fixed per day and kind, so planning again replaces instead of repeating. */
export function planReminders(days: PrayerDay[], on: Choice, lang: Lang, now = new Date()): Reminder[] {
  const t = (k: TKey, v?: Record<string, string>) => translate(lang, k, v);
  return days.flatMap((day, d) => {
    const base = 1000 + d * 10;
    const { times } = day;
    const friday = new Date(`${day.date}T12:00:00Z`).getUTCDay() === 5;
    return [
      ...(on.prayers ? PRAYERS.map((p, i) => ({ id: base + i, at: times[p], title: t(p), body: t("adhanNow", { p: t(p) }) })) : []),
      ...(on.friday && friday ? [{ id: base + 5, at: new Date(times.dhuhr.getTime() - 3 * 3600000), title: t("fridayReminder"), body: t("fridayBody") }] : []),
      ...(on.witr ? [{ id: base + 6, at: new Date(times.isha.getTime() + 3600000), title: t("witrReminder"), body: t("witrBody") }] : []),
      ...(on.lastThird ? [{ id: base + 7, at: times.lastThird, title: t("lastThird"), body: t("lastThirdBody") }] : []),
    ];
  }).filter((r) => r.at > now);
}

const CHANNEL = "reminders";
/** Hands the plan to Android, which shows it even when the app is closed. Default importance follows silent and do-not-disturb. */
export async function scheduleReminders(list: Reminder[], lang: Lang): Promise<void> {
  if (!native) return;
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  if (!list.length) return;
  await LocalNotifications.createChannel({ id: CHANNEL, name: translate(lang, "reminders"), importance: 3, visibility: 1 });
  const exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted";
  await LocalNotifications.schedule({
    // Asking for an exact alarm without permission would open a system screen each time, so it is only used once granted.
    notifications: list.map(({ id, at, title, body }): LocalNotificationSchema => ({ id, title, body, channelId: CHANNEL, isExactNotification: exact, schedule: { at, allowWhileIdle: true } })),
  });
}
export const askForReminders = async () => !native || (await LocalNotifications.requestPermissions()).display === "granted";
export const exactAllowed = async () => !native || (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === "granted";
export const allowExact = () => LocalNotifications.changeExactNotificationSetting();
