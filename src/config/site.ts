const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE = {
  name: "Billion Dollar Man",
  shortName: "Billion$Man",
  tagline: "You have $944 billion. Can you spend it all?",
  description:
    "Billion Dollar Man is a free money game: spend the world's richest man's $944 billion fortune on real, priced things, from a Big Mac to superyachts, jets, companies and whole countries.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000"),
  keywords: [
    "Billion Dollar Man",
    "spend Elon Musk's money",
    "spend a billion dollars game",
    "spend the richest man's money",
    "money spending game",
    "billionaire simulator",
    "net worth game",
    "free online game",
  ],
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
  themeColor: "#047857",
} as const;
