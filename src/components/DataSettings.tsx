import { Check, Download, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { restoreBackup, saveBackupFile } from "@/lib/backup";
import { useLoad } from "@/lib/fetch";
import { useT } from "@/lib/i18n";
import { onMobileData } from "@/lib/offline";
import { defaultTranslation, downloadQuran, quranDownloaded } from "@/lib/quran";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";
import { Card, SettingRow, Switch } from "./ui/misc";

export function DataSettings() {
  const { t, lang } = useT();
  const { dataSaver, wifiOnly, autoDownload, translation, set } = useSettings();
  const tr = translation ?? defaultTranslation(lang);
  const [busy, setBusy] = useState(false);
  const saved = useLoad(`offline-quran:${tr}:${busy}`, () => quranDownloaded(tr));
  const picker = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<string | null>(null);

  const getQuran = async () => {
    if (wifiOnly && onMobileData()) return void toast.error(t("mobileData"));
    setBusy(true);
    try { await downloadQuran(tr); } catch { toast.error(t("downloadFailed")); } finally { setBusy(false); }
  };
  const restore = () => {
    try {
      restoreBackup(incoming!);
      location.reload(); // every store reads its data once, at startup
    } catch {
      setIncoming(null);
      toast.error(t("importFailed"));
    }
  };
  return (
    <Card>
      <h2 className="mb-1 text-lg font-bold">{t("dataTitle")}</h2>
      <div className="divide-y">
        <SettingRow label={t("offlineQuran")} hint={t("offlineQuranHint")}>
          {saved.data ? <span className="flex items-center gap-1 font-semibold text-primary"><Check className="size-4" />{t("savedOffline")}</span>
            : <Button size="sm" variant="outline" disabled={busy} onClick={getQuran}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}{t(busy ? "downloading" : "download")}</Button>}
        </SettingRow>
        <SettingRow label={t("dataSaver")} hint={t("dataSaverHint")}><Switch aria-label={t("dataSaver")} checked={dataSaver} onCheckedChange={(on) => set({ dataSaver: on })} /></SettingRow>
        <SettingRow label={t("wifiOnly")}><Switch aria-label={t("wifiOnly")} checked={wifiOnly} onCheckedChange={(on) => set({ wifiOnly: on })} /></SettingRow>
        <SettingRow label={t("autoDownload")} hint={t("autoDownloadHint")}><Switch aria-label={t("autoDownload")} checked={autoDownload} onCheckedChange={(on) => set({ autoDownload: on })} /></SettingRow>
        <div className="space-y-3 py-3">
          <div><div className="font-semibold">{t("backup")}</div><p className="text-sm text-muted-foreground">{t("backupHint")}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void saveBackupFile().catch((e: Error) => { if (!/cancel/i.test(e.message)) toast.error(t("exportFailed")); })}><Download className="size-4" />{t("exportBackup")}</Button>
            <Button size="sm" variant="outline" onClick={() => picker.current?.click()}><Upload className="size-4" />{t("importBackup")}</Button>
            <input ref={picker} type="file" accept="application/json,.json" className="hidden" aria-label={t("importBackup")} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setIncoming(await f.text()); }} />
          </div>
        </div>
      </div>
      <Dialog open={incoming !== null} onOpenChange={(o) => !o && setIncoming(null)}>
        <DialogContent title={t("importBackup")} description={t("importConfirm")} className="sm:w-[min(28rem,92vw)]">
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setIncoming(null)}>{t("cancel")}</Button><Button onClick={restore}>{t("replaceData")}</Button></div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
