# Billion Dollar Man

A web game: spend a $944B fortune on real, priced things. Work in progress.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

`npm run dev` and `npm run build` first run `npm run catalogue`, which turns the CSV in `data/` into `public/catalogue.json` (loaded once by the browser, about 70 KB gzipped for 5,000 items).

## The catalogue

- Put the full research catalogue at `data/item-catalogue.csv` (5,014 items, same columns as `data/sample-catalogue.csv`).
- Without it, the game uses the 50-item sample and shows a yellow notice.

## What works now (Free Spend)

- Balance bar with progress, $ / ₦ toggle (₦1,398.68 per $, 16 Dec 2026), x1 / x10 / x100 buying
- Fast browsing: search, category chips with counts, price bands, sort, "I can afford it", "Things I own", virtualised grid (TanStack Virtual) so 5,000 cards stay smooth
- Spend flow: buy, sell back at full price, receipt drawer, start over, saved in localStorage
- Rules from the catalogue: unique items, `daily_cap` per item per day, `locked_until_signup`, one item per `own_group`, 18+ items hidden (`age_gate`)
- $10B guest limit with a sign-up prompt (sign-up is a test-only placeholder until auth exists)
- `/api/health` checks MongoDB when `MONGODB_URI` is set

## Game rules

All rules are in `src/config/game.ts`. Three are defaults until decided:

| Rule | Default | Other option |
| --- | --- | --- |
| Free 10-minute Rush for guests before the $10B sign-up | yes (`guestFreeRush: true`) | no |
| How often a player can hold the Presidency | once at a time, 30-day cooldown | once ever |
| What the world president changes | one category per term | every price |

World president term: 7 days (decided 29 Dec 2026).

## MongoDB

On Vercel the MongoDB integration sets `MYKEY_MONGODB_URI`. Locally, run `vercel env pull .env.local` or copy `.env.example` to `.env.local`. Never commit it.

## Next up

1. 10-minute Rush mode (timer, rules in `GAME.rush`)
2. Real sign-up and saving players to MongoDB
3. Saint or Villain meters (good / bad points are already in the catalogue)
4. Admin visitor dashboard
