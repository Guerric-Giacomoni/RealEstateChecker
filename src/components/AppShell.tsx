"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import quartier from "@/assets/quartier.png";
import "./dashboard.css";
import { useApp } from "@/lib/store";
import { buyVsRent } from "@/lib/finance";
import { eur, eurM2, eurMonthSigned, pct, years as fmtYears } from "@/lib/format";
import { AssumptionsRecap, PropertyCard } from "./AssumptionsPanel";
import type { LibraryHandle } from "./AnalysisLibrary";
import { Icon, type IconName } from "./Brand";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { Landing } from "./Landing";
import { Onboarding } from "./Onboarding";
import { PartnersSection } from "./PartnersSection";
import { UrlSearchBar } from "./UrlSearchBar";
import { TabBien } from "./tabs/TabBien";
import { TabRentabilite } from "./tabs/TabRentabilite";
import { TabAcheterLouer } from "./tabs/TabAcheterLouer";
import { TabMarche } from "./tabs/TabMarche";
import { TabHypotheses } from "./tabs/TabHypotheses";

type TabId = "bien" | "rentabilite" | "acheter" | "marche" | "hypotheses";

const ALL_TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "bien", label: "Le bien", icon: "home" },
  { id: "acheter", label: "Acheter ou louer", icon: "compare" },
  { id: "rentabilite", label: "Rentabilité locative", icon: "chart" },
  { id: "marche", label: "Marché & quartier", icon: "map" },
  { id: "hypotheses", label: "Hypothèses du projet", icon: "sliders" },
];

export function AppShell() {
  const { onboarded, analysisVersion } = useApp();
  if (!analysisVersion) return <Landing />;
  if (!onboarded) return <Onboarding key={analysisVersion} />;
  return <Dashboard key={analysisVersion} />;
}

/* ================================================================== */

/**
 * Rasterise each `.export-page` (tab) and place it on its own A4 page, then
 * download the PDF directly. Leaflet maps are skipped (cross-origin tiles can't
 * be captured to a canvas).
 */
async function exportToPdf(filename: string) {
  const [{ jsPDF }, html2canvas] = await Promise.all([
    import("jspdf"),
    import("html2canvas-pro").then((m) => m.default),
  ]);
  const pages = Array.from(document.querySelectorAll<HTMLElement>(".export-page"));
  if (pages.length === 0) return;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const margin = 8;
  const cw = pw - margin * 2;

  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      // Avoid cloning the interactive dashboard and every other tab for each page.
      ignoreElements: (n) => n.matches(".leaflet-container, .dashboard > main, .home-header, .home-foot")
        || (n.classList.contains("export-page") && n !== pages[i]),
    });
    const img = canvas.toDataURL("image/jpeg", 0.9);
    const ih = (canvas.height * cw) / canvas.width;

    if (i > 0) doc.addPage();
    let heightLeft = ih;
    let position = 0;
    doc.addImage(img, "JPEG", margin, position, cw, ih);
    heightLeft -= ph;
    while (heightLeft > 0) {
      position = heightLeft - ih; // shift the image up onto the next page
      doc.addPage();
      doc.addImage(img, "JPEG", margin, position, cw, ih);
      heightLeft -= ph;
    }
  }
  doc.save(filename);
}

const renderTab = (id: TabId) =>
  id === "bien" ? (
    <TabBien />
  ) : id === "rentabilite" ? (
    <TabRentabilite />
  ) : id === "acheter" ? (
    <TabAcheterLouer />
  ) : id === "marche" ? (
    <TabMarche />
  ) : (
    <TabHypotheses />
  );

