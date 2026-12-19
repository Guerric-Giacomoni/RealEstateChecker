"use client";

import { useState, type Ref } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/store";
import { AnalysisLibrary, type LibraryHandle } from "./AnalysisLibrary";
import { Icon, Wordmark } from "./Brand";
import immeuble from "@/assets/immeuble.png";
import "./landing.css";

const groups = [
  ["Produit", [["Analyser un bien", "/#analyser"], ["Carte des ventes", "/explorer"], ["Comparer des biens", "/#comparer"]]],
  ["Cas d’usage", [["Acheter pour y vivre", "/#acheter"], ["Investir pour louer", "/#investir"]]],
  ["Ressources", [["Comment ça marche", "/#fonctionnalites"], ["Sources et méthode", "/source"], ["Questions fréquentes", "/#faq"]]],
  ["Données", [["Prix de vente", "/source#ventes"], ["Localisation", "/source#cartographie"], ["Vie de quartier", "/source#quartier"]]],
] as const;

function useSiteLinks() {
  const path = usePathname();
  const { analysisVersion, returnHome } = useApp();
  // Keep the active report or questionnaire open while browsing other pages.
  const target = path === "/" && analysisVersion ? "_blank" : undefined;
  return (href: string) => ({
    href, target,
    onNavigate: path !== "/" && href.startsWith("/#") && analysisVersion ? returnHome : undefined,
    "aria-current": path === href ? "page" as const : undefined,
  });
}

export function SiteHeader({ saveRef }: { saveRef?: Ref<LibraryHandle> }) {
  const [menu, setMenu] = useState(false);
  const links = useSiteLinks();
  const { startDemo, analysisVersion } = useApp();
  const landing = usePathname() === "/" && !analysisVersion;

  return (
    <header className="home-header" onKeyDown={(e) => { if (e.key === "Escape") setMenu(false); }}>
      {landing && <Link className="news-bar" href="/explorer">
        <span>DVF 2025</span> Les ventes immobilières en France <b>Explorer la carte <Icon name="arrow" size={14} /></b>
      </Link>}
      <div className="home-nav">
        <Wordmark />
        <nav aria-label="Navigation principale" id="home-links" data-open={menu} onClick={() => setMenu(false)}>
          <Link {...links("/#fonctionnalites")}>Comment ça marche</Link>
          <Link {...links("/#cas-usage")}>Cas d’usage</Link>
          <Link {...links("/explorer")}>Carte des ventes</Link>
          <Link {...links("/source")}>Sources</Link>
          <Link {...links("/#faq")}>FAQ</Link>
        </nav>
        <div className="home-actions">
          <AnalysisLibrary saveRef={saveRef} />
          {landing ? (
            <button type="button" className="action dark nav-cta" onClick={() => { startDemo(); window.scrollTo(0, 0); }}>Essayer la démo</button>
          ) : <Link className="action dark nav-cta" {...links("/#analyser")}>Analyser un bien</Link>}
          <button type="button" className="home-menu" aria-label="Menu" aria-expanded={menu} aria-controls="home-links" onClick={() => setMenu(!menu)}>
            <Icon name={menu ? "close" : "menu"} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const links = useSiteLinks();
  const explorer = usePathname() === "/explorer";
  return (
    <footer className="home-foot">
      <div className="home-wrap">
        <div className="foot-pitch">
          <div>
            <h2>Un bien en tête&nbsp;?<br />Vérifiez son prix avant de faire une offre.</h2>
            <div className="foot-actions">
              <Link className="action" {...links("/#analyser")}>Analyser un bien <Icon name="arrow" /></Link>
              <Link className="action glass" {...links(explorer ? "#accueil" : "/explorer")}>Explorer la carte</Link>
            </div>
          </div>
          <Image src={immeuble} alt="" sizes="(max-width: 720px) 100vw, 52vw" />
        </div>
        <div className="foot-directory">
          {groups.map(([name, entries]) => (
            <div key={name}>
              <h3>{name}</h3>
              {entries.map(([label, href]) => <Link key={href} {...links(href)}>{label}</Link>)}
            </div>
          ))}
        </div>
        <div className="foot-base">
          <Wordmark />
          <div className="foot-credits">
            <span>© {new Date().getFullYear()} ImmoCheck</span>
            <span>Réalisé par <a href="https://www.odyssee-design.com/" target="_blank" rel="noopener noreferrer">Odyssée Design</a></span>
          </div>
          <a href="#accueil">Haut de page ↑</a>
        </div>
      </div>
    </footer>
  );
}
