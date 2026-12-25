import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { create } from "zustand";
import type { Lang } from "@/data/types";
import { translate } from "@/lib/i18n";
import { splitForSpeech } from "@/lib/speech";
import { download, isDownloaded, localUrl, onMobileData } from "@/lib/offline";
import { type Recording, useLibrary } from "./library";
import { useSettings } from "./settings";

/** One playable item. `urls` are tried in order until one works. */
export interface Track { key: string; label: string; urls: string[]; recording?: Recording; title?: string }

interface PlayerState {
  mode: "idle" | "audio" | "speech";
  status: "loading" | "playing" | "paused";
  title: string;
  /** What is being heard: "2:255" for a verse, or the id passed to `speak`. Drives highlighting. */
  activeKey: string | null;
  label: string;
  progress: number; // 0..1
  /** The full-surah recording being played, if that is what it is. */
  recording: Recording | null;
  duration: number;
  /** When playback stops by itself, or null. */
  sleepAt: number | null;
  /** `position` starts the first track that many seconds in. */
  playTracks: (title: string, tracks: Track[], startIndex?: number, position?: number) => void;
  seek: (fraction: number) => void;
  setSleep: (minutes: number | null) => void;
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

  let loading = 0;
  let resumeAt = 0;
  let savedAt = 0;
  let blobUrl = "";
  let sleepTimer: ReturnType<typeof setTimeout> | undefined;
  /** Keeps the place in a long surah, so it can be resumed after closing the app. */
  const remember = () => {
    const { recording } = get();
    if (recording && audio?.duration) useLibrary.getState().heard(recording, audio.currentTime, audio.duration);
    savedAt = Date.now();
  };

  const silence = () => {
    ticket++;
    loading++;
    cancelSpeech();
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
    }
  };

  const loadTrack = (i: number, url = 0) => {
    if (!audio) return;
    if (!url && i !== index) resumeAt = 0;
    index = i;
    urlIndex = url;
    const t = tracks[i];
    const mine = ++loading;
    const recording = t.recording ?? null;
    if (recording && !url) useLibrary.getState().heard(recording);
    set({ activeKey: t.key, label: t.label, status: "loading", progress: 0, recording, duration: 0, ...(t.title && { title: t.title }) });
    if (!isDownloaded(t.urls[url])) return start(t.urls[url]);
    audio.pause();
    void localUrl(t.urls[url]).then((local) => mine === loading && start(local ?? t.urls[url]));
  };

  const start = (src: string) => {
    if (!audio) return;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = src.startsWith("blob:") ? src : "";
    audio.src = src;
    audio.playbackRate = audio.defaultPlaybackRate = useSettings.getState().audioRate;
    // A rejected play() with a broken source is also reported through "error", handled below.
    audio.play().catch((e: Error) => { if (e.name === "NotAllowedError") set({ status: "paused" }); });
  };

  if (audio) {
    audio.preload = "auto";
    audio.addEventListener("playing", () => set({ status: "playing" }));
    audio.addEventListener("timeupdate", () => {
      if (get().mode !== "audio" || !audio.duration) return;
      set({ progress: audio.currentTime / audio.duration });
      if (Date.now() - savedAt > 5000) remember();
    });
    audio.addEventListener("loadedmetadata", () => {
      set({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
      if (resumeAt && resumeAt < audio.duration - 5) audio.currentTime = resumeAt;
      resumeAt = 0;
      const { recording } = get();
      if (recording && useSettings.getState().autoDownload && !onMobileData()) download(recording).catch(() => {}); // an extra; playing goes on without it
    });
    audio.addEventListener("ended", () => {
      const { recording } = get();
      if (recording) useLibrary.getState().heard(recording, 0, audio.duration); // finished, so next time starts over
      savedAt = Date.now();
      return (index + 1 < tracks.length ? loadTrack(index + 1) : get().stop());
    });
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
    recording: null,
    duration: 0,
    sleepAt: null,
    playTracks: (title, list, first = 0, position = 0) => {
      if (!list.length) return;
      if (get().mode === "audio") remember();
      silence();
      tracks = list;
      index = first;
      resumeAt = position;
      set({ mode: "audio", title });
      loadTrack(first);
    },
    seek: (fraction) => {
      if (get().mode !== "audio" || !audio?.duration) return;
      audio.currentTime = fraction * audio.duration;
      set({ progress: fraction });
    },
    setSleep: (minutes) => {
      clearTimeout(sleepTimer);
      set({ sleepAt: minutes ? Date.now() + minutes * 60000 : null });
      if (minutes) sleepTimer = setTimeout(() => get().stop(), minutes * 60000);
    },
    speak: (id, title, text, lang) => {
      if (!speechSupported) return fail("noSpeech");
      // Some Android browsers list no voices yet speak fine, so only refuse when voices exist but none match.
      if (webSpeech && speechSynthesis.getVoices().length && !voicesFor(lang).length) return fail("noVoice");
      silence();
      speechLang = lang;
      chunks = splitForSpeech(text);
      if (!chunks.length) return;
      set({ mode: "speech", title, label: "", activeKey: id, recording: null, duration: 0 });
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
          remember();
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
      // At the very end the "ended" handler has already reset the place.
      if (get().mode === "audio" && audio && !audio.ended) remember();
      silence();
      clearTimeout(sleepTimer);
      set({ mode: "idle", status: "paused", activeKey: null, title: "", label: "", progress: 0, recording: null, duration: 0, sleepAt: null });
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
