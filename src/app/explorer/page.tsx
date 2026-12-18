import Image from "next/image";
import panorama from "@/assets/panorama.png";
import { Icon } from "@/components/Brand";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { pageMetadata } from "@/lib/site";
import { ZoneExplorer } from "@/components/explorer/ZoneExplorer";

import "./explorer.css";

export function generateMetadata() {
  return pageMetadata(
    "/explorer",
    "Carte des ventes immobilières DVF 2025 en France – ImmoCheck",
    "Recherchez une commune, tracez une zone sur la carte et comparez les prix au m² des appartements et maisons vendus en 2025.",
  );
}

export default function ExplorerPage() {
  return (
    <div className="home explorer-page" id="accueil">
      <SiteHeader />
      <main>
        <section className="home-hero zone-hero" aria-labelledby="zone-title">
          <div className="home-picture">
            <Image src={panorama} alt="" fill preload sizes="(max-width: 760px) 100vw, 64vw" />
          </div>
          <div className="home-wrap">
            <div className="home-intro">
              <div className="zone-source"><Icon name="map" size={17} /> Ventes immobilières · DVF 2025</div>
              <h1 id="zone-title">Explorez les prix<br /><em>par quartier</em></h1>
              <p>Découvrez à quel prix les maisons et les appartements se sont vendus dans votre quartier.</p>
            </div>
          </div>
        </section>
        <ZoneExplorer />
      </main>
      <SiteFooter />
    </div>
  );
}
