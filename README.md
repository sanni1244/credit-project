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

## What works now

- Balance bar with progress, $ / ₦ toggle (₦1,398.68 per $, 16 Dec 2026), x1 / x10 / x100 buying
- Hold Buy or Sell to repeat; the amount doubles every few repeats until a limit stops it
- Fast browsing: search, category chips with counts, price bands, sort, "I can afford it", "Things I own", virtualised grid
- Rules from the catalogue: unique items, `daily_cap` per item per day, `locked_until_signup`, one item per `own_group`, 18+ hidden (`age_gate`)
- Guests play on this device up to $10B, then sign up; their purchases move into the new account
- Accounts: email and password (scrypt hashes), httpOnly session cookies, log out
- Signed-in players are saved in MongoDB; every buy and sell is re-checked on the server
- Admin dashboard at `/admin` (accounts listed in `ADMIN_EMAILS`): visitors now, today, 7 days, 30 days, all time, accounts, a switch to stop counting, and an item editor to change prices, hide items or add new ones
- Items live in MongoDB (`items` collection), seeded once from `data/item-catalogue.csv`; the shop loads 40 at a time with server search, filters and cursor paging, cached on Vercel's network, the server and the browser

## Security

- Every API input is checked with zod (strict objects, size limits); no raw input reaches a Mongo query
- Rate limits in MongoDB: sign-up 5/hour per IP, log-in 20/15 min per IP and 10/15 min per email, trades 120/min per player
- State-changing requests must come from this site (Origin and Sec-Fetch-Site checks)
- Passwords hashed with scrypt; unknown emails take as long as wrong passwords
- Trades use optimistic locking, so parallel requests can't pass a limit or overspend
- Security headers: CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy
- Visitor counting stores only a random id, never IPs or emails

## Environment variables (set in Vercel)

| Name | What it is |
| --- | --- |
| `MYKEY_MONGODB_URI` | Set by Vercel's MongoDB integration (`MONGODB_URI` also works) |
| `ADMIN_EMAILS` | Comma-separated emails that can open `/admin` |
| `APP_SECRET` | Optional random string used to hash rate-limit keys |

## Game rules

All rules are in `src/config/game.ts`. Three are defaults until decided:

| Rule | Default | Other option |
| --- | --- | --- |
| Free 10-minute Rush for guests before the $10B sign-up | yes (`guestFreeRush: true`) | no |
| How often a player can hold the Presidency | once at a time, 30-day cooldown | once ever |
| What the world president changes | one category per term | every price |

World president term: 7 days (decided 29 Dec 2026).

## MongoDB

Locally, run `vercel env pull .env.local` or copy `.env.example` to `.env.local`. Never commit it. Collections and indexes are created on first use (database `billion_dollar_man`).

## Next up

1. 10-minute Rush mode (timer, rules in `GAME.rush`) and its leaderboard
2. Saint or Villain meters (good / bad points are already in the catalogue)
3. President of the World vote

## Terms, Privacy and 18+ items

- Sign-up needs two ticked boxes: the player is 18 or older, and accepts the Terms and Privacy notice. The server checks both too.
- 18+ items show only to signed-in players who confirmed their age and accepted the current Terms.
- The text is in `src/app/terms/page.tsx` and `src/app/privacy/page.tsx`. **Whenever the game changes** (new modes, ads, payments, data kept, age rules), update those pages and bump `TERMS_VERSION` and `TERMS_UPDATED` in `src/config/legal.ts`. Players with an older version are asked to accept again, and can't save trades until they do.
- Set `NEXT_PUBLIC_CONTACT_EMAIL` in Vercel to show a contact email on both pages.
