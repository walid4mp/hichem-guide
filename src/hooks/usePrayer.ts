import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import { chime } from "@/lib/celebrate";
import { addOffsets, cleanOffsets } from "@/lib/content";
import { useLoad } from "@/lib/fetch";
import { translate } from "@/lib/i18n";
import { usePlace } from "@/lib/location";
import { applyOffsets, dateIn, loadWeek, nextPrayer } from "@/lib/prayer";
import { usePublic } from "@/store/content";
import { usePlayer } from "@/store/player";
import { useSettings } from "@/store/settings";
import { useNow } from "./useNow";

/** This week's times for the chosen place. Reloads by itself when the date changes there. */
export function usePrayerWeek() {
  const base = usePlace();
  const { method, offsets } = useSettings();
  const overrides = usePublic((s) => s.overrides);
  const place = method ? { ...base, method } : base;
  const minute = useNow(30_000);
  const today = dateIn(place.tz, minute);
  const week = useLoad(`${place.lat},${place.lng},${place.method},${today}`, () => loadWeek(place));
  // An admin's correction for the city applies first, then the person's own minutes.
  const cityFix = overrides.find((o) => o.kind === "prayer_offset" && o.target === place.id);
  const days = useMemo(() => {
    const total = addOffsets(cityFix ? cleanOffsets(cityFix.data) : {}, offsets);
    return week.data?.days.map((d) => applyOffsets(d, total));
  }, [week.data, cityFix, offsets]);
  return { place, today, days, offline: week.data?.offline ?? false };
}

const ADHAN = ["https://cdn.aladhan.com/audio/adhans/a1.mp3", "https://cdn.islamic.network/adhans/a1.mp3"];

/** Plays the adhan and shows a notification at each prayer, while the app is open. Mounted once, in the layout. */
export function useAdhanAlert() {
  const on = useSettings((s) => s.adhanAlert);
  const { days } = usePrayerWeek();
  const minute = useNow(60_000);
  const next = on && days ? nextPrayer(days, minute) : null;
  const at = next?.at.getTime();
  const name = next?.name;
  useEffect(() => {
    if (!at || !name) return;
    const id = setTimeout(() => {
      if (Date.now() - at > 5 * 60_000) return; // the device was asleep; a late adhan only misleads
      const { lang } = useSettings.getState();
      const text = translate(lang, "adhanNow", { p: translate(lang, name) });
      usePlayer.getState().stop();
      const audio = new Audio();
      const attempt = (i: number) => {
        if (i >= ADHAN.length) return chime();
        audio.src = ADHAN[i];
        audio.play().catch(() => attempt(i + 1));
      };
      attempt(0);
      toast(text, { duration: 60_000, action: { label: translate(lang, "stop"), onClick: () => audio.pause() } });
      if ("Notification" in window && Notification.permission === "granted") {
        try { new Notification(text, { icon: "/icon.svg" }); } catch { /* Android Chrome only allows these from a service worker */ }
      }
    }, at - Date.now());
    return () => clearTimeout(id);
  }, [at, name]);
}
