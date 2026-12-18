import type { DvfComp } from "./types";
import type { Ring } from "./geo";

type Search =
  | { cp: string; type: string }
  | { lat: number; lon: number; radius: number; type: string }
  | { polygons: Ring[][]; type?: string; roomsMin?: number; surfaceMin?: number; surfaceMax?: number };

/** Publish results only after every candidate page has been checked. */
export async function fetchSales(search: Search, signal: AbortSignal): Promise<DvfComp[]> {
  const sales: DvfComp[] = [];
  let after = 0;
  for (;;) {
    const response = "polygons" in search
      ? await fetch("/api/dvf/zone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...search, after }),
          signal,
        })
      : await fetch(`/api/dvf/comparables?${new URLSearchParams(
          Object.entries({ ...search, after }).map(([key, value]) => [key, String(value)]),
        )}`, { signal });
    if (!response.ok) throw new Error("DVF request failed");
    const { comps, next } = await response.json();
    if (!Array.isArray(comps) || (next !== null && (!Number.isSafeInteger(next) || next <= after))) {
      throw new Error("Invalid DVF page");
    }
    sales.push(...comps);
    if (next === null) break;
    after = next;
  }
  return "radius" in search
    ? sales.sort((a, b) => a.distance! - b.distance!)
    : sales.sort((a, b) => b.soldOn.localeCompare(a.soldOn));
}
