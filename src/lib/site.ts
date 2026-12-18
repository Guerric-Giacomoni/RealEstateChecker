import type { Metadata } from "next";
import { headers } from "next/headers";
import panorama from "@/assets/panorama.png";

// Prefer the production domain, including on preview deployments. With a configured
// domain Next can prerender these pages and the metadata routes at build time.
export async function siteOrigin() {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL).origin;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`).origin;
  }
  const host = (await headers()).get("host") ?? "localhost:3000";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  return new URL(`${local ? "http" : "https"}://${host}`).origin;
}

export async function pageMetadata(path: string, title: string, description: string): Promise<Metadata> {
  const origin = await siteOrigin();
  const url = new URL(path, origin);
  const image = new URL(panorama.src, origin);
  return {
    metadataBase: new URL(origin),
    title, description,
    applicationName: "ImmoCheck",
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "ImmoCheck", locale: "fr_FR", title, description, url,
      images: [{ url: image, width: panorama.width, height: panorama.height, alt: "Immeuble parisien sur la carte d’ImmoCheck" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
