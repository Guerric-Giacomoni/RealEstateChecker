import Link from "next/link";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { Icon } from "@/components/Brand";
import { pageMetadata } from "@/lib/site";
import "./source.css";

export function generateMetadata() {
  return pageMetadata("/source", "Sources et méthode de l’analyse immobilière – ImmoCheck",
    "Retrouvez les sources des prix immobiliers, des annonces et des données locales, les critères de sélection des ventes DVF et les limites des simulations.");
}

const sections = [
  {
    id: "ventes", title: "Prix et annonces", icon: "home",
    rows: [
      {
        title: "Ventes enregistrées en 2025",
        text: "La Direction générale des Finances publiques publie les Demandes de valeurs foncières (DVF). La version géolocalisée associe les ventes aux parcelles. ImmoCheck utilise le millésime 2025 pour la carte et les ventes comparables. L’Alsace, la Moselle et Mayotte ne sont pas couvertes.",
        note: "La carte retient les ventes localisables de maisons et d’appartements avec un seul logement admissible par transaction, un code postal, un prix et une surface valides. Le prix au m² doit être compris entre 200 et 30 000 €. Une vente sans coordonnées ne peut pas être placée sur la carte.",
        links: [["DVF · DGFiP", "https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres"], ["DVF géolocalisées", "https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees"]],
      },
      {
        title: "Historique des prix par commune",
        text: "Les indicateurs immobiliers annuels issus des DVF fournissent le prix moyen au m² et le nombre de transactions par commune. Le graphique reprend les années disponibles dans notre import. Sa moyenne communale peut différer de la médiane des ventes dans votre périmètre.",
        links: [["Indicateurs annuels · data.gouv.fr", "https://www.data.gouv.fr/datasets/indicateurs-immobiliers-par-commune-et-par-annee-prix-et-volumes-sur-la-periode-2014-2024"]],
      },
      {
        title: "Annonces de vente et de location",
        text: "Pour un lien SeLoger ou Leboncoin, ImmoCheck utilise Apify pour lire les informations publiées, dont le prix demandé, la surface, les pièces, le DPE et la localisation. La disponibilité de ces champs dépend de l’annonce.",
        note: "Pour une annonce SeLoger, les offres similaires de vente et de location peuvent aussi servir de repères. Les montants affichés correspondent à des prix demandés. Seules les données DVF renseignent les ventes conclues.",
        links: [["SeLoger", "https://www.seloger.com/"], ["Leboncoin", "https://www.leboncoin.fr/"], ["Apify", "https://apify.com/"]],
      },
    ],
  },
  {
    id: "cartographie", title: "Localisation et cartes", icon: "map",
    rows: [
      {
        title: "Communes et adresses",
        text: "L’API Découpage administratif fournit les communes, codes postaux, codes Insee, centres et contours géographiques. La recherche d’une adresse précise s’appuie sur la Base Adresse Nationale pour obtenir ses coordonnées.",
        note: "Si le bien n’est pas localisé précisément, les recherches de risques et d’établissements de santé peuvent partir du centre de la commune. Vérifiez l’adresse avant d’interpréter une distance.",
        links: [["API Communes", "https://geo.api.gouv.fr/decoupage-administratif/communes"], ["Base Adresse Nationale", "https://adresse.data.gouv.fr/"]],
      },
      {
        title: "Fond de carte",
        text: "Les cartes utilisent les rues et les bâtiments des contributeurs d’OpenStreetMap. Leaflet affiche les repères et les zones que vous tracez. Chaque repère de vente provient des coordonnées DVF.",
        links: [["© Contributeurs OpenStreetMap", "https://www.openstreetmap.org/copyright"], ["Leaflet", "https://leafletjs.com/"]],
      },
    ],
  },
  {
    id: "quartier", title: "Vie de quartier", icon: "pin",
    rows: [
      {
        title: "Population, revenus et logement",
        text: "ImmoCheck interroge l’API Melodi de l’Insee. Le recensement et les populations historiques décrivent les habitants, leur âge, l’emploi et les logements vacants. Filosofi fournit le niveau de vie médian. Ces indicateurs portent sur la commune et leurs années de référence peuvent varier.",
        links: [["Catalogue de l’Insee", "https://catalogue-donnees.insee.fr/"]],
      },
      {
        title: "Risques naturels",
        text: "Géorisques et la base GASPAR recensent les risques et les arrêtés de catastrophe naturelle de la commune. Selon les coordonnées disponibles, le rapport présente aussi la sismicité, le retrait-gonflement des argiles et la proximité de zones inondables.",
        links: [["Géorisques", "https://www.georisques.gouv.fr/"], ["GASPAR", "https://www.georisques.gouv.fr/glossaire/gaspar"]],
      },
      {
        title: "Sécurité",
        text: "Les bases du Service statistique ministériel de la sécurité intérieure (SSMSI) couvrent les faits enregistrés par la police et la gendarmerie. Les taux pour 1 000 habitants comparent commune, département et France. Certains petits effectifs ne sont pas publiés. Ces chiffres ne décrivent pas une rue précise.",
        links: [["Bases communales et départementales", "https://www.data.gouv.fr/datasets/bases-statistiques-communale-departementale-et-regionale-de-la-delinquance-enregistree-par-la-police-et-la-gendarmerie-nationales"]],
      },
      {
        title: "Lycées et résultats au bac",
        text: "Pour chaque lycée général et technologique de la commune, ImmoCheck retient les derniers indicateurs de résultats disponibles auprès de l’Éducation nationale. L’annuaire des établissements complète l’adresse et la position sur la carte.",
        links: [["Indicateurs des lycées", "https://data.education.gouv.fr/explore/assets/fr-en-indicateurs-de-resultat-des-lycees-gt_v2/"], ["Annuaire de l’éducation", "https://data.education.gouv.fr/explore/assets/fr-en-annuaire-education/"]],
      },
      {
        title: "Hôpitaux et cliniques",
        text: "Le répertoire FINESS des établissements sanitaires et sociaux fournit les établissements, catégories et coordonnées. ImmoCheck sélectionne les hôpitaux et cliniques de l’import situés à moins de 15 km du point de référence. Les distances sont mesurées à vol d’oiseau.",
        links: [["FINESS · Structures", "https://www.data.gouv.fr/datasets/finess-structures-1"]],
      },
    ],
  },
  {
    id: "methode", title: "Méthode de calcul", icon: "sliders",
    rows: [
      {
        title: "Vos informations et vos hypothèses",
        text: "En saisie manuelle, vous fournissez les caractéristiques du bien. Le questionnaire complète le projet avec votre apport, le crédit, le loyer, les travaux et les charges. Les taux proposés sont des hypothèses modifiables. Une dépense laissée à zéro est exclue du calcul.",
        links: [],
      },
      {
        title: "Simulations et limites",
        text: "Le rendement net rapporte les loyers après vacance et charges au coût du projet. Le cash-flow déduit aussi le financement. La comparaison achat-location suit le patrimoine dans les deux scénarios, en tenant compte de l’épargne et de la revente. Les résultats varient avec les hypothèses saisies.",
        note: "Les illustrations et simulations de démonstration utilisent un exemple. Les analyses de biens réels ne reprennent aucune valeur de cet exemple pour combler une donnée manquante. Les analyses enregistrées restent dans le navigateur utilisé.",
        links: [],
      },
    ],
  },
] as const;

export default function SourcePage() {
  return (
    <div className="home sources" id="accueil">
      <SiteHeader />
      <main>
        <div className="sources-intro">
          <h1>Sources et méthode</h1>
          <p>D’où viennent les chiffres de votre analyse immobilière&nbsp;? Retrouvez les données utilisées, leur périmètre et les limites à connaître.</p>
        </div>
        <div className="home-wrap source-grid">
          <nav aria-label="Sommaire des sources">
            {sections.map(({ id, title, icon }) => <a key={id} href={`#${id}`}><Icon name={icon} />{title}</a>)}
          </nav>
          <div>
            {sections.map(({ id, title, rows }) => (
              <section key={id} aria-labelledby={id}>
                <h2 id={id}>{title}</h2>
                {rows.map((row) => (
                  <article key={row.title}>
                    <h3>{row.title}</h3>
                    <p>{row.text}</p>
                    {"note" in row && <p>{row.note}</p>}
                    {row.links.length > 0 && <div>
                      {row.links.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}
                    </div>}
                  </article>
                ))}
              </section>
            ))}
            <Link href="/explorer" className="action dark">Voir les ventes sur la carte <Icon name="arrow" /></Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
