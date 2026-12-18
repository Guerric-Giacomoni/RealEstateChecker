"use client";

import { useState, type Ref } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/store";
import { AnalysisLibrary, type LibraryHandle } from "./AnalysisLibrary";
import { Icon, Wordmark } from "./Brand";
import "./landing.css";

export function SiteHeader({ saveRef }: { saveRef?: Ref<LibraryHandle> }) {
  const [menu, setMenu] = useState(false);
  const explorer = usePathname() === "/explorer";
  // Keep the current analysis or questionnaire intact when visiting another page.
  const { returnHome, analysisVersion } = useApp();
  const target = !explorer && analysisVersion ? "_blank" : undefined;

  return (
    <header className="home-header">
      <div className="home-wrap home-nav">
        <Wordmark />
        <nav aria-label="Navigation principale" id="home-links" data-open={menu} onClick={() => setMenu(false)}>
          <Link target={target} href="/#fonctionnalites" onNavigate={explorer ? returnHome : undefined}>Fonctionnalités</Link>
          <Link target={target} href="/explorer" aria-current={explorer ? "page" : undefined}>Explorer la carte <Icon name="map" size={16}/></Link>
          <Link target={target} href="/#faq" onNavigate={explorer ? returnHome : undefined}>FAQ</Link>
        </nav>
        <div className="home-actions">
          <AnalysisLibrary saveRef={saveRef} />
          <button type="button" className="home-menu" aria-label="Menu" aria-expanded={menu} aria-controls="home-links" onClick={() => setMenu(!menu)}>
            <Icon name={menu ? "close" : "menu"} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="home-foot">
      <div className="home-wrap">
        <Wordmark />
        <p>Sources publiques</p>
        <a href="https://www.data.gouv.fr/fr/datasets/demandes-de-valeurs-foncieres/">DVF</a>
        <a href="https://www.insee.fr/">Insee</a>
        <a href="https://www.georisques.gouv.fr/">Géorisques</a>
        <a href="#accueil">Haut de page ↑</a>
      </div>
    </footer>
  );
}
