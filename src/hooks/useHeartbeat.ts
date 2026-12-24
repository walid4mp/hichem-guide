import { useEffect } from "react";
import { useAuth } from "@/store/auth";
import { usePlayer } from "@/store/player";

const BEAT_MS = 30_000;
const IDLE_MS = 5 * 60_000;

/** Reports usage every 30s while the person is active: tab visible and recently touched, or listening. */
export function useHeartbeat() {
  const backend = useAuth((s) => s.backend);
  useEffect(() => {
    if (!backend) return;
    let lastInput = Date.now();
    const touch = () => { lastInput = Date.now(); };
    const beat = () => {
      const listening = usePlayer.getState().status === "playing";
      if (listening || (document.visibilityState === "visible" && Date.now() - lastInput < IDLE_MS)) backend.heartbeat().catch(() => {});
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => addEventListener(e, touch, { passive: true, capture: true }));
    beat();
    const id = setInterval(beat, BEAT_MS);
    return () => {
      clearInterval(id);
      events.forEach((e) => removeEventListener(e, touch, { capture: true }));
    };
  }, [backend]);
}
