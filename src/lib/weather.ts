import { useEffect, useState } from "react";
import type { Place } from "@/data/places";

export interface Weather { temp: number; code: number }

/** Current temperature from open-meteo.com. Stays null on failure: the badge is a nicety, not an error. */
export function useWeather(place: Place): Weather | null {
  const [w, setW] = useState<Weather | null>(null);
  useEffect(() => {
    setW(null);
    const ctl = new AbortController();
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lng}&current=temperature_2m,weather_code`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((j) => setW({ temp: Math.round(j.current.temperature_2m), code: j.current.weather_code }))
      .catch(() => {});
    return () => ctl.abort();
  }, [place.lat, place.lng]);
  return w;
}