function Dashboard() {
  const { profile, showOther, setShowOther, market } = useApp();
  const isResidence = profile === "residence";
  // Opens a full-screen, responsive preview of the report; the PDF is only
  // generated when the user taps the floating print button.
  const [exporting, setExporting] = useState(false);

  const tabs = useMemo(() => {
    const primary: TabId = isResidence ? "acheter" : "rentabilite";
    const secondary: TabId = isResidence ? "rentabilite" : "acheter";
    const visible: TabId[] = ["bien", primary, "marche", "hypotheses"];
    if (showOther) visible.splice(2, 0, secondary);
    return ALL_TABS.filter((t) => visible.includes(t.id)).sort(
      (x, y) => visible.indexOf(x.id) - visible.indexOf(y.id),
    );
  }, [isResidence, showOther]);

  const [tab, setTab] = useState<TabId>(isResidence ? "acheter" : "rentabilite");
  // Derived so a hidden/invalid selection falls back without a setState-in-effect.
  const activeTab: TabId = tabs.some((t) => t.id === tab)
    ? tab
    : isResidence
      ? "acheter"
      : "rentabilite";

  const library = useRef<LibraryHandle>(null);
  const tabBar = useRef<HTMLDivElement>(null);
  const [recapOpen, setRecapOpen] = useState(false);

  function jump(id: TabId) {
    setTab(id);
    setRecapOpen(false);
    if (tabBar.current && tabBar.current.getBoundingClientRect().top <= 0) {
      tabBar.current.scrollIntoView();
    }
  }

  return (
    <div className="app-root home dashboard" id="accueil">
      <SiteHeader saveRef={library} />
      <main>
        <DashboardHero onSave={() => library.current?.save()} onExport={() => setExporting(true)} exporting={exporting} />
        <SummaryStrip onJump={jump} />

        <div ref={tabBar}>
          <div className="report-nav">
            <div className="home-wrap">
              <nav aria-label="Onglets de l’analyse" className="no-scrollbar">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    aria-current={t.id === activeTab ? "true" : undefined}
                    onClick={() => jump(t.id)}
                  >
                    <Icon name={t.icon} size={17} /> {t.label}
                  </button>
                ))}
              </nav>
              <button
                className="report-mode"
                aria-pressed={showOther}
                onClick={() => {
                  if (showOther && tab === (isResidence ? "rentabilite" : "acheter")) {
                    jump(isResidence ? "acheter" : "rentabilite");
                  }
                  setShowOther(!showOther);
                }}
              >
                <Icon name={showOther ? "close" : "plus"} size={16} />
                {showOther ? "Masquer l’autre analyse" : isResidence ? "Ajouter l’analyse locative" : "Comparer achat et location"}
              </button>
            </div>
          </div>

          <div className="home-wrap report-grid">
            <aside>
              <button className="recap-toggle" onClick={() => setRecapOpen(!recapOpen)}
                aria-controls="report-recap" aria-expanded={recapOpen}>
                <Icon name="home" /> Détails du bien et hypothèses <Icon name="chevron" />
              </button>
              <div id="report-recap" data-open={recapOpen}>
                <PropertyCard />
                <AssumptionsRecap onEdit={() => jump("hypotheses")} />
              </div>
            </aside>

            <div className="report-tab" aria-label={tabs.find(t => t.id === activeTab)?.label} role="region">
              {renderTab(activeTab)}
              {/* Masqué pour l'instant — remettre `true` pour réafficher. */}
              {false && <PartnersSection />}
            </div>
          </div>
        </div>

        <p className="home-wrap report-disclaimer">
          {market
            ? "Démonstration · Ce bien et certaines données sont fictifs. Les calculs utilisent les hypothèses affichées."
            : "Les résultats dépendent des informations du bien, des données publiques disponibles et de vos hypothèses. Vérifiez les montants et les charges avant toute décision."}
        </p>
      </main>
      <SiteFooter />

      {exporting && <ExportDocument tabs={tabs} onClose={() => setExporting(false)} />}
    </div>
  );
}

/* ================================================================== */

/** Responsive on-screen preview of the report. The PDF (one A4 page per tab)
 *  is generated only when the floating print button is tapped. */
