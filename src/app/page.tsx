import { AppShell } from "@/components/AppShell";
import { questions } from "@/lib/faq";
import { pageMetadata, siteOrigin } from "@/lib/site";

const description = "Analysez une annonce immobilière en France, comparez les prix de vente DVF et simulez la rentabilité locative ou l’achat face à la location.";

export function generateMetadata() {
  return pageMetadata("/", "ImmoCheck – Analyse immobilière, prix DVF et rentabilité", description);
}

export default async function Home() {
  const url = await siteOrigin();
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "ImmoCheck", url, inLanguage: "fr-FR" },
      {
        "@type": "WebApplication", name: "ImmoCheck", url, description,
        applicationCategory: "FinanceApplication", operatingSystem: "Web", inLanguage: "fr-FR",
        areaServed: { "@type": "Country", name: "France" },
      },
      {
        "@type": "FAQPage", "@id": `${url}/#faq`, inLanguage: "fr-FR",
        mainEntity: questions.map(({ question, answer }) => ({
          "@type": "Question", name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      <AppShell />
    </>
  );
}
