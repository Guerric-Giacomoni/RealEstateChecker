"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { readAnalyses, removeAnalysis, storeAnalysis, type SavedAnalysis } from "@/lib/saved";
import { buyVsRent, derive } from "@/lib/finance";
import { eur, eurM2, eurMonth, eurMonthSigned, fullDate, pct, years } from "@/lib/format";
import { Icon } from "./Brand";

const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#08795d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#075d4a] disabled:opacity-45 disabled:cursor-not-allowed";
const secondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-[#cddbd6] bg-white px-4 py-2.5 text-sm font-semibold text-[#163e35] hover:bg-[#f3faf6]";
const storageError = "Impossible d’accéder aux analyses. Vérifiez le stockage de ce navigateur et l’espace disponible.";

type View = "save" | "list" | "compare" | "saved";

export type LibraryHandle = { save: () => void };

export function AnalysisLibrary({ saveRef }: { saveRef?: Ref<LibraryHandle> }) {
  const app = useApp();
  const router = useRouter();
  const onHome = usePathname() === "/";
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>("list");
  const [items, setItems] = useState<SavedAnalysis[]>([]);
  const [name, setName] = useState("");
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const chosen = items.filter((item) => selected.includes(item.id));
  const active = items.find((item) => item.id === app.savedId);

  useEffect(() => {
    const refresh = () => {
      try {
        setItems(readAnalyses(localStorage));
        setError("");
      } catch {
        setError(storageError);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  function show(next: View) {
    setRemoveId(null);
    setView(next);
    setSelected([]);
    setName(active?.name ?? `${app.property.type} · ${app.property.city} · ${app.a.surface} m²`);
    dialog.current?.showModal();
  }

  useImperativeHandle(saveRef, () => ({ save: () => show("save") }));

  function save(copy: boolean) {
    if (!name.trim() || !app.profile) return;
    try {
      const id = !copy && active ? active.id : crypto.randomUUID();
      const entry: SavedAnalysis = {
        id, name: name.trim(), savedAt: new Date().toISOString(),
        demo: app.market !== null, profile: app.profile, showOther: app.showOther,
        property: app.property, assumptions: app.a,
        comparables: app.comparables, rentComparables: app.rentComparables,
        radiusKm: app.radiusKm, drawnArea: app.drawnArea, priceVsComps: app.comps.priceVsComps,
      };
      setItems(storeAnalysis(localStorage, entry));
      app.setSavedId(id);
      setError("");
      setView("saved");
    } catch {
      setError(storageError);
    }
  }

  function remove(id: string) {
    try {
      setItems(removeAnalysis(localStorage, id));
      if (app.savedId === id) app.setSavedId(null);
      setSelected(selected.filter((v) => v !== id));
      setRemoveId(null);
      setError("");
    } catch {
      setError(storageError);
    }
  }

  function open(entry: SavedAnalysis) {
    dialog.current?.close();
    app.openAnalysis(entry);
    if (onHome) window.scrollTo(0, 0);
    else router.push("/");
  }

  function newAnalysis() {
    dialog.current?.close();
    app.returnHome();
    if (!onHome) router.push("/");
  }

  return (
    <>
      <button type="button" className="home-library" onClick={() => show("list")}>
        <Icon name="bookmark" size={17}/>
        Mes analyses{items.length > 0 && <span className="rounded-full bg-[#daf1e7] px-2 text-xs leading-5 text-[#075d4a]">{items.length}</span>}
      </button>
      <dialog ref={dialog} aria-labelledby="library-title"
        className={`fixed inset-0 m-auto max-h-[90dvh] w-[94vw] overflow-auto overscroll-contain rounded-2xl bg-white text-left text-ink shadow-2xl backdrop:bg-[#062820]/45 ${view === "compare" ? "max-w-6xl" : view === "list" ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-5 py-4">
          <h2 id="library-title" className="text-xl font-semibold tracking-tight">
            {{ save: "Enregistrer l’analyse", list: "Mes analyses", compare: "Comparer les biens", saved: "Analyse enregistrée" }[view]}
          </h2>
          <button type="button" aria-label="Fermer" onClick={() => dialog.current?.close()} className="rounded-lg p-2 hover:bg-slate-100"><Icon name="close"/></button>
        </div>
        <div className="space-y-4 p-5 text-sm">
          {error && <p role="alert" className="text-bad">{error}</p>}
          {view === "save" && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(false); }}>
              <label className="block font-medium">Nom de l’analyse
                <input required maxLength={90} value={name} onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 p-3 font-normal" />
              </label>
              <p className="leading-relaxed text-slate-600">Le bien et vos hypothèses financières seront conservés uniquement dans ce navigateur. Les données locales seront actualisées à la réouverture.</p>
              {(app.saleCompsLoading || app.rentComparablesLoading || app.comparablesLoading) &&
                <p className="text-amber-800">Recherche en cours. Seuls les résultats déjà disponibles seront enregistrés.</p>}
              <div className="flex flex-wrap gap-2">
                <button disabled={!name.trim()} className={primary}>{active ? "Mettre à jour" : "Enregistrer"}</button>
                {active && <button type="button" className={secondary} disabled={!name.trim()} onClick={() => save(true)}>Enregistrer une copie</button>}
              </div>
            </form>
          )}
          {view === "saved" && (
            <>
              <p className="break-words">« {name.trim()} » figure dans vos analyses sur ce navigateur.</p>
              <div className="flex flex-wrap gap-2">
                <button className={primary} onClick={() => setView("list")}>Mes analyses</button>
                <button className={secondary} onClick={app.returnHome}>Analyser un autre bien</button>
              </div>
            </>
          )}
          {view === "list" && (
            <>
              <p className="text-slate-600">Vos analyses restent sur ce navigateur. Effacer les données du site les supprime.</p>
              {items.length === 0 && !error && (
                <div className="rounded-xl bg-[#f3f8f5] p-6 text-center">
                  <strong>Aucune analyse enregistrée</strong>
                  <p className="mt-2 text-slate-600">Utilisez « Enregistrer » sur le tableau de bord de chaque bien pour les retrouver et les comparer ici.</p>
                </div>
              )}
              {items.length > 0 && <p className="font-medium">Cochez au moins deux analyses pour les comparer.</p>}
              {items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input type="checkbox" className="size-5 shrink-0 accent-navy-700" checked={selected.includes(item.id)}
                      onChange={(e) => setSelected(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))} />
                    <span className="min-w-0">
                      <span className="block break-words font-semibold">{item.demo && "Démo · "}{item.name}</span>
                      <span className="text-xs text-muted">{item.property.city} · {eur(item.assumptions.purchasePrice)} · {fullDate(item.savedAt.slice(0, 10))}</span>
                    </span>
                  </label>
                  <button className="font-semibold text-navy-700 hover:underline" onClick={() => open(item)}>Ouvrir</button>
                  <button className="p-2 text-muted hover:text-bad" aria-label={`Supprimer ${item.name}`} onClick={() => setRemoveId(item.id)}><Icon name="trash" /></button>
                  {removeId === item.id && (
                    <div className="flex w-full flex-wrap gap-3 border-t border-line pt-3">
                      Supprimer cette analyse ?
                      <button className="font-medium text-bad" onClick={() => remove(item.id)}>Supprimer</button>
                      <button onClick={() => setRemoveId(null)}>Annuler</button>
                    </div>
                  )}
                </div>
              ))}
              <div className="sticky -bottom-5 flex flex-wrap items-center gap-2 bg-white py-3">
                {items.length > 0 && <button className={primary} disabled={chosen.length < 2} onClick={() => setView("compare")}><Icon name="compare" />Comparer ({chosen.length})</button>}
                <button className={secondary} onClick={newAnalysis}>{saveRef ? "Nouvelle analyse" : "Analyser un bien"}</button>
              </div>
            </>
          )}
          {view === "compare" && (
            <>
              <button onClick={() => setView("list")} className="font-semibold text-navy-700">← Modifier la sélection</button>
              <p className="text-slate-600">Chaque colonne reprend les hypothèses enregistrées pour ce bien. Un tiret indique une donnée indisponible.</p>
              <Comparison entries={chosen} open={open}/>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

function Comparison({ entries, open }: { entries: SavedAnalysis[]; open: (item: SavedAnalysis) => void }) {
  const columns = entries.map((entry) => {
    const a = entry.assumptions;
    const d = derive(a);
    const horizon = buyVsRent(a).breakEvenYears;
    return {
      entry,
      metrics: [
        ["Commune", entry.property.city],
        ["Projet", entry.profile === "residence" ? "Résidence principale" : "Investissement locatif"],
        ["Surface", `${a.surface} m²`],
        ["DPE", entry.property.dpe || "—"],
        ["Prix affiché", eur(entry.property.askingPrice)],
        ["Prix retenu", eur(a.purchasePrice)],
        ["Prix au m²", eurM2(d.pricePerM2)],
        ["Écart à la médiane des ventes", entry.priceVsComps == null ? "—" : pct(entry.priceVsComps)],
        ["Travaux", eur(a.renovationBudget)],
        ["Coût total", eur(d.totalProject)],
        ["Fonds propres", eur(d.cashInvested)],
        ["Mensualité du prêt", eurMonth(d.monthlyPayment)],
        ["Loyer hors charges", eurMonth(a.monthlyRent)],
        ["Rendement net", pct(d.netYield)],
        ["Cash-flow mensuel", eurMonthSigned(d.monthlyCashFlow)],
        ["Achat avantageux après", horizon == null ? "Pas sur 30 ans" : years(horizon)],
      ],
    };
  });

  return (
    <div className="overflow-auto rounded-xl border border-line">
      <table className="tnum w-full border-collapse text-right text-[13px]">
        <caption className="sr-only">Comparaison des analyses enregistrées</caption>
        <thead className="bg-[#ebf6f0] text-navy-800">
          <tr>
            <th className="sticky left-0 w-36 bg-[#ebf6f0] p-3 text-left">Bien</th>
            {columns.map(({entry}) => (
              <th key={entry.id} scope="col" className="min-w-40 max-w-64 break-words p-3">
                {entry.demo && "Démo · "}{entry.name}
                <button className="ml-auto block pt-1 text-xs font-medium underline" onClick={() => open(entry)}>Ouvrir</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns[0]?.metrics.map(([label], i) => (
            <tr key={label} className="border-t border-line odd:bg-white even:bg-slate-50">
              <th scope="row" className="sticky left-0 min-w-28 bg-inherit p-3 text-left font-medium text-slate-600">{label}</th>
              {columns.map(({entry, metrics}) => <td className="p-3 font-semibold" key={entry.id}>{metrics[i][1]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
