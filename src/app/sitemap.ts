import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
  return ["/", "/explorer", "/source"].map((path) => ({ url: new URL(path, origin).href }));
}
