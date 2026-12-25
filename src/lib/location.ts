import { CITIES, MOROCCO, type Place, TOWNS, WILAYAS } from "@/data/places";
import type { LocationChoice } from "@/store/settings";
import { useSettings } from "@/store/settings";

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** Resolves the saved choice to coordinates, a time zone and a calculation method. */
export function resolvePlace(choice: LocationChoice): Place & { near?: boolean } {
  if (choice.kind === "wilaya") return WILAYAS.find((w) => w.code === choice.code) ?? WILAYAS[30];
  if (choice.kind === "city") return [...TOWNS, ...MOROCCO, ...CITIES].find((c) => c.id === choice.id) ?? WILAYAS[30];

  const { lat, lng } = choice;
  let nearest: Place = WILAYAS[0];
  let best = Infinity;
  for (const p of [...WILAYAS, ...TOWNS, ...MOROCCO, ...CITIES]) {
    const d = distanceKm(lat, lng, p.lat, p.lng);
    if (d < best) { best = d; nearest = p; }
  }
  // Southern wilayas are far apart, hence the wide radius. Beyond it, let the API pick the local authority.
  if (best <= 150) return { ...nearest, id: "gps", lat, lng, near: true };
  return { id: "gps", name: ["موقعي", "My location", "Ma position"], lat, lng, tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

export const usePlace = () => resolvePlace(useSettings((s) => s.location));

export function locateMe(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      // Three decimals (about 100 m) is plenty for prayer times and keeps requests cacheable.
      (p) => resolve({ lat: +p.coords.latitude.toFixed(3), lng: +p.coords.longitude.toFixed(3) }),
      reject,
      { timeout: 15000, maximumAge: 600000 },
    );
  });
}
