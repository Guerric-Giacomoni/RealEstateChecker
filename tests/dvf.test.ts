import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@libsql/client";
import { queryDvfByPolygon, queryDvfByRadius, queryDvfComparables } from "../src/lib/dvf";
import { fetchSales } from "../src/lib/dvf-client";
import { queryHospitals } from "../src/lib/hospitals";
import { fetchLycees } from "../src/lib/schools";
import type { Ring } from "../src/lib/geo";

test("pages include all matching sales, even after an empty spatial page", async (t) => {
  process.env.TURSO_DATABASE_URL = `file:.next/tests/sales-${crypto.randomUUID()}.sqlite`;
  delete process.env.TURSO_AUTH_TOKEN;
  const db = createClient({ url: process.env.TURSO_DATABASE_URL });
  await db.execute(`create table sales (cp, type, price, surface, rooms, month, adresse, ville, lat, lon)`);
  await db.execute(`with recursive n(i) as (select 1 union all select i+1 from n where i<4005)
    insert into sales select '75001', 'A', i*100, 50, 2, 1, '', '',
    case when i<=2000 then 48.008 else 48 end,
    case when i<=2000 then 2.012 else 2 end from n`);
  db.close();

  const outer: Ring = [[47.98,1.98],[47.98,2.02],[48.02,2.02],[48.02,1.98]];
  const hole: Ring = [[48.005,2.01],[48.005,2.02],[48.01,2.02],[48.01,2.01]];
  const polygons = [[outer, hole]];
  const first = await queryDvfByPolygon(polygons);
  assert.equal(first.comps.length, 0);
  assert.equal(first.next, 2000);
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const q = new URL(url, "http://localhost").searchParams;
    const after = Number(q.get("after"));
    const page = init.body
      ? await queryDvfByPolygon(polygons, {}, JSON.parse(String(init.body)).after)
      : q.has("radius")
        ? await queryDvfByRadius(48, 2, "A", 1, after)
        : await queryDvfComparables("75001", "A", after);
    return Response.json(page);
  });
  const signal = new AbortController().signal;
  const all = await fetchSales({ cp: "75001", type: "A" }, signal);
  assert.equal(all.length, 4005);
  assert.equal(new Set(all.map((c) => c.id)).size, 4005);
  const zone = await fetchSales({ polygons }, signal);
  const radius = await fetchSales({ lat: 48, lon: 2, radius: 1, type: "A" }, signal);
  assert.equal(zone.length, 2005);
  assert.deepEqual(zone.map((c) => c.id), radius.map((c) => c.id));
  assert.equal(zone.at(-1)?.id, "dvf-4005");
});

test("a failed follow-up request rejects instead of returning partial statistics", async (t) => {
  let count = 0;
  t.mock.method(globalThis, "fetch", async () => ++count === 1
    ? Response.json({ comps: [{ id: "first" }], next: 1 })
    : new Response(null, { status: 503 }));
  await assert.rejects(fetchSales({ cp: "75001", type: "A" }, new AbortController().signal));
  assert.equal(count, 2);
});

test("the hospital map includes every matching facility beyond 40", async () => {
  process.env.TURSO_DATABASE_URL = `file:.next/tests/hospitals-${crypto.randomUUID()}.sqlite`;
  delete process.env.TURSO_AUTH_TOKEN;
  const db = createClient({ url: process.env.TURSO_DATABASE_URL });
  await db.execute("create table hospitals (finess, name, cat, city, lat, lon)");
  await db.execute(`with recursive n(i) as (select 1 union all select i+1 from n where i<51)
    insert into hospitals select i, 'CH', '101', '', 48, 2 from n`);
  db.close();
  assert.equal((await queryHospitals(48, 2, 15)).length, 51);
});

test("school results page past 100 and batch directory lookups without inventing coordinates", async (t) => {
  const schools = Array.from({ length: 101 }, (_, i) => ({ uai: String(i), annee: "2025" }));
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (url.pathname.includes("annuaire")) {
      const ids = url.searchParams.get("where")!.match(/\d+/g)!;
      return Response.json({ results: ids.slice(0, 100).map((id) => ({
        identifiant_de_l_etablissement: id, latitude: id === "0" ? null : 48, longitude: 2,
      })) });
    }
    const start = Number(url.searchParams.get("offset"));
    return Response.json({ total_count: schools.length, results: schools.slice(start, start + 100) });
  });
  const result = await fetchLycees("75001");
  assert.equal(result.length, 101);
  assert.equal(result[0].lat, null);
  assert.equal(result[100].lat, 48);
});
