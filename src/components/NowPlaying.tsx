import { useNow } from "@/hooks/useNow";
import { useT } from "@/lib/i18n";
import { usePlayer } from "@/store/player";
import { minuteSecond } from "./Listening";
import { DownloadButton, RecordingFavorite } from "./ReciterLibrary";
import { ReportButton } from "./ReportButton";
import { Button } from "./ui/button";
import { DialogContent } from "./ui/dialog";

const SLEEP = [10, 20, 30, 45, 60];

/** Opened from the player bar: the place in the surah, the sleep timer, and what can be done with this recording. */
export function NowPlaying() {
  const { t } = useT();
  const { title, label, recording, mode, progress, duration, sleepAt, activeKey, seek, setSleep } = usePlayer();
  const now = useNow(10_000);
  const left = sleepAt ? Math.max(1, Math.round((sleepAt - now.getTime()) / 60000)) : 0;
  return (
    <DialogContent title={title || t("nowPlaying")} description={label || undefined}>
      <div className="space-y-6">
        {mode === "audio" && duration > 0 && (
          <div>
            <input type="range" aria-label={t("position")} min={0} max={1000} value={Math.round(progress * 1000)} onChange={(e) => seek(+e.target.value / 1000)} className="h-8 w-full accent-gold" />
            <div className="flex justify-between text-sm text-muted-foreground tabular-nums"><bdi>{minuteSecond(progress * duration)}</bdi><bdi>{minuteSecond(duration)}</bdi></div>
          </div>
        )}
        <div role="group" aria-label={t("sleepTimer")}>
          <p className="mb-2 font-semibold">{t("sleepTimer")}{left > 0 && <span className="font-normal text-muted-foreground">: {t("minutes", { n: left })}</span>}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={sleepAt ? "outline" : "default"} aria-pressed={!sleepAt} onClick={() => setSleep(null)}>{t("off")}</Button>
            {SLEEP.map((m) => <Button key={m} size="sm" variant="outline" aria-label={t("minutes", { n: m })} onClick={() => setSleep(m)}>{m}</Button>)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {recording && <><RecordingFavorite recording={recording} /><DownloadButton recording={recording} /></>}
          {mode === "audio" && <ReportButton kind="audio" target={recording ? recording.url : `${label || title} ${activeKey}`} />}
        </div>
      </div>
    </DialogContent>
  );
}
