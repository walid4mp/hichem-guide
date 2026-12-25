import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { usePlace } from "@/lib/location";
import { qiblaBearing } from "@/lib/prayer";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Card } from "./ui/misc";

type IOSEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };
type IOSConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

/** Compass heading in degrees clockwise from north, or null when the event is not north-referenced. */
export function headingFrom(e: Pick<IOSEvent, "webkitCompassHeading" | "absolute" | "alpha">, screenAngle: number): number | null {
  if (typeof e.webkitCompassHeading === "number") return (e.webkitCompassHeading + screenAngle + 360) % 360;
  if (e.absolute && e.alpha !== null) return (360 - e.alpha + screenAngle + 360) % 360;
  return null;
}

/**
 * Moves the shown heading part of the way to the new reading, by the shorter side. Small jitters are nearly
 * ignored and real turns are followed at once. The result is not wrapped to 0-360, so the dial never spins back.
 */
export function smoothHeading(shown: number | null, reading: number): number {
  if (shown === null) return reading;
  const turn = ((((reading - shown) % 360) + 540) % 360) - 180;
  const share = Math.min(0.6, 0.08 + Math.abs(turn) / 60);
  return shown + turn * share;
}

export function QiblaCompass() {
  const { t } = useT();
  const place = usePlace();
  const bearing = qiblaBearing(place.lat, place.lng);
  const [state, setState] = useState<"off" | "waiting" | "none">("off");
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (state !== "waiting") return;
    let got = false;
    let reading: number | null = null;
    let shown: number | null = null;
    let frame = 0;
    // Sensors can report faster than the screen draws, so readings are taken once per frame, until the dial settles.
    const draw = () => {
      frame = 0;
      if (reading === null) return;
      const next = smoothHeading(shown, reading);
      const settled = Math.abs(next - (shown ?? next)) < 0.05;
      shown = next;
      setHeading(next);
      if (!settled) frame = requestAnimationFrame(draw);
    };
    const on = (e: Event) => {
      const h = headingFrom(e as IOSEvent, screen.orientation?.angle ?? 0);
      if (h === null) return;
      got = true;
      reading = h;
      frame ||= requestAnimationFrame(draw);
    };
    const timer = setTimeout(() => !got && setState("none"), 3000);
    addEventListener("deviceorientationabsolute", on);
    addEventListener("deviceorientation", on);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      removeEventListener("deviceorientationabsolute", on);
      removeEventListener("deviceorientation", on);
    };
  }, [state]);

  const start = async () => {
    const D = window.DeviceOrientationEvent as IOSConstructor | undefined;
    if (!D) return setState("none");
    const ok = D.requestPermission ? (await D.requestPermission().catch(() => "denied")) === "granted" : true;
    setState(ok ? "waiting" : "none");
  };
  const off = heading === null ? null : Math.abs(((((bearing - heading) % 360) + 540) % 360) - 180);
  const facing = off !== null && off <= 5;
  return (
    <Card className="text-center">
      <h2 className="text-xl font-bold">{t("qibla")}</h2>
      <p className="text-muted-foreground"><bdi>{t("qiblaBearing", { n: Math.round(bearing) })}</bdi></p>
      <svg viewBox="-110 -110 220 220" className="mx-auto my-4 w-full max-w-64" role="img" aria-label={`${t("qibla")} ${t("qiblaBearing", { n: Math.round(bearing) })}`}>
        <circle r="104" fill="none" stroke={facing ? "var(--gold)" : "var(--border)"} strokeWidth="4" />
        <g transform={`rotate(${-(heading ?? 0)})`}>
          {Array.from({ length: 36 }, (_, i) => <line key={i} y1="-98" y2={i % 9 ? -92 : -86} stroke="currentColor" strokeOpacity={i % 9 ? 0.35 : 1} strokeWidth="2" transform={`rotate(${i * 10})`} />)}
          {["N", "E", "S", "W"].map((d, i) => <text key={d} y="-68" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor" transform={`rotate(${i * 90})`}>{d}</text>)}
          <g transform={`rotate(${bearing})`}>
            <path d="M0 -82 L11 -48 L3 -52 L3 30 L-3 30 L-3 -52 L-11 -48 Z" fill="var(--gold)" />
          </g>
        </g>
        <rect x="-11" y="-11" width="22" height="22" rx="2" fill="var(--primary)" /><rect x="-11" y="-6" width="22" height="4" fill="#f0b34a" />
      </svg>
      <p aria-live="polite" className={cn("min-h-12", facing && "font-bold text-gold-ink")}>{facing ? t("facingQibla") : heading !== null ? t("compassOn") : state === "none" ? t("noCompass") : ""}</p>
      {heading === null && state !== "none" && <Button variant="outline" disabled={state === "waiting"} onClick={start}>{t("enableCompass")}</Button>}
    </Card>
  );
}
