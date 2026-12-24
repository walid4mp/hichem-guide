import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { create } from "zustand";
import type { Lang } from "@/data/types";
import { translate } from "@/lib/i18n";
import { splitForSpeech } from "@/lib/speech";
import { useSettings } from "./settings";

/** One playable item. `urls` are tried in order until one works. */
export interface Track { key: string; label: string; urls: string[] }

interface PlayerState {
  mode: "idle" | "audio" | "speech";
  status: "loading" | "playing" | "paused";
  title: string;
  /** What is being heard: "2:255" for a verse, or the id passed to `speak`. Drives highlighting. */
  activeKey: string | null;
  label: string;
  progress: number; // 0..1
  playTracks: (title: string, tracks: Track[], startIndex?: number) => void;
  speak: (id: string, title: string, text: string, lang: Lang) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  stop: () => void;
  setRate: (rate: number) => void;
}

const LOCALES: Record<Lang, string> = { ar: "ar-SA", en: "en-US", fr: "fr-FR" };
/** The Android app's web view has no speech engine, so there the phone's own one is called directly. */
const nativeSpeech = Capacitor.isNativePlatform();
export const webSpeech = !nativeSpeech && typeof window !== "undefined" && "speechSynthesis" in window;
export const speechSupported = nativeSpeech || webSpeech;
const cancelSpeech = () => {
  if (webSpeech) speechSynthesis.cancel();
  else if (nativeSpeech) TextToSpeech.stop().catch(() => {});
};
export const voicesFor = (lang: Lang) =>
  webSpeech ? speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)) : [];

export const usePlayer = create<PlayerState>((set, get) => {
  const audio = typeof Audio === "undefined" ? null : new Audio();
  let tracks: Track[] = [];
  let index = 0;
  let urlIndex = 0;
  let chunks: string[] = [];
  let chunk = 0;
  let speechLang: Lang = "ar";
  // Events from a cancelled utterance arrive late. Each start gets a new ticket so stale ones are ignored.
  let ticket = 0;

  const fail = (key: "audioFailed" | "noVoice" | "noSpeech" | "speechFailed") => {
    get().stop();
    toast.error(translate(useSettings.getState().lang, key));
  };

  const silence = () => {
    ticket++;
    cancelSpeech();
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
    }
  };

  const loadTrack = (i: number, url = 0) => {
    if (!audio) return;
    index = i;
    urlIndex = url;
    const t = tracks[i];
    audio.src = t.urls[url];
    audio.playbackRate = audio.defaultPlaybackRate = useSettings.getState().audioRate;
    set({ activeKey: t.key, label: t.label, status: "loading", progress: 0 });
    // A rejected play() with a broken source is also reported through "error", handled below.
    audio.play().catch((e: Error) => { if (e.name === "NotAllowedError") set({ status: "paused" }); });
  };

  if (audio) {
    audio.preload = "auto";
    audio.addEventListener("playing", () => set({ status: "playing" }));
    audio.addEventListener("timeupdate", () => {
      if (get().mode === "audio" && audio.duration) set({ progress: audio.currentTime / audio.duration });
    });
    audio.addEventListener("ended", () => (index + 1 < tracks.length ? loadTrack(index + 1) : get().stop()));
    audio.addEventListener("error", () => {
      if (get().mode !== "audio" || !audio.getAttribute("src")) return;
      if (urlIndex + 1 < tracks[index].urls.length) loadTrack(index, urlIndex + 1);
      else fail("audioFailed");
    });
  }

  const speakChunk = (i: number) => {
    chunk = i;
    const mine = ++ticket;
    const { speechRate, voices } = useSettings.getState();
    const done = () => {
      if (mine !== ticket) return;
      if (i + 1 < chunks.length) speakChunk(i + 1);
      else get().stop();
    };
    set({ status: "loading", progress: i / chunks.length });
    if (nativeSpeech) {
      const lang = LOCALES[speechLang];
      TextToSpeech.isLanguageSupported({ lang }).then(({ supported }) => {
        if (mine !== ticket) return;
        if (!supported) return fail("noVoice");
        set({ status: "playing" });
        return TextToSpeech.speak({ text: chunks[i], lang, rate: speechRate }).then(done);
      }).catch(() => mine === ticket && fail("speechFailed"));
      return;
    }
    const u = new SpeechSynthesisUtterance(chunks[i]);
    const available = voicesFor(speechLang);
    u.lang = LOCALES[speechLang];
    u.voice = available.find((v) => v.voiceURI === voices[speechLang]) ?? available[0] ?? null;
    u.rate = speechRate;
    u.onstart = () => mine === ticket && set({ status: "playing" });
    u.onend = done;
    u.onerror = () => mine === ticket && fail("speechFailed");
    speechSynthesis.speak(u);
  };

  return {
    mode: "idle",
    status: "paused",
    title: "",
    activeKey: null,
    label: "",
    progress: 0,
    playTracks: (title, list, start = 0) => {
      if (!list.length) return;
      silence();
      tracks = list;
      set({ mode: "audio", title });
      loadTrack(start);
    },
    speak: (id, title, text, lang) => {
      if (!speechSupported) return fail("noSpeech");
      // Some Android browsers list no voices yet speak fine, so only refuse when voices exist but none match.
      if (webSpeech && speechSynthesis.getVoices().length && !voicesFor(lang).length) return fail("noVoice");
      silence();
      speechLang = lang;
      chunks = splitForSpeech(text);
      if (!chunks.length) return;
      set({ mode: "speech", title, label: "", activeKey: id });
      speakChunk(0);
    },
    toggle: () => {
      const { mode, status } = get();
      if (mode === "audio" && audio) {
        if (status === "paused") {
          set({ status: "loading" });
          audio.play().catch(() => set({ status: "paused" }));
        } else {
          audio.pause();
          set({ status: "paused" });
        }
      } else if (mode === "speech") {
        // speechSynthesis.pause() is broken on Android, so pause means stop and remember the sentence.
        if (status === "paused") speakChunk(chunk);
        else {
          ticket++;
          cancelSpeech();
          set({ status: "paused" });
        }
      }
    },
    next: () => {
      if (get().mode === "audio" && index + 1 < tracks.length) loadTrack(index + 1);
      if (get().mode === "speech" && chunk + 1 < chunks.length) { ticket++; cancelSpeech(); speakChunk(chunk + 1); }
    },
    previous: () => {
      if (get().mode === "audio") loadTrack(Math.max(0, index - 1));
      if (get().mode === "speech") { ticket++; cancelSpeech(); speakChunk(Math.max(0, chunk - 1)); }
    },
    stop: () => {
      silence();
      set({ mode: "idle", status: "paused", activeKey: null, title: "", label: "", progress: 0 });
    },
    setRate: (rate) => {
      if (get().mode === "speech") {
        useSettings.getState().set({ speechRate: rate });
        if (get().status !== "paused") { ticket++; cancelSpeech(); speakChunk(chunk); }
      } else {
        useSettings.getState().set({ audioRate: rate });
        if (audio) audio.playbackRate = audio.defaultPlaybackRate = rate;
      }
    },
  };
});
