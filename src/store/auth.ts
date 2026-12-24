import { create } from "zustand";
import { type Backend, type Profile, DEMO_IDS, demoBackend, supabaseBackend } from "@/lib/backend";
import { celebrate } from "@/lib/celebrate";
import { supabase } from "@/lib/supabase";
import { useSettings } from "./settings";

interface AuthState {
  status: "loading" | "out" | "in";
  profile: Profile | null;
  backend: Backend | null;
  demo: boolean;
  signIn: () => Promise<boolean>;
  startDemo: (as: "user" | "admin") => void;
  signOut: () => Promise<void>;
}

/**
 * Merges a fresh profile row into the one on screen. Stars only move up, so a late or out-of-order
 * update can never show fewer. `gained` is true only for a real increase for the same user.
 */
export function mergeProfile(current: Profile | null, incoming: Profile): { profile: Profile; gained: boolean } {
  if (!current || current.id !== incoming.id) return { profile: incoming, gained: false };
  const stars_count = Math.max(current.stars_count, incoming.stars_count);
  return { profile: { ...current, ...incoming, stars_count }, gained: stars_count > current.stars_count };
}

let unsubscribe: (() => void) | null = null;
const DEMO_KEY = "hg-demo-as";

export const useAuth = create<AuthState>((set, get) => {
  const receive = (incoming: Profile) => {
    const { profile, gained } = mergeProfile(get().profile, incoming);
    set({ profile });
    if (gained) celebrate(profile.stars_count);
  };

  const enter = async (id: string, backend: Backend, demo: boolean) => {
    unsubscribe?.();
    unsubscribe = null;
    try {
      const profile = await backend.profile(id);
      set({ status: "in", profile, backend, demo });
      const code = Number(profile.selected_wilaya);
      if (code >= 1 && code <= 58 && useSettings.getState().location.kind === "wilaya") {
        useSettings.getState().set({ location: { kind: "wilaya", code } });
      }
      // Re-read once the channel is live: a star awarded between the first read and now would be missed.
      const refresh = () => void backend.profile(id).then(receive, () => {});
      unsubscribe = backend.onProfile(id, receive, refresh);
    } catch {
      set({ status: "out", profile: null, backend: null, demo: false });
    }
  };

  const leave = () => {
    unsubscribe?.();
    unsubscribe = null;
    set({ status: "out", profile: null, backend: null, demo: false });
  };

  if (supabase) {
    const live = supabaseBackend(supabase);
    supabase.auth.onAuthStateChange((_event, session) => {
      // Deferred: Supabase deadlocks if its client is called inside this callback.
      setTimeout(() => {
        if (!session) leave();
        else if (get().profile?.id !== session.user.id) void enter(session.user.id, live, false);
      }, 0);
    });
  } else {
    const as = localStorage.getItem(DEMO_KEY) as "user" | "admin" | null;
    if (as && as in DEMO_IDS) queueMicrotask(() => void enter(DEMO_IDS[as], demoBackend(DEMO_IDS[as]), true));
  }

  return {
    status: supabase || localStorage.getItem(DEMO_KEY) ? "loading" : "out",
    profile: null,
    backend: null,
    demo: false,
    signIn: async () => {
      if (!supabase) return false;
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/profile` } });
      return !error;
    },
    startDemo: (as) => {
      if (supabase) return; // the demo never exists alongside a real database
      localStorage.setItem(DEMO_KEY, as);
      void enter(DEMO_IDS[as], demoBackend(DEMO_IDS[as]), true);
    },
    signOut: async () => {
      localStorage.removeItem(DEMO_KEY);
      if (supabase) await supabase.auth.signOut();
      leave();
    },
  };
});