function ExportDocument({
  tabs,
  onClose,
}: {
  tabs: { id: TabId; label: string; icon: IconName }[];
  onClose: () => void;
}) {
  const { property } = useApp();
  const [generating, setGenerating] = useState(false);
  const [failed, setFailed] = useState(false);

  const download = async () => {
    if (generating) return;
    setGenerating(true);
    setFailed(false);
    try {
      const slug = (property.city || "rapport").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      await exportToPdf(`immocheck-${slug}.pdf`);
    } catch (e) {
      console.error("[export]", e);
      setFailed(true);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="export-overlay fixed inset-0 z-[200] isolate overflow-auto bg-white">
      {/* Preview toolbar */}
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white/95 px-4 py-2 backdrop-blur sm:px-6">
        <div className="min-w-0 truncate text-[13px] font-medium text-ink">
          {failed ? <span role="alert" className="text-bad">Échec de l’export PDF. Réessayez.</span>
            : <>Aperçu du rapport · {tabs.length} onglet{tabs.length > 1 ? "s" : ""}</>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={download}
            disabled={generating}
            className="hidden rounded-lg bg-navy-600 px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:bg-navy-700 disabled:opacity-60 sm:inline-flex"
          >
            {generating ? "Génération…" : "Télécharger le PDF"}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg border border-line px-3 py-1.5 text-[12.5px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fermer
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[860px] px-4 py-6 sm:px-6">
        <div className="mb-5">
          <div className="text-[20px] font-bold text-ink">Rapport ImmoCheck</div>
          <div className="text-[13px] text-muted">
            {property.type} — {property.address ? `${property.address}, ` : ""}
            {property.postalCode} {property.city}
          </div>
        </div>
        {tabs.map((t) => (
          <section key={t.id} className="export-page mb-8">
            <h2 className="mb-3 flex items-center gap-2 border-b border-line pb-1 text-[16px] font-semibold text-navy-700">
              <Icon name={t.icon} /> {t.label}
            </h2>
            {renderTab(t.id)}
          </section>
        ))}
      </div>

      {/* Floating print / download button */}
      <button
        onClick={download}
        disabled={generating}
        aria-label="Télécharger le PDF"
        title="Télécharger le PDF"
        className="no-print fixed bottom-6 right-6 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-navy-600 text-white shadow-xl ring-4 ring-navy-600/15 transition hover:bg-navy-700 disabled:opacity-70"
      >
        {generating ? (
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
            <path d="M6 9V3h12v6" />
            <path d="M6 18H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="7" rx="1" />
          </svg>
        )}
      </button>
    </div>
  );
}

/* ================================================================== */

function DashboardHero({ onSave, onExport, exporting }: {
  onSave: () => void;
  onExport: () => void;
  exporting: boolean;
}) {
  const { property, a, market } = useApp();
  const [search, setSearch] = useState(false);

  return (
    <section className="home-hero report-hero" aria-labelledby="report-title">
      <div className="home-picture">
        <Image src={quartier} alt="" fill sizes="(max-width: 760px) 100vw, 56vw" />
      </div>
      <div className="home-wrap">
        <div className="report-intro">
          <div className="report-eyebrow">
            Mon analyse {market && <span>Démonstration</span>}
          </div>
          <h1 id="report-title">{property.type} <em>{a.surface} m²</em></h1>
          <div className="report-address">
            <span><Icon name="pin" size={16} /> {[property.address, [property.postalCode, property.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</span>
            {property.rooms > 0 && <span>{property.rooms} pièce{property.rooms > 1 ? "s" : ""}</span>}
          </div>
          <div className="report-actions">
            <button type="button" onClick={onSave}><Icon name="bookmark" size={16} />Enregistrer</button>
            <button type="button" onClick={onExport} disabled={exporting}><Icon name="document" size={16} />Exporter</button>
            <button type="button" onClick={() => setSearch(!search)} aria-expanded={search} aria-controls="report-link">
              <Icon name={search ? "close" : "link"} size={16} />{search ? "Fermer" : "Analyser une annonce"}
            </button>
          </div>
          <div id="report-link" hidden={!search}>
            <UrlSearchBar variant="bar" />
          </div>
        </div>
      </div>
    </section>
  );
}

function SummaryStrip({ onJump }: { onJump: (t: TabId) => void }) {
  const { a, d, comps, scoring, profile, showOther } = useApp();
  const model = useMemo(() => buyVsRent(a, 30), [a]);
  const isResidence = profile === "residence";
  const delta = comps.priceVsComps;
  const verdict = scoring.verdict === "GOOD" ? "Bonne affaire"
    : scoring.verdict === "BORDERLINE" ? "À la limite" : "Mauvaise affaire";

  const rental = (
    <button className="summary-item" onClick={() => onJump("rentabilite")}>
      <span className="summary-icon"><Icon name="chart" size={22} /></span>
      <span>
        <span className="summary-label">Investissement locatif</span>
        <strong className={d.monthlyCashFlow >= 0 ? "text-pos" : "text-bad"}>{eurMonthSigned(d.monthlyCashFlow)}</strong>
        <span className="summary-detail">Rendement net {pct(d.netYield)}</span>
        <span className="summary-detail">{verdict} · {scoring.score}/100</span>
      </span>
      <Icon name="arrow" />
    </button>
  );

  const residence = (
    <button className="summary-item" onClick={() => onJump("acheter")}>
      <span className="summary-icon"><Icon name="compare" size={22} /></span>
      <span>
        <span className="summary-label">Résidence principale</span>
        <strong>{model.breakEvenYears ? fmtYears(model.breakEvenYears) : "> 30 ans"}</strong>
        <span className="summary-detail">avant que l’achat devienne avantageux</span>
      </span>
      <Icon name="arrow" />
    </button>
  );

  return (
    <section className="home-wrap report-summary tnum" aria-label="Chiffres clés">
      <div className="summary-item">
        <span className="summary-icon"><Icon name="home" size={22} /></span>
        <span>
          <span className="summary-label">Prix du bien</span>
          <strong>{eur(a.purchasePrice)}</strong>
          <span className="summary-detail">{eurM2(d.pricePerM2)}</span>
          {delta != null && <span className={`summary-detail ${delta > 3 ? "text-bad" : delta < -3 ? "text-pos" : "text-warn"}`}>
            {delta > 0 ? "+" : ""}{pct(delta)} vs comparables
          </span>}
        </span>
      </div>
      {isResidence ? residence : rental}
      {showOther && (isResidence ? rental : residence)}
    </section>
  );
}
