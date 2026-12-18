import test from "node:test";
import assert from "node:assert/strict";
import { readAnalyses, removeAnalysis, storeAnalysis, type SavedAnalysis } from "../src/lib/saved";
import { DEFAULTS, PROPERTY, RENT_COMPARABLES } from "../src/lib/mock";
import { derive } from "../src/lib/finance";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
    clear: () => values.clear(),
    key: (i) => [...values.keys()][i] ?? null,
    get length() { return values.size; },
  };
}

const sample: SavedAnalysis = {
  id: "one", name: "Essai", savedAt: "2026-01-01T12:00:00Z",
  property: PROPERTY, assumptions: DEFAULTS, profile: "locatif", demo: true, showOther: false,
  comparables: [], rentComparables: RENT_COMPARABLES, priceVsComps: null,
  radiusKm: null, drawnArea: [[48, 1], [49, 1], [49, 2]],
};

test("a saved analysis round-trips the chosen area, inputs and demo flag", () => {
  const storage = memoryStorage();
  assert.deepEqual(readAnalyses(storage), []);
  storeAnalysis(storage, sample);
  const [restored] = readAnalyses(storage);
  assert.deepEqual(restored, sample);
  restored.assumptions.monthlyRent = 1;
  assert.equal(readAnalyses(storage)[0].assumptions.monthlyRent, DEFAULTS.monthlyRent);
});

test("copies preserve independent financial scenarios, updates and deletions target one ID", () => {
  const storage = memoryStorage();
  storeAnalysis(storage, sample);
  storeAnalysis(storage, { ...sample, id: "two", assumptions: { ...DEFAULTS, monthlyRent: 1000 } });
  const [second, first] = readAnalyses(storage);
  assert.ok(derive(second.assumptions).netYield > derive(first.assumptions).netYield);
  const updated = storeAnalysis(storage, { ...first, name: "Renommé" });
  assert.equal(updated.length, 2);
  assert.equal(updated[0].name, "Renommé");
  assert.deepEqual(removeAnalysis(storage, second.id), [updated[0]]);
});

test("unreadable saved data is preserved, storage errors are reported", () => {
  const storage = memoryStorage();
  storeAnalysis(storage, sample);
  const key = storage.key(0)!;
  storage.setItem(key, "corrupt");
  assert.throws(() => storeAnalysis(storage, sample));
  assert.equal(storage.getItem(key), "corrupt");
  storage.clear();
  storage.setItem = () => { throw new Error("quota"); };
  assert.throws(() => storeAnalysis(storage, sample), /quota/);
});
