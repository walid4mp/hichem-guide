import { toast } from "sonner";
import { useSettings } from "@/store/settings";
import { translate } from "./i18n";

/** Two soft bell notes, synthesised so there is no file to load. */
export function chime() {
  try {
    const ctx = new AudioContext();
    [660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.18;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 1.2);
    });
    setTimeout(() => void ctx.close(), 1800);
  } catch {
    // Audio may be blocked before the first tap. The toast still shows.
  }
}

export async function celebrate(stars: number) {
  const { lang, chime: sound } = useSettings.getState();
  toast(`⭐ ${translate(lang, "starGained", { n: stars })}`, { description: translate(lang, "starGainedSub"), duration: 7000 });
  if (sound) chime();
  const { default: confetti } = await import("canvas-confetti");
  const base = { shapes: ["star" as const], colors: ["#F0B34A", "#D97706", "#FFE2A8", "#34B389"], disableForReducedMotion: true };
  confetti({ ...base, particleCount: 70, spread: 100, origin: { y: 0.3 }, scalar: 1.3 });
  setTimeout(() => confetti({ ...base, particleCount: 40, spread: 140, origin: { y: 0.25 }, scalar: 0.9 }), 250);
}
