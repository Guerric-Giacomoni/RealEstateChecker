import { queryDvfByRadius, queryDvfComparables } from "@/lib/dvf";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const cp = q.get("cp") ?? "";
  const type = /^(M|maison)$/i.test(q.get("type") ?? "") ? "M" : "A";
  const after = Number(q.get("after") ?? 0);
  const lat = Number(q.get("lat") || NaN);
  const lon = Number(q.get("lon") || NaN);
  const radius = Number(q.get("radius"));
  const useRadius = q.has("radius");
  const valid = useRadius
    ? Math.abs(lat) < 90 && Math.abs(lon) <= 180 && radius > 0 && Number.isFinite(radius)
    : /^\d{5}$/.test(cp);
  if (!valid || !Number.isSafeInteger(after) || after < 0) {
    return Response.json({ error: "Périmètre invalide." }, { status: 400 });
  }
  try {
    const page = useRadius
      ? await queryDvfByRadius(lat, lon, type, radius, after)
      : await queryDvfComparables(cp, type, after);
    return Response.json(page);
  } catch (e) {
    console.error("[dvf/comparables]", e);
    return Response.json({ error: "Ventes indisponibles." }, { status: 503 });
  }
}
