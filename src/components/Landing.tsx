"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import quartier from "@/assets/quartier.png";
import { useApp } from "@/lib/store";
import { questions } from "@/lib/faq";
import { UrlSearchBar } from "./UrlSearchBar";
import { ManualEntryForm } from "./ManualEntryForm";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { Icon } from "./Brand";

const features = [
  ["home", "Le juste prix", "Comparez le prix au m² aux ventes du secteur et aux annonces similaires."],
  ["chart", "Rentabilité locative", "Estimez vos rendements et ce qu’il vous reste chaque mois après crédit et charges."],
  ["compare", "Acheter ou louer", "Repérez à partir de quelle année l’achat devient plus intéressant que la location."],
  ["map", "Vie de quartier", "Explorez les risques naturels, les lycées, les hôpitaux et les tendances démographiques."],
] as const;

export function Landing() {
  const { startDemo } = useApp();
  const manual = useRef<HTMLDialogElement>(null);

  function demo() {
    startDemo();
    window.scrollTo(0, 0);
  }

  return (
    <div className="home" id="accueil">
      <SiteHeader />

      <main>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-picture">
            <Image src={quartier} alt="" fill preload sizes="(max-width: 760px) 100vw, 63vw" />
          </div>
          <div className="home-wrap">
            <div className="home-intro">
              <h1 id="home-title">Ce bien vaut-il<br/><em>son prix&nbsp;?</em></h1>
              <p>Analysez une annonce immobilière en France. Comparez les prix du quartier, calculez la rentabilité et simulez votre achat.</p>
              <UrlSearchBar variant="hero" />
              <div className="home-shortcuts">
                <button onClick={() => manual.current?.showModal()}><Icon name="pencil" size={16}/>Saisie manuelle</button>
                <span aria-hidden="true" />
                <button onClick={demo}><Icon name="play" size={18}/>Essayer la démo</button>
              </div>
            </div>
          </div>
        </section>

        <section className="home-wrap home-tools" aria-labelledby="fonctionnalites">
          <h2 id="fonctionnalites">Votre projet <em>à la loupe</em></h2>
          <div className="home-features">
            {features.map(([icon, title, detail]) => (
              <article key={icon}>
                <span><Icon name={icon} size={26} /></span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
          <Link className="home-map-link" href="/explorer">
            <Icon name="pin" size={19}/>Explorer les ventes sur la carte <Icon name="arrow" size={17}/>
          </Link>
        </section>

        <section className="home-wrap home-compare">
          <div>
            <h2>Vous hésitez <br/><em>entre deux biens&nbsp;?</em></h2>
            <p>Enregistrez chaque analyse, puis comparez les biens côte à côte dans « Mes analyses ». Ajustez le budget travaux ou l’apport et exportez votre rapport en PDF.</p>
            <button onClick={demo}>Essayer avec un exemple <Icon name="arrow" size={17}/></button>
          </div>
          <div className="home-sample">
            <div><Icon name="compare" size={20}/> Comparaison <span>Exemple</span></div>
            <table>
              <thead><tr><th scope="col">Bien</th><th scope="col">T2 · Nantes</th><th scope="col">T3 · Angers</th></tr></thead>
              <tbody>
                {[
                  ["Surface", "42 m²", "58 m²"],
                  ["Prix", "168 000 €", "174 000 €"],
                  ["Prix au m²", "4 000 €", "3 000 €"],
                  ["Travaux", "8 000 €", "15 000 €"],
                ].map(([label, left, right]) => (
                  <tr key={label}><th scope="row">{label}</th><td>{left}</td><td>{right}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="home-wrap home-faq" aria-labelledby="faq">
          <h2 id="faq">Questions<br/><em>fréquentes</em></h2>
          <div>
            {questions.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}<Icon name="plus" size={21}/></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />

      <dialog ref={manual} aria-labelledby="manual-title" className="fixed inset-0 m-auto max-h-[92dvh] w-[94vw] max-w-xl overflow-auto rounded-2xl bg-white p-4 text-ink shadow-2xl backdrop:bg-[#062820]/45">
        <div className="flex items-center justify-between px-2 pb-3">
          <h2 className="text-xl font-semibold" id="manual-title">Saisie manuelle</h2>
          <button onClick={() => manual.current?.close()} aria-label="Fermer" className="rounded-lg p-2 hover:bg-slate-100"><Icon name="close"/></button>
        </div>
        <ManualEntryForm onSuccess={() => manual.current?.close()} />
      </dialog>
    </div>
  );
}
