"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Brand";
import dynamic from "next/dynamic";
import type { LatLngBoundsExpression } from "leaflet";
import { fetchSales } from "@/lib/dvf-client";
import type { DvfComp } from "@/lib/types";
import { pointInPolygon, type Ring } from "@/lib/geo";
import { eur, eurM2, int, monthYear } from "@/lib/format";
import { Card, CardTitle, Table, Td } from "@/components/ui";
import type { ColorMode } from "./ExplorerMap";

const ExplorerMap = dynamic(() => import("./ExplorerMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] items-center justify-center rounded-xl border border-line text-[13px] text-muted">
      Chargement de la carte…
    </div>
  ),
});

/** A commune returned by geo.api.gouv.fr. */
type Commune = {
  nom: string;
  code: string;
  codesPostaux: string[];
  centre?: { coordinates: [number, number] };
  contour?: { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
};

/** median of a numeric array (0 when empty). */
function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** Preserve all parts of a commune, including interior holes. */
function communePolygons(c: Commune["contour"]): Ring[][] {
  if (!c?.coordinates.length) return [];
  const parts = c.type === "MultiPolygon" ? c.coordinates : [c.coordinates];
  return parts.map((rings) => rings.map((ring) => ring.map(([lon, lat]) => [lat, lon] as [number, number])));
}

export function ZoneExplorer() {
  // --- Form state ---
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Commune[]>([]);
  const [commune, setCommune] = useState<Commune | null>(null);
  const [budget, setBudget] = useState(300_000);
  const [roomsMin, setRoomsMin] = useState("");
  const [surfaceMin, setSurfaceMin] = useState("");
  const [surfaceMax, setSurfaceMax] = useState("");

  // --- Map / results state ---
  const request = useRef<AbortController | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => () => request.current?.abort(), []);
  const [drawnArea, setDrawnArea] = useState<Ring | null>(null);
  // All sold properties in the chosen city (fetched once on "Afficher la carte").
  const [cityComps, setCityComps] = useState<DvfComp[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [colorMode, setColorMode] = useState<ColorMode>("budget");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const results = useRef<HTMLDivElement>(null);
  const selectedRowRef = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    if (loaded) results.current?.scrollIntoView({ block: "start" });
  }, [loaded]);

  useEffect(() => {
    selectedRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  // Debounced commune autocomplete. All setState happens inside async callbacks
  // (never synchronously in the effect body) to avoid cascading renders.
  useEffect(() => {
    const q = query.trim();
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      if (q.length < 2 || commune?.nom === q) {
        setSuggestions([]);
        return;
      }
      try {
        const r = await fetch(
          `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}` +
            `&fields=nom,code,codesPostaux,centre,contour&boost=population&limit=6`,
          { signal: ctrl.signal },
        );
        setSuggestions(r.ok ? await r.json() : []);
      } catch {
        /* aborted or offline */
      }
    }, 200);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [query, commune]);

  const cityCenter = useMemo<[number, number] | null>(() => {
    const c = commune?.centre?.coordinates;
    return c ? [c[1], c[0]] : null;
  }, [commune]);
  const polygons = useMemo(() => communePolygons(commune?.contour), [commune]);
  const cityBounds = useMemo<LatLngBoundsExpression>(() => polygons.flat(2), [polygons]);

  // Displayed set: the whole city, narrowed to the drawn zone once one exists.
  const comps = useMemo(
    () =>
      drawnArea && drawnArea.length >= 3
        ? cityComps.filter(
            (c) => c.lat != null && c.lon != null && pointInPolygon(c.lat, c.lon, drawnArea),
          )
        : cityComps,
    [cityComps, drawnArea],
  );

  const perM2 = comps.map((c) => c.pricePerM2);
  const medianPerM2 = median(perM2);
  const avgPerM2 = perM2.length
    ? Math.round(perM2.reduce((s, v) => s + v, 0) / perM2.length)
    : 0;

  const pickCommune = (c: Commune) => {
    clearResults();
    setCommune(c);
    setQuery(c.nom);
    setSuggestions([]);
  };

  // "Afficher la carte": load every sold property in the city at once. The zone
  // the user later draws just filters this set client-side (no extra request).
  const showMap = async () => {
    if (!commune) return;
    const controller = new AbortController();
    request.current?.abort();
    request.current = controller;
    setError(false);
    setDrawnArea(null);
    setSelectedId(null);
    setLoading(true);
    setLoaded(false);
    try {
      if (!polygons.length) throw new Error("Missing commune boundary");
      const sales = await fetchSales({
        polygons,
        roomsMin: roomsMin ? Number(roomsMin) : undefined,
        surfaceMin: surfaceMin ? Number(surfaceMin) : undefined,
        surfaceMax: surfaceMax ? Number(surfaceMax) : undefined,
      }, controller.signal);
      if (controller.signal.aborted) return;
      setCityComps(sales);
      setLoaded(true);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const clearResults = () => {
    request.current?.abort();
    setLoading(false);
    setError(false);
    setLoaded(false);
  };

  const belowBudget = comps.filter((c) => c.price <= budget).length;

  return (
    <div className="home-wrap zone-content">
      <form className="zone-search" aria-label="Rechercher des ventes" onSubmit={(e) => {
        e.preventDefault();
        if (!loading) showMap();
      }}>
        <div className="zone-fields">
          {/* Commune autocomplete */}
          <div className="zone-city">
            <label htmlFor="commune">Commune</label>
            <Icon name="pin" size={19} />
            <input
              id="commune"
              type="text"
              autoComplete="off"
              value={query}
              placeholder="Rechercher une ville…"
              onChange={(e) => {
                clearResults();
                setSuggestions([]);
                setQuery(e.target.value);
                setCommune(null);
              }}
            />
            {suggestions.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-line bg-white shadow-lg">
                {suggestions.map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => pickCommune(c)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] text-slate-700 transition hover:bg-navy-50"
                    >
                      <span>{c.nom}</span>
                      <span className="text-[11px] text-faint">
                        {c.codesPostaux?.[0] ?? ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label>
            <span>Budget (€)</span>
            <input
              type="number"
              value={budget}
              min={0}
              step="any"
              onChange={(e) => setBudget(Number(e.target.value) || 0)}
            />
          </label>

          <label>
            <span>Pièces (min.)</span>
            <input
              type="number"
              value={roomsMin}
              min={0}
              placeholder="Indifférent"
              onChange={(e) => { clearResults(); setRoomsMin(e.target.value); }}
            />
          </label>

          <div className="zone-area">
            <label>
              <span>Min. (m²)</span>
              <input
                type="number"
                value={surfaceMin}
                min={0}
                placeholder="—"
                onChange={(e) => { clearResults(); setSurfaceMin(e.target.value); }}
              />
            </label>
            <label>
              <span>Max. (m²)</span>
              <input
                type="number"
                value={surfaceMax}
                min={0}
                placeholder="—"
                onChange={(e) => { clearResults(); setSurfaceMax(e.target.value); }}
              />
            </label>
          </div>
          <button type="submit" disabled={!commune || loading}>
            {loading ? "Chargement…" : "Afficher la carte"} <Icon name="arrow" />
          </button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-bad">Impossible de charger toutes les ventes. Réessayez.</p>}
      </form>

      {!loaded && (
        <section className="home-features zone-guide" aria-label="Comment explorer les ventes">
          <article>
            <span><Icon name="pin" size={25} /></span>
            <h2>Choisissez une commune</h2>
            <p>Sélectionnez une ville dans la liste et précisez la surface ou le nombre de pièces.</p>
          </article>
          <article>
            <span><Icon name="map" size={25} /></span>
            <h2>Tracez votre zone</h2>
            <p>Dessinez un périmètre sur la carte pour isoler les rues qui vous intéressent.</p>
          </article>
          <article>
            <span><Icon name="chart" size={25} /></span>
            <h2>Comparez les ventes</h2>
            <p>Consultez le prix médian au m² et repérez les biens vendus dans votre budget.</p>
          </article>
        </section>
      )}

      {/* Map + draw + filter */}
      {loaded && commune && (
        <div ref={results} className="isolate mt-5 scroll-mt-4">
          <Card>
            <CardTitle
              hint={
                drawnArea
                  ? "Filtré sur la zone tracée — effacez-la pour revoir toute la ville"
                  : "Tracez un polygone ou un rectangle pour filtrer (outils en haut à droite de la carte)"
              }
            >
              {commune.nom} {commune.codesPostaux?.[0] ? `(${commune.codesPostaux[0]})` : ""}
            </CardTitle>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              {drawnArea && (
                <button
                  onClick={() => {
                    setDrawnArea(null);
                    setSelectedId(null);
                  }}
                  className="rounded-lg border border-navy-200 bg-white px-3 py-2 text-[12.5px] font-medium text-navy-600 transition hover:bg-navy-50"
                >
                  Effacer la zone
                </button>
              )}

              {/* Colour mode */}
              <div className="ml-auto flex items-center gap-2">
                <span className="text-[12px] text-muted">Couleur :</span>
                {(
                  [
                    ["budget", "vs budget"],
                    ["market", "vs €/m² médian"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    onClick={() => setColorMode(m)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium transition ${
                      colorMode === m
                        ? "bg-navy-600 text-white"
                        : "border border-navy-200 bg-white text-navy-600 hover:bg-navy-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live stats — recompute as soon as a zone is drawn/cleared. */}
            <div className="mb-3 grid grid-cols-3 gap-3">
              {[
                { l: "Prix moyen /m²", v: avgPerM2 ? eurM2(avgPerM2) : "—" },
                { l: "Prix médian /m²", v: medianPerM2 ? eurM2(medianPerM2) : "—" },
                {
                  l: drawnArea ? "Biens dans la zone" : "Biens dans la ville",
                  v: int(comps.length),
                },
              ].map((s) => (
                <div key={s.l} className="rounded-lg bg-slate-50 px-3 py-2.5">
                  <div className="text-[10.5px] uppercase tracking-wide text-muted">{s.l}</div>
                  <div className="tnum mt-0.5 text-[15px] font-semibold text-ink">{s.v}</div>
                </div>
              ))}
            </div>

            <ExplorerMap
              comps={comps}
              drawnArea={drawnArea}
              onDraw={setDrawnArea}
              colorMode={colorMode}
              budget={budget}
              medianPerM2={medianPerM2}
              cityBounds={cityBounds}
              cityCenter={cityCenter}
              selectedId={selectedId}
              onSelect={setSelectedId}
              highlightId={hoverId}
            />
            <p className="mt-1.5 text-[11px] text-faint">
              {colorMode === "budget"
                ? "Vert : vendu ≤ votre budget · rouge : au-dessus."
                : "Vert : moins cher que le €/m² médian de la zone · rouge : plus cher."}
            </p>
          </Card>
        </div>
      )}

      {/* Results */}
      {loaded && (
        <div className="mt-5">
          <Card>
            <CardTitle
              hint={
                comps.length
                  ? `${comps.length} vente${comps.length > 1 ? "s" : ""} (DVF 2025) · ${belowBudget} ≤ budget · médian ${eurM2(medianPerM2)}`
                  : "Aucune vente"
              }
            >
              {drawnArea ? "Ventes dans la zone" : "Ventes dans la ville"}
            </CardTitle>

            {comps.length === 0 ? (
              <p className="text-[13px] text-muted">
                {drawnArea
                  ? "Aucune vente dans la zone tracée — agrandissez-la ou effacez-la."
                  : "Aucune vente enregistrée (DVF 2025) dans cette ville avec ces filtres — assouplissez les critères."}
              </p>
            ) : (
              <div className="max-h-[460px] overflow-y-auto">
                <Table
                  head={["Adresse", "Date", "Type", "Prix", "Surface", "€/m²", "Pièces"]}
                  align={["left", "left", "left", "right", "right", "right", "right"]}
                >
                  {comps.map((c) => (
                    <tr
                      key={c.id}
                      ref={c.id === selectedId ? selectedRowRef : undefined}
                      onMouseEnter={() => setHoverId(c.id)}
                      onMouseLeave={() => setHoverId(null)}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer transition ${
                        c.id === selectedId ? "bg-navy-50" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <Td className="text-slate-600">{c.address || "—"}</Td>
                      <Td>{monthYear(c.soldOn)}</Td>
                      <Td>{c.type}</Td>
                      <Td right strong className={c.price <= budget ? "!text-pos" : "!text-bad"}>
                        {eur(c.price)}
                      </Td>
                      <Td right>{c.surface} m²</Td>
                      <Td right>{int(c.pricePerM2)} €</Td>
                      <Td right>{c.rooms ?? "—"}</Td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
