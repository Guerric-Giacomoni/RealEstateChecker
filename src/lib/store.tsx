"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { COMPARABLES, DEFAULTS, MARKET, PROPERTY, RENT_COMPARABLES } from "./mock";
import type { SavedAnalysis } from "./saved";
import { propertyAssumptions } from "./assumptions";
import { fetchSales } from "./dvf-client";
import { type Ring } from "./geo";
import { compareProperty, derive, scoreDeal } from "./finance";
import { startScrapeClient, pollScrapeClient, ScrapeClientError } from "./scrape-client";
import type {
  Assumptions,
  Comparable,
  CrimeStats,
  DvfComp,
  GeoRisks,
  Hospital,
  Lycee,
  MarketStats,
  PriceHistory,
  Profile,
  Property,
} from "./types";

type Commune = { code: string; lat: number | null; lon: number | null };

/** Resolve INSEE code + centroid from a postal code (+ city, to disambiguate). */
async function resolveCommune(postalCode: string, city: string): Promise<Commune | null> {
  try {
    const res = await fetch(
      `https://geo.api.gouv.fr/communes?codePostal=${postalCode}&fields=nom,code,centre&limit=20`,
    );
    if (!res.ok) return null;
    const communes: { nom: string; code: string; centre?: { coordinates: [number, number] } }[] =
      await res.json();
    if (communes.length === 0) return null;
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    const c = communes.find((x) => norm(x.nom) === norm(city)) ?? communes[0];
    const [lon, lat] = c.centre?.coordinates ?? [null, null];
    return { code: c.code, lat, lon };
  } catch {
    return null;
  }
}

async function resolveCodeInsee(postalCode: string, city: string): Promise<string | null> {
  return (await resolveCommune(postalCode, city))?.code ?? null;
}

