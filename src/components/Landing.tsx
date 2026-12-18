"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import panorama from "@/assets/panorama.png";
import { useApp } from "@/lib/store";
import { questions } from "@/lib/faq";
import { buyVsRent, derive } from "@/lib/finance";
import { eur, eurSigned, pct } from "@/lib/format";
import { DEFAULTS, PROPERTY } from "@/lib/mock";
import { UrlSearchBar } from "./UrlSearchBar";
import { ManualEntryForm } from "./ManualEntryForm";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { Icon } from "./Brand";

export function Landing() {
  const { startDemo } = useApp();
  const manual = useRef<HTMLDialogElement>(null);

  function demo() {
    startDemo();
    window.scrollTo(0, 0);
  }

  return (
    <div className="home landing" id="accueil">
      <SiteHeader />
      <main>
        <section className="skyline" aria-labelledby="home-title">
          <div className="panorama">
            <Image src={panorama} alt="" fill preload placeholder="blur" sizes="(max-width: 760px) 920px, 100vw" />
          </div>
          <div className="home-wrap pitch">
            <h1 id="home-title">Ce bien vaut-il<br />vraiment son prix&nbsp;?</h1>
            <div className="pitch-form">
              <p>Comparez les ventes du quartier, simulez votre achat et calculez la rentabilité d’une annonce immobilière.</p>
              <UrlSearchBar variant="hero" />
              <div className="home-shortcuts">
                <button onClick={() => manual.current?.showModal()}><Icon name="pencil" size={16}/>Saisie manuelle</button>
                <button onClick={demo}><Icon name="play" size={17}/>Essayer la démo</button>
              </div>
            </div>
          </div>
        </section>

        <div className="home-wrap page-frame">
          <section aria-labelledby="fonctionnalites" className="steps">
            <h2 id="fonctionnalites">Comment ça marche&nbsp;?</h2>
            <ol>
              <li>
                <span><Icon name="link" /></span>
                <h3>Ajoutez une annonce</h3>
                <p>Collez un lien SeLoger ou Leboncoin. Vous pouvez aussi renseigner vous-même la commune, le prix et la surface.</p>
                <button onClick={() => manual.current?.showModal()}>Saisir un bien <Icon name="arrow" size={16} /></button>
              </li>
              <li>
                <span><Icon name="sliders" /></span>
                <h3>Précisez votre projet</h3>
                <p>Indiquez si vous comptez habiter le bien ou le louer. Ajustez l’apport, le crédit, le loyer et les travaux.</p>
                <a href="#cas-usage">Voir les cas d’usage <Icon name="arrow" size={16} /></a>
              </li>
              <li>
                <span><Icon name="chart" /></span>
                <h3>Comparez les résultats</h3>
                <p>Tracez une zone sur la carte pour comparer les prix de vente au m². Dans le rapport, vérifiez l’effet des travaux sur votre budget.</p>
                <Link href="/explorer">Explorer les ventes <Icon name="arrow" size={16} /></Link>
              </li>
            </ol>
          </section>

          <section className="cases" aria-labelledby="cas-usage">
            <h2 id="cas-usage">Cas d’usage</h2>
            <UseCase rental={false} />
            <UseCase rental />
          </section>

          <section id="comparer" className="compare-section">
            <div>
              <span className="eyebrow">Mes analyses</span>
              <h2>Deux biens en vue&nbsp;?<br />Comparez-les côte à côte.</h2>
              <p>Enregistrez vos analyses dans ce navigateur. Dans «&nbsp;Mes analyses&nbsp;», cochez les biens pour comparer prix, travaux et rentabilité. Chaque rapport peut être téléchargé en PDF.</p>
              <a className="action" href="#analyser">Analyser un bien <Icon name="arrow" /></a>
            </div>
            <div className="sample">
              <div className="sample-title"><Icon name="compare" /> Comparaison <span>Exemple</span></div>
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

          <section className="home-faq" aria-labelledby="faq">
            <div>
              <h2 id="faq">Questions fréquentes</h2>
              <Link href="/source">Nos sources et notre méthode <Icon name="arrow" size={16} /></Link>
            </div>
            <div>
              {questions.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<Icon name="plus" size={20}/></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />

      <dialog ref={manual} aria-labelledby="manual-title" className="fixed inset-0 m-auto max-h-[92dvh] w-[94vw] max-w-xl overflow-auto rounded-2xl bg-white p-4 text-ink shadow-2xl backdrop:bg-[#03051a]/45">
        <div className="flex items-center justify-between px-2 pb-3">
          <h2 className="text-xl font-semibold" id="manual-title">Saisie manuelle</h2>
          <button onClick={() => manual.current?.close()} aria-label="Fermer" className="rounded-lg p-2 hover:bg-slate-100"><Icon name="close"/></button>
        </div>
        <ManualEntryForm onSuccess={() => manual.current?.close()} />
      </dialog>
    </div>
  );
}

function UseCase({ rental }: { rental: boolean }) {
  const { startDemo, finishOnboarding } = useApp();
  const [value, setValue] = useState(rental ? DEFAULTS.monthlyRent : DEFAULTS.plannedStayYears);
  const changes = rental ? { monthlyRent: value } : { plannedStayYears: value };
  const assumptions = { ...DEFAULTS, ...changes };
  const { monthlyCashFlow, netYield } = derive(assumptions);
  const row = rental ? null : buyVsRent(assumptions, 30).rows[value - 1];
  const difference = row ? row.buyWealth - row.rentWealth : monthlyCashFlow;

  function openExample() {
    startDemo();
    finishOnboarding(rental ? "locatif" : "residence", changes);
    window.scrollTo(0, 0);
  }

  return (
    <article id={rental ? "investir" : "acheter"} className="case">
      <div className="case-copy">
        <span className="eyebrow">{rental ? "02 / Investissement locatif" : "01 / Résidence principale"}</span>
        <h3>{rental ? "Que reste-t-il du loyer chaque mois ?" : "Acheter ou continuer à louer ?"}</h3>
        <p>{rental
          ? "Testez un loyer et mesurez ce qu’il reste après les mensualités de crédit, les charges et les périodes sans locataire. Vérifiez le rendement net avant impôt."
          : "Comparez votre patrimoine en achetant ou en louant un logement équivalent. Faites varier la durée de votre projet pour voir quand l’achat prend l’avantage."}</p>
        <button className="action dark" onClick={openExample}>Ouvrir cette simulation <Icon name="arrow" size={17} /></button>
      </div>
      <div className="case-stage">
        <div className="sample">
          <div className="sample-title"><Icon name={rental ? "chart" : "home"} /> {PROPERTY.city} · {DEFAULTS.surface} m² <span>Démo</span></div>
          <div className="sim-line">Prix du bien <b>{eur(DEFAULTS.purchasePrice)}</b></div>
          <label>
            <span className="sim-line">{rental ? "Loyer hors charges" : "Durée du projet"} <b>{rental ? eur(value) : value + (value === 1 ? " an" : " ans")}</b></span>
            <input type="range" min={rental ? 450 : 1} max={rental ? 1100 : 30} step={rental ? 5 : 1}
              value={value} onChange={(e) => setValue(Number(e.target.value))} />
          </label>
          <div className="sim-result" aria-live="polite">
            {rental ? "Cash-flow mensuel" : "Écart de patrimoine à la revente"}
            <strong>{eurSigned(difference)}</strong>
            {rental ? "Rendement net de " + pct(netYield) : "Achat moins location, épargne comprise"}
          </div>
        </div>
      </div>
    </article>
  );
}
