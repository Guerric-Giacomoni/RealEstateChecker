import type { Assumptions, Comparable, Profile, Property } from "./types";
import type { Ring } from "./geo";
import { propertyAssumptions } from "./assumptions";

export type SavedAnalysis = {
  id: string;
  name: string;
  savedAt: string;
  demo: boolean;
  profile: Profile;
  showOther: boolean;
  property: Property;
  assumptions: Assumptions;
  comparables: Comparable[];
  rentComparables: Comparable[];
  radiusKm: number | null;
  drawnArea: Ring | null;
  priceVsComps: number | null;
};

const key = "immocheck.analyses.v1";
const fields = propertyAssumptions(0, 0, "");

function isAnalysis(item: SavedAnalysis) {
  return item && typeof item.id === "string" && typeof item.name === "string" &&
    typeof item.savedAt === "string" && typeof item.demo === "boolean" &&
    (item.profile === "locatif" || item.profile === "residence") &&
    typeof item.property?.city === "string" && typeof item.property.url === "string" &&
    Array.isArray(item.comparables) && Array.isArray(item.rentComparables) &&
    (Object.keys(fields) as (keyof Assumptions)[]).every((field) =>
      typeof fields[field] === "boolean" ? typeof item.assumptions?.[field] === "boolean"
        : Number.isFinite(item.assumptions?.[field]));
}

// Read at the time of each change so additions made in another tab are retained.
export function readAnalyses(storage: Storage): SavedAnalysis[] {
  const data = JSON.parse(storage.getItem(key) ?? "[]");
  if (!Array.isArray(data) || !data.every(isAnalysis)) throw new Error("Invalid saved analyses");
  return data;
}

export function storeAnalysis(storage: Storage, entry: SavedAnalysis) {
  const items = [entry, ...readAnalyses(storage).filter((item) => item.id !== entry.id)];
  storage.setItem(key, JSON.stringify(items));
  return items;
}

export function removeAnalysis(storage: Storage, id: string) {
  const items = readAnalyses(storage).filter((item) => item.id !== id);
  storage.setItem(key, JSON.stringify(items));
  return items;
}
