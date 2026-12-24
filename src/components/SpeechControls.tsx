import { AudioLines } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "@/data/types";
import { useT } from "@/lib/i18n";
import { speechSupported, usePlayer, voicesFor, webSpeech } from "@/store/player";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Select } from "./ui/input";

const LANGS: [Lang, string][] = [["ar", "العربية"], ["en", "English"], ["fr", "Français"]];

/** Voice and speed for reading text aloud. */
export function SpeechControls() {
  const { t } = useT();
  const { voices, speechRate, set } = useSettings();
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!webSpeech) return;
    const update = () => refresh((n) => n + 1); // browsers load their voices after the page
    speechSynthesis.addEventListener("voiceschanged", update);
    return () => speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="icon" aria-label={t("voice")}><AudioLines className="size-5" /></Button></DialogTrigger>
      <DialogContent title={t("voice")}>
        {speechSupported ? (
          <div className="space-y-4">
            {webSpeech && LANGS.map(([lang, label]) => (
              <label key={lang} className="block space-y-2"><span className="font-semibold">{label}</span>
                <Select value={voices[lang] ?? ""} onChange={(e) => set({ voices: { ...voices, [lang]: e.target.value || undefined } })}>
                  <option value="">{t("autoVoice")}</option>{voicesFor(lang).map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
                </Select>
              </label>
            ))}
            <label className="block space-y-2"><span className="flex justify-between font-semibold"><span>{t("speed")}</span><bdi className="tabular-nums">{speechRate}×</bdi></span>
              <input type="range" min={0.5} max={1.5} step={0.25} value={speechRate} className="h-8 w-full accent-gold"
                onChange={(e) => (usePlayer.getState().mode === "speech" ? usePlayer.getState().setRate(+e.target.value) : set({ speechRate: +e.target.value }))} />
            </label>
          </div>
        ) : <p>{t("noSpeech")}</p>}
      </DialogContent>
    </Dialog>
  );
}
