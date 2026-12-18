import { queryDvfByPolygon } from "@/lib/dvf";
import type { Ring } from "@/lib/geo";

function validRing(ring: unknown): ring is Ring {
  return Array.isArray(ring) && ring.length >= 3 && ring.every((p) =>
    Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const polygons = body?.polygons ?? [[body?.polygon]];
  const after = body?.after ?? 0;
  if (!Array.isArray(polygons) || !polygons.length ||
      !polygons.every((rings) => Array.isArray(rings) && rings.length && rings.every(validRing)) ||
      !Number.isSafeInteger(after) || after < 0 ||
      (body.type != null && !["A", "M"].includes(body.type)) ||
      ![body.roomsMin, body.surfaceMin, body.surfaceMax].every((v) => v == null || Number.isFinite(v))) {
    return Response.json({ error: "Zone ou filtres invalides." }, { status: 400 });
  }
  try {
    return Response.json(await queryDvfByPolygon(polygons, body, after));
  } catch (e) {
    console.error("[dvf/zone]", e);
    return Response.json({ error: "Ventes indisponibles." }, { status: 503 });
  }
}
