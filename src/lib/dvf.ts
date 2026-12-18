import { createClient, type Client } from "@libsql/client";
import { pointInPolygon, ringBounds, type Ring } from "./geo";
import type { DvfComp } from "./types";

/**
 * DVF lookups against the hosted Turso database (data lives there, not in the
 * repo). One client, reused across requests.
 *
 *  - by postal code  : arrondissement-precise for Paris/Lyon/Marseille
 *  - by radius       : needs lat/lon on the rows (from the geo-dvf source) and a
 *                      subject point; more accurate than a whole postal code
 *
 */
let client: Client | null = null;

function getClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("TURSO_DATABASE_URL is not set");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

const PAGE_SIZE = 2000;
const fullAddress = (adresse: unknown, ville: unknown) =>
  [adresse, ville].filter(Boolean).join(", ");

type Row = {
  id: number;
  type: string;
  price: unknown;
  surface: unknown;
  rooms: unknown;
  month: unknown;
  adresse: unknown;
  ville: unknown;
  lat: unknown;
  lon: unknown;
  price_m2: unknown;
};

function toComp(r: Row, id: string, label: string, distance: number | null = null): DvfComp {
  return {
    id,
    soldOn: `2025-${String(Number(r.month) || 1).padStart(2, "0")}-01`,
    address: fullAddress(r.adresse, r.ville),
    price: Number(r.price),
    surface: Number(r.surface),
    pricePerM2: Number(r.price_m2),
    rooms: r.rooms == null ? null : Number(r.rooms),
    type: label,
    lat: r.lat == null ? null : Number(r.lat),
    lon: r.lon == null ? null : Number(r.lon),
    distance,
  };
}


const typeLabel = (code: string) => (code === "M" ? "Maison" : "Appartement");

// Page *candidates* by stable SQLite rowid. Even an entirely filtered-out
// bounding-box page may be followed by matches. The dataset is a static import.
async function salesPage(where: string, args: (string | number)[], after: number) {
  const result = await getClient().execute({
    sql: `select rowid as id, price, surface, rooms, month, adresse, ville, lat, lon, type,
                 round(price * 1.0 / surface) as price_m2
          from sales where rowid > ? and ${where}
          order by rowid limit ?`,
    args: [after, ...args, PAGE_SIZE + 1],
  });
  const rows = result.rows.slice(0, PAGE_SIZE) as unknown as Row[];
  return {
    comps: rows.map((r) => toComp(r, `dvf-${r.id}`, typeLabel(r.type))),
    next: result.rows.length > PAGE_SIZE ? Number(rows[PAGE_SIZE - 1].id) : null,
  };
}

export function queryDvfComparables(cp: string, type: string, after = 0) {
  return salesPage("cp = ? and type = ?", [cp, type], after);
}

export async function queryDvfByRadius(
  lat: number, lon: number, type: string, radiusKm: number, after = 0,
) {
  const angle = radiusKm / 6371;
  const dLat = angle * 180 / Math.PI;
  const dLon = Math.asin(Math.min(1, Math.sin(angle) / Math.cos(lat * Math.PI / 180))) * 180 / Math.PI;
  const page = await salesPage(
    "type = ? and lat between ? and ? and lon between ? and ?",
    [type, lat - dLat, lat + dLat, lon - dLon, lon + dLon], after,
  );
  page.comps = page.comps.filter((c) => {
    c.distance = haversineKm(lat, lon, c.lat!, c.lon!);
    return c.distance <= radiusKm;
  });
  return page;
}

export async function queryDvfByPolygon(
  polygons: Ring[][],
  opts: { roomsMin?: number; surfaceMin?: number; surfaceMax?: number; type?: string } = {},
  after = 0,
) {
  const bounds = ringBounds(polygons.flatMap(([outer]) => outer));
  const where = ["lat between ? and ?", "lon between ? and ?"];
  const args: (number | string)[] = [bounds[0], bounds[2], bounds[1], bounds[3]];
  for (const [condition, value] of [
    ["type = ?", opts.type],
    ["rooms >= ?", opts.roomsMin],
    ["surface >= ?", opts.surfaceMin],
    ["surface <= ?", opts.surfaceMax],
  ] as const) {
    if (value != null) {
      where.push(condition);
      args.push(value);
    }
  }

  const page = await salesPage(where.join(" and "), args, after);
  page.comps = page.comps.filter((c) => polygons.some((rings) =>
    pointInPolygon(c.lat!, c.lon!, rings[0]) &&
    !rings.some((ring, i) => i > 0 && pointInPolygon(c.lat!, c.lon!, ring))
  ));
  return page;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
