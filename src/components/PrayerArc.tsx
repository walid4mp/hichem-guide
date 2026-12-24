import { useMemo } from "react";
import { useT } from "@/lib/i18n";
import type { PrayerDay } from "@/lib/prayer";
import { PRAYERS } from "@/lib/prayer";

const W = 600;
const H = 150;
const HORIZON = 112;

/** The day drawn as the sun's path from Fajr to Isha, with the five prayers on it. Runs right to left in Arabic. */
export function PrayerArc({ day, now }: { day: PrayerDay; now: Date }) {
  const { dir } = useT();
  const { times } = day;
  const { at, path } = useMemo(() => {
    const start = times.fajr.getTime();
    const span = times.isha.getTime() - start;
    const rise = times.sunrise.getTime();
    const set = times.maghrib.getTime();
    const point = (ms: number) => {
      const f = Math.min(1, Math.max(0, (ms - start) / span));
      const x = 16 + f * (W - 32);
      const sun = Math.sin(((ms - rise) / (set - rise)) * Math.PI);
      return { x: dir === "rtl" ? W - x : x, y: HORIZON - Math.max(sun, -0.35) * 92 };
    };
    const steps = Array.from({ length: 81 }, (_, i) => point(start + (span * i) / 80));
    return { at: point, path: `M${steps.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}` };
  }, [times, dir]);
  const t = now.getTime();
  const up = t >= times.fajr.getTime() && t <= times.isha.getTime();
  const sun = at(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
      <line x1="0" x2={W} y1={HORIZON} y2={HORIZON} stroke="white" strokeOpacity=".3" strokeDasharray="2 6" />
      <path d={path} fill="none" stroke="#f0b34a" strokeOpacity=".75" strokeWidth="2.5" />
      {PRAYERS.map((name) => {
        const p = at(times[name].getTime());
        return <circle key={name} cx={p.x} cy={p.y} r="6" fill={times[name] <= now ? "#f0b34a" : "#064e3b"} stroke="#f0b34a" strokeWidth="2.5" />;
      })}
      {up && (
        <g transform={`translate(${sun.x} ${sun.y})`}>
          <circle r="22" fill="#f0b34a" opacity=".22" />
          <rect x="-9" y="-9" width="18" height="18" fill="#ffe2a8" /><rect x="-9" y="-9" width="18" height="18" fill="#ffe2a8" transform="rotate(45)" />
        </g>
      )}
    </svg>
  );
}
