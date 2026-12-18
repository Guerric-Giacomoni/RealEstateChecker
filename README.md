This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Saved analyses

Use **Enregistrer** on a dashboard to save the property, project assumptions, selected area and available listing comparisons in this browser. Use **Mes analyses** to reopen a saved project or select two or more projects to compare. Updating a saved project is explicit. **Enregistrer une copie** creates a separate scenario. Clearing the site's browser storage removes saved projects. Reopening refreshes local statistics and DVF sales.

## Public site URL

Set `SITE_URL` to the canonical production origin (including HTTPS) before building. The metadata, sitemap and robots file otherwise use the Vercel production domain or the incoming host. The public pages are `/` and `/explorer`. FAQ text and structured data share `src/lib/faq.ts`.

## Checks

Run `npm test` for the finance, demo isolation and map coverage tests. They use local fixtures and temporary SQLite databases under `.next/tests`. Run `npm --prefix actors/seloger test` separately for the scraper fixtures.

## Listing scraper

Paste a Leboncoin or SeLoger URL on the landing screen (or in the top bar) to
pull real listing data — price, surface, DPE, description, photo — into the
analysis.

Rather than fetching HTML and fighting DataDome, `POST /api/scrape/start` starts
ready-made [Apify](https://apify.com) actors that return structured data:

- Leboncoin → `scrapifier/leboncoin-universal-scraper`
- SeLoger → `enheartening_scorecard/seloger-listing-scraper`

Configure a token in `.env.local` (see `.env.example`):

```
APIFY_TOKEN=your_apify_token
```

The "démo" button skips scraping and loads the built-in example property.

The browser polls `/api/scrape/poll` for the property and comparable listings.

## Data coverage

Only the demo uses example market data. Real properties start with fresh assumptions. Missing charges start at zero and the user can edit them. A rent estimate is required for rental and equivalent-home comparisons. Missing local data is excluded from scoring and the remaining weights are normalized.

The DVF endpoints page through a static sales import by SQLite row ID. Pass the returned `next` as `after` until `next` is null, including after an empty spatial page. The UI displays results only when all pages succeed. Map coverage depends on the coordinates and eligibility filters in `scripts/build-dvf.py`.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