/** Fetch Géorisques natural-risk summary for a commune + point. */
async function fetchRisks(code: string, lat: number, lon: number): Promise<GeoRisks | null> {
  try {
    const res = await fetch(`/api/georisques?codeInsee=${code}&lat=${lat}&lon=${lon}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Fetch INSEE market statistics for a commune code. */
async function fetchMarketStats(code: string): Promise<MarketStats | null> {
  try {
    const res = await fetch(`/api/insee/${code}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Fetch SSMSI delinquency statistics for a commune code. */
async function fetchCrime(code: string): Promise<CrimeStats | null> {
  try {
    const res = await fetch(`/api/crime/${code}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Fetch yearly average €/m² (DVF indicators) for a commune code. */
async function fetchPriceHistory(code: string): Promise<PriceHistory | null> {
  try {
    const res = await fetch(`/api/prices/${code}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Fetch lycées + bac results (Éducation nationale) for a commune code. */
async function fetchSchools(code: string): Promise<Lycee[] | null> {
  try {
    const res = await fetch(`/api/schools/${code}`);
    if (!res.ok) return null;
    return (await res.json()).lycees ?? null;
  } catch {
    return null;
  }
}

/** Fetch FINESS health establishments within a radius of a point. */
async function fetchHospitals(lat: number, lon: number, radiusKm: number): Promise<Hospital[] | null> {
  try {
    const res = await fetch(`/api/hospitals?lat=${lat}&lon=${lon}&radius=${radiusKm}`);
    if (!res.ok) return null;
    return (await res.json()).hospitals ?? null;
  } catch {
    return null;
  }
}

/** Geocode a free-text address via the Base Adresse Nationale (keyless, CORS). */
async function geocodeAddress(
  query: string,
): Promise<{ label: string; lat: number; lon: number; postcode?: string; city?: string } | null> {
  try {
    const res = await fetch(
      `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1`,
    );
    if (!res.ok) return null;
    const f = (await res.json()).features?.[0];
    if (!f) return null;
    const [lon, lat] = f.geometry.coordinates;
    return {
      label: f.properties.label,
      lat,
      lon,
      postcode: f.properties.postcode,
      city: f.properties.city,
    };
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const POLL_INTERVAL_MS = 3000;
const POLL_DEADLINE_MS = 240_000; // give up after ~4 min

/** A user-drawn area on the map: a polygon ring of [lat, lon] points. */
export type DrawnArea = Ring;

/** Fields the user types in when the URL import can't be used. */
export type ManualEntry = {
  type: string; // "Appartement" | "Maison"
  price: number; // asking price, FAI or hors honoraires per feesIncluded
  feesIncluded: boolean; // true = frais d'agence inclus
  surface: number;
  city: string;
  postalCode: string;
  department?: string;
  codeInsee?: string;
  rooms?: number;
};

type Ctx = {
  a: Assumptions;
  set: <K extends keyof Assumptions>(key: K, value: Assumptions[K]) => void;
  patch: (p: Partial<Assumptions>) => void;
  reset: () => void;
  dirty: boolean;
  d: ReturnType<typeof derive>;

  /** Onboarding */
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  onboarded: boolean;
  finishOnboarding: (p: Profile, patch: Partial<Assumptions>) => void;
  restartOnboarding: () => void;
  /** The user asked to also see the analysis for the other profile. */
  showOther: boolean;
  setShowOther: (v: boolean) => void;

  returnHome: () => void;
  savedId: string | null;
  setSavedId: (id: string | null) => void;
  openAnalysis: (entry: SavedAnalysis) => void;
  analysisVersion: number;
  startDemo: () => void;
  market: typeof MARKET | null;
  localVacancy: number | null;
  property: Property;
  /** Currently-listed comparable properties (SeLoger). */
  comparables: Comparable[];
  /** True while the comparables search is still running in the background. */
  comparablesLoading: boolean;
  /** Currently-listed rental comparables (SeLoger). */
  rentComparables: Comparable[];
  /** True while the rent comparables search is still running. */
  rentComparablesLoading: boolean;
  /** Past sold comparables (DVF) for the property's postal code / radius. */
  saleComps: DvfComp[];
  /** True while the DVF lookup is in flight. */
  saleCompsLoading: boolean;
  saleCompsError: boolean;
  /** Radius (km) around the exact address for DVF comps; null = whole postal code. */
  radiusKm: number | null;
  setRadiusKm: (v: number | null) => void;
  /** Polygon the user drew on the DVF map (null = none). */
  drawnArea: DrawnArea | null;
  setDrawnArea: (v: DrawnArea | null) => void;
  /** Geocode + set the exact address (adds the subject pin, enables radius). */
  setExactAddress: (query: string) => Promise<{ lat: number; lon: number } | null>;
  /** Local INSEE statistics (population, income…) for the commune; null until loaded. */
  marketStats: MarketStats | null;
  /** True while the INSEE lookup is in flight. */
  marketLoading: boolean;
  /** SSMSI delinquency statistics for the commune; null until loaded / unavailable. */
  crime: CrimeStats | null;
  /** True while the SSMSI lookup is in flight. */
  crimeLoading: boolean;
  /** Lycées (GT) + bac results for the commune. */
  schools: Lycee[] | null;
  /** True while the Éducation nationale lookup is in flight. */
  schoolsLoading: boolean;
  /** Yearly average €/m² (DVF indicators) for the commune; null until loaded. */
  priceHistory: PriceHistory | null;
  /** True while the price-history lookup is in flight. */
  priceLoading: boolean;
  /** Géorisques natural-risk summary for the property; null until loaded. */
  risks: GeoRisks | null;
  /** True while the Géorisques lookup is in flight. */
  risksLoading: boolean;
  /** FINESS health establishments within ~15 km of the property. */
  hospitals: Hospital[] | null;
  /** True while the FINESS lookup is in flight. */
  hospitalsLoading: boolean;
  /**
   * Start scraping a listing URL. Resolves once the subject property is ready
   * (so the UI can advance); comparables keep loading in the background.
   */
  startScrape: (url: string) => Promise<void>;
  /** Populate the analysis from manually-typed data (no scrape, no comparables). */
  applyManualEntry: (entry: ManualEntry) => void;
  comps: ReturnType<typeof compareProperty>;
  scoring: ReturnType<typeof scoreDeal>;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [savedId, setSavedId] = useState<string | null>(null);
  const [analysisVersion, setAnalysisVersion] = useState(0);
  const [mode, setMode] = useState<"demo" | "real" | null>(null);
  const market = mode === "demo" ? MARKET : null;
  const run = useRef(0);
  const [a, setA] = useState(() => propertyAssumptions(0, 0, ""));
  // Snapshot of the assumptions as first established (onboarding + the loaded
  // listing). "Réinitialiser" restores this, not the demo defaults.
  const [baseline, setBaseline] = useState<Assumptions>(a);
  const [property, setProperty] = useState<Property>(PROPERTY);
  const [comparables, setComparables] = useState<Comparable[]>([]);
  const [comparablesLoading, setComparablesLoading] = useState(false);
  const [rentComparables, setRentComparables] = useState<Comparable[]>([]);
  const [rentComparablesLoading, setRentComparablesLoading] = useState(false);
  // null = whole postal code; a number = radius (km) around the exact address.
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  // A polygon the user drew on the DVF map (null = no drawn area). When set,
  // the comparable set is restricted to sales inside it.
  const [drawnArea, setDrawnArea] = useState<DrawnArea | null>(null);
  const [marketStats, setMarketStats] = useState<MarketStats | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [crime, setCrime] = useState<CrimeStats | null>(null);
  const [crimeLoading, setCrimeLoading] = useState(false);
  const [priceHistory, setPriceHistory] = useState<PriceHistory | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [schools, setSchools] = useState<Lycee[] | null>(null);
  const [schoolsLoading, setSchoolsLoading] = useState(false);
  const [risks, setRisks] = useState<GeoRisks | null>(null);
  const [risksLoading, setRisksLoading] = useState(false);
  const [hospitals, setHospitals] = useState<Hospital[] | null>(null);
  const [hospitalsLoading, setHospitalsLoading] = useState(false);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [onboarded, setOnboarded] = useState(false);
  const [showOther, setShowOther] = useState(false);

  const loadProperty = useCallback((p: Property, values: Assumptions, demo: boolean) => {
    setAnalysisVersion((v) => v + 1);
    setSavedId(null);
    setMode(demo ? "demo" : "real");
    setProperty(p);
    setA(values);
    setBaseline(values);
    setComparables(demo ? COMPARABLES : []);
    setRentComparables(demo ? RENT_COMPARABLES : []);
    setComparablesLoading(false);
    setRentComparablesLoading(false);
    setRadiusKm(null);
    setDrawnArea(null);
    setMarketStats(null);
    setPriceHistory(null);
    setCrime(null);
    setSchools(null);
    setRisks(null);
    setHospitals(null);
    setProfileState(null);
    setShowOther(false);
    setOnboarded(false);
  }, []);

  // Restore inputs and listing data. The normal effects fetch fresh local statistics
  // and DVF sales, so a saved analysis does not need to store thousands of map rows.
  const openAnalysis = useCallback((entry: SavedAnalysis) => {
    run.current++;
    loadProperty(entry.property, entry.assumptions, entry.demo);
    setSavedId(entry.id);
    setProfileState(entry.profile);
    setShowOther(entry.showOther);
    setRadiusKm(entry.radiusKm);
    setDrawnArea(entry.drawnArea);
    setComparables(entry.comparables);
    setRentComparables(entry.rentComparables);
    setOnboarded(true);
  }, [loadProperty]);

  const returnHome = useCallback(() => {
    run.current++;
    setMode(null);
    setSavedId(null);
    setAnalysisVersion(0);
    setOnboarded(false);
    window.scrollTo(0, 0);
  }, []);

  const startDemo = useCallback(() => {
    run.current++;
    loadProperty(PROPERTY, DEFAULTS, true);
  }, [loadProperty]);

  const set = useCallback(
    <K extends keyof Assumptions>(key: K, value: Assumptions[K]) =>
      setA((prev) => ({ ...prev, [key]: value })),
    [],
  );
  const patch = useCallback((p: Partial<Assumptions>) => setA((prev) => ({ ...prev, ...p })), []);
  const reset = useCallback(() => setA(baseline), [baseline]);

  // Geocode a free-text address (Base Adresse Nationale) and set it as the
  // subject location — adds the map pin and enables radius-based comparables.
  const setExactAddress = useCallback(async (query: string) => {
    const current = run.current;
    const g = await geocodeAddress(query);
    if (!g || current !== run.current) return null;
    setProperty((prev) => ({ ...prev, address: g.label, latitude: g.lat, longitude: g.lon }));
    return { lat: g.lat, lon: g.lon };
  }, []);

  const startScrape = useCallback((rawUrl: string) => {
    const current = ++run.current;
    return new Promise<void>((resolve, reject) => {
      let subjectApplied = false;
      let settled = false;

      const applySubject = (p: Property, assumptions: Partial<Assumptions>) => {
        if (!(p.askingPrice > 0 && p.surface > 0)) {
          throw new ScrapeClientError("Prix ou surface manquant. Saisissez les informations manuellement.");
        }
        subjectApplied = true;
        loadProperty(p, propertyAssumptions(p.askingPrice, p.surface, p.type, assumptions), false);
        setComparablesLoading(true);
        setRentComparablesLoading(true);
        if (!settled) {
          settled = true;
          resolve(); // subject is ready — the UI can advance
        }
      };
      const stopLoading = () => {
        setComparablesLoading(false);
        setRentComparablesLoading(false);
      };
      const fail = (e: unknown) => {
        stopLoading();
        if (!settled) {
          settled = true;
          reject(e);
        }
      };

      (async () => {
        try {
          const { runId, datasetId, source } = await startScrapeClient(rawUrl);
          const deadline = Date.now() + POLL_DEADLINE_MS;

          // The run pushes records in order: subject → sale comps → rent comps.
          // Apply the subject immediately, then keep polling until the run ends
          // so both comparable sets fill in.
          while (current === run.current) {
            const poll = await pollScrapeClient(runId, datasetId, source, rawUrl).catch((e) => {
              // Tolerate a transient poll hiccup unless we're out of time.
              if (Date.now() > deadline) throw e;
              return null;
            });

            if (current !== run.current) break;
            if (poll) {
              if (poll.property && !subjectApplied) applySubject(poll.property, poll.assumptions ?? {});
              if (subjectApplied && poll.comparables.length) {
                setComparables(poll.comparables);
                setComparablesLoading(false);
              }
              if (subjectApplied && poll.rentComparables.length) {
                setRentComparables(poll.rentComparables);
                setRentComparablesLoading(false);
              }
              if (poll.done) {
                if (subjectApplied) {
                  setComparables(poll.comparables);
                  setRentComparables(poll.rentComparables);
                }
                stopLoading();
                if (!subjectApplied) {
                  throw new ScrapeClientError(
                    "L'annonce n'a pas pu être récupérée (protégée ou indisponible).",
                  );
                }
                return; // run finished
              }
            }

            if (Date.now() > deadline) {
              stopLoading();
              if (!subjectApplied) {
                throw new ScrapeClientError("Le scraping a dépassé le délai d'attente. Réessayez.");
              }
              return; // subject is shown; give up waiting on comparables
            }
            await sleep(POLL_INTERVAL_MS);
          }
          reject(new ScrapeClientError("Analyse remplacée."));
        } catch (e) {
          if (current === run.current) fail(e);
          else reject(e);
        }
      })();
    });
  }, [loadProperty]);

  const applyManualEntry = useCallback((entry: ManualEntry) => {
    run.current++;
    const p: Property = {
      url: "",
      title: `${entry.type} — ${entry.surface} m²`,
      address: "",
      city: entry.city,
      postalCode: entry.postalCode,
      askingPrice: entry.price,
      surface: entry.surface,
      rooms: entry.rooms ?? 0,
      bedrooms: 0,
      type: entry.type,
      dpe: "—",
      ges: "—",
      floor: "",
      year: "",
      description: "",
      photo: "",
      features: [],
      energy: { condition: null, heatingSystem: null, energySource: null },
      districtGeoId: null,
      codeInsee: entry.codeInsee ?? null,
      latitude: null,
      longitude: null,
      scrapedOn: new Date().toISOString().slice(0, 10),
    };
    const agencyFees = entry.feesIncluded ? 0 : Math.round(entry.price * 0.05);
    loadProperty(p, propertyAssumptions(entry.price, entry.surface, entry.type, { agencyFees }), false);
  }, [loadProperty]);

  const finishOnboarding = useCallback((p: Profile, values: Partial<Assumptions>) => {
    setProfileState(p);
    setA((prev) => ({ ...prev, ...values }));
    setBaseline((prev) => ({ ...prev, ...values })); // fold into the reset target
    setOnboarded(true);
  }, []);

  const restartOnboarding = useCallback(() => {
    setOnboarded(false);
    setShowOther(false);
  }, []);

  const dirty = useMemo(
    () => (Object.keys(baseline) as (keyof Assumptions)[]).some((k) => a[k] !== baseline[k]),
    [a, baseline],
  );

  const d = useMemo(() => derive(a), [a]);

  // Match responses to the active geometry. Never show a previous search while loading.
  const search = useMemo(() => {
    if (!mode) return null;
    const type = a.isHouse ? "M" : "A";
    if (drawnArea) return { polygons: [[drawnArea]], type };
    const { latitude: lat, longitude: lon, postalCode: cp } = property;
    if (radiusKm != null && lat != null && lon != null) return { lat, lon, radius: radiusKm, type };
    return /^\d{5}$/.test(cp) ? { cp, type } : null;
  }, [mode, property, a.isHouse, radiusKm, drawnArea]);
  const [result, setResult] = useState<{ search: typeof search; rows: DvfComp[] | null }>();
  const saleCompsLoading = !!search && result?.search !== search;
  const saleCompsError = !!mode && (!search || (result?.search === search && result.rows === null));
  const saleComps = useMemo(() => result?.search === search ? result.rows ?? [] : [], [search, result]);

  useEffect(() => {
    if (!search) return;
    const controller = new AbortController();
    fetchSales(search, controller.signal).then(
      (rows) => { if (!controller.signal.aborted) setResult({ search, rows }); },
      () => { if (!controller.signal.aborted) setResult({ search, rows: null }); },
    );
    return () => controller.abort();
  }, [search]);

  // Local INSEE stats: resolve the commune's INSEE code (from the property or
  // its postal code + city) then fetch population + income.
  useEffect(() => {
    if (!mode) return;
    let cancelled = false;
    const codeInsee = property.codeInsee;
    const postalCode = property.postalCode;
    const city = property.city;
    (async () => {
      const code = codeInsee ?? (postalCode ? await resolveCodeInsee(postalCode, city) : null);
      if (cancelled) return;
      if (!code) {
        setMarketStats(null);
        setMarketLoading(false);
        setCrime(null);
        setCrimeLoading(false);
        setPriceHistory(null);
        setPriceLoading(false);
        setSchools(null);
        setSchoolsLoading(false);
        return;
      }
      setMarketLoading(true);
      setCrimeLoading(true);
      setPriceLoading(true);
      setSchoolsLoading(true);
      fetchMarketStats(code).then((stats) => {
        if (cancelled) return;
        setMarketStats(stats);
        setMarketLoading(false);
      });
      fetchCrime(code).then((c) => {
        if (cancelled) return;
        setCrime(c);
        setCrimeLoading(false);
      });
      fetchPriceHistory(code).then((p) => {
        if (cancelled) return;
        setPriceHistory(p);
        setPriceLoading(false);
      });
      fetchSchools(code).then((s) => {
        if (cancelled) return;
        setSchools(s);
        setSchoolsLoading(false);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, property]);

  // Géorisques: resolve the commune code + a point (property coords, else the
  // commune centroid) then fetch the natural-risk summary.
  useEffect(() => {
    if (!mode) return;
    let cancelled = false;
    const codeInsee = property.codeInsee;
    const lat0 = property.latitude;
    const lon0 = property.longitude;
    const postalCode = property.postalCode;
    const city = property.city;
    (async () => {
      let code = codeInsee;
      let lat = lat0;
      let lon = lon0;
      if ((!code || lat == null || lon == null) && postalCode) {
        const c = await resolveCommune(postalCode, city);
        code = code ?? c?.code ?? null;
        lat = lat ?? c?.lat ?? null;
        lon = lon ?? c?.lon ?? null;
      }
      if (cancelled) return;
      if (!code || lat == null || lon == null) {
        setRisks(null);
        setRisksLoading(false);
        setHospitals(null);
        setHospitalsLoading(false);
        return;
      }
      setRisksLoading(true);
      setHospitalsLoading(true);
      fetchRisks(code, lat, lon).then((r) => {
        if (cancelled) return;
        setRisks(r);
        setRisksLoading(false);
      });
      fetchHospitals(lat, lon, 15).then((h) => {
        if (cancelled) return;
        setHospitals(h);
        setHospitalsLoading(false);
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, property]);

  const comps = useMemo(
    () => compareProperty(a, saleComps, rentComparables, market),
    [a, saleComps, rentComparables, market],
  );
  const localVacancy = marketStats?.housing?.vacancyRate ?? market?.vacancyHistory.at(-1)?.value ?? null;
  const scoring = useMemo(
    () => scoreDeal(d, a, {
      priceVsComps: comps.priceVsComps,
      localVacancy,
      marketHealth: market ? 62 : null,
    }),
    [d, a, comps.priceVsComps, localVacancy, market],
  );

  const value: Ctx = {
    a, set, patch, reset, dirty, d,
    profile,
    setProfile: setProfileState,
    onboarded,
    finishOnboarding,
    restartOnboarding,
    showOther,
    setShowOther,
    savedId, setSavedId, openAnalysis, analysisVersion, returnHome,
    startDemo,
    market,
    localVacancy,
    property,
    comparables,
    comparablesLoading,
    rentComparables,
    rentComparablesLoading,
    saleComps,
    saleCompsLoading,
    saleCompsError,
    radiusKm,
    setRadiusKm,
    drawnArea,
    setDrawnArea,
    setExactAddress,
    marketStats,
    marketLoading,
    crime,
    crimeLoading,
    priceHistory,
    priceLoading,
    schools,
    schoolsLoading,
    risks,
    risksLoading,
    hospitals,
    hospitalsLoading,
    startScrape,
    applyManualEntry,
    comps,
    scoring,
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
