import Link from "next/link";
import { useApp } from "@/lib/store";

const paths = {
  sliders: "M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 11h16",
  coins: "M3 6a7 3 0 1 0 14 0 7 3 0 1 0-14 0M3 6v5c0 2 3 3 7 3m7-8v4M3 11v5c0 2 3 3 6 3M21 16a5 5 0 1 0-10 0 5 5 0 1 0 10 0Z",
  bank: "M2 9l10-6 10 6H2zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20",
  chevron: "m6 9 6 6 6-6",
  bookmark: "M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4-7 4z",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  play: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM10 8l6 4-6 4z",
  pencil: "M15 5l4 4M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1z",
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16",
  chart: "M3 3v18h18M7 16v-4m5 4V9m5 7V6",
  home: "M2 11l10-8 10 8M5 9v12h14V9M10 21v-7h4v7",
  compare: "M3 4h7v16H3zM14 4h7v16h-7zM5.5 8h2m9 0h2M5.5 12h2m9 0h2",
  close: "M6 6l12 12M6 18 18 6",
  trash: "M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7",
  plus: "M5 12h14M12 5v14",
  menu: "M3 6h18M3 12h18M3 18h18",
  check: "M4 12l5 5L20 6",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  document: "M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4",
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}

export function Wordmark() {
  const { returnHome } = useApp();
  return (
    <Link href="/" onClick={returnHome} aria-label="ImmoCheck, accueil" className="inline-flex items-center gap-2 text-[23px] font-bold tracking-[-0.06em] text-[#122f2b]">
      <svg width="35" height="37" viewBox="0 0 36 38" fill="none" aria-hidden="true">
        <path d="M3 17 18 4l15 13v13a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#08795d"/>
        <path d="m11 21 5 5 10-11" stroke="white" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <span>Immo<span className="text-[#08795d]">Check</span></span>
    </Link>
  );
}
