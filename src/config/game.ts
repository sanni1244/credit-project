// Game rules in one place. The three "open" rules are defaults until Ope decides.
export const GAME = {
  fortuneUsd: 944_000_000_000,
  fortuneSource: "Forbes real-time, 23 Dec 2026",
  nairaPerUsd: 1398.68,
  nairaRateDate: "16 Dec 2026",

  // Items priced above this can be owned once per player.
  oneEachAboveUsd: 1_000_000_000,

  // Items priced above this can't be bought for now (big companies, countries, planets).
  maxBuyPriceUsd: 50_000_000_000,

  // Largest quantity one buy or sell request can ask for.
  maxQtyPerRequest: 1_000_000,

  // Guests can spend this much before sign-up is required.
  signupGateUsd: 10_000_000_000,

  // 18+ items stay hidden unless this is on AND the player signed up and passed the age check.
  adultCategoryEnabled: true,

  // Earning: items marked to earn (schools, the Presidency) pay a share of their price while
  // the player's earning switch is on. Signed-in players only; the server keeps the clock.
  earning: {
    pctPer5Min: 1,
    // Items that earn sell back for this share of their price, so buy-earn-sell isn't free.
    sellBackShare: 0.9,
  },

  // Saint vs Villain: good and bad points come from items (per $1,000 spent) and from your companies.
  // Level = number of digits in the points minus 3, from 0 to 10. Kept low-key: shown in the account
  // window, and as a reason when something is refused.
  conduct: {
    maxLevel: 10,
    // At this Villain level (and more Villain than Saint), good causes refuse your money.
    goodRefusedAtVillain: 6,
    // At this Saint level (and more Saint than Villain), the shady items refuse you.
    shadyRefusedAtSaint: 6,
  },

  // Your own companies: one small and one mega at a time, each paid for from your fortune.
  company: {
    // Open companies run by themselves: one game month every this many real seconds,
    // and no more than this many hours of running while you're away.
    secondsPerMonth: 60,
    overheadPerStaffUsd: 1_500, // office, tools and the rest, per person per month
    sizes: {
      // Mega companies pay a little more, cost more to run and sell more per person.
      small: { label: "Small company", setupUsd: 25_000_000, maxStaff: 500, wageFactor: 1, overheadFactor: 1, salesFactor: 1 },
      mega: { label: "Mega company", setupUsd: 2_000_000_000, maxStaff: 10_000, wageFactor: 1.15, overheadFactor: 1.4, salesFactor: 1.25 },
    },
  },

  // Running a country you own. Needs the Presidency item. One country to start, in real time like companies.
  country: {
    category: "Countries (estimate)",
    presidencyItem: "Buy the Presidency (satire)",
    // Run one country at a time; every this many days in a row lets you run one more.
    streakPerExtra: 30,
  },

  // Random events: one for every 6 minutes you spend in the game, good or bad.
  events: {
    onlineMinutes: 6,
    maxWaiting: 5, // events kept for you to read if you're away
    // A tick counts as time online only if the one before it was this recent.
    maxGapSeconds: 150,
  },

  // Time away: companies, countries and earning keep their full pace for the first 4 hours,
  // run calmly (at half pace, no events) up to 12 hours, then stop. Back after more than 12 hours,
  // something has usually gone wrong while you were gone: one bad event waits for you.
  away: {
    fullHours: 4,
    calmHours: 12,
    calmPace: 0.5,
  },

  // Leaderboards: richest only lists players above this; poorest lists players below zero.
  leaderboard: {
    richMinUsd: 5_000_000_000_000,
    size: 50,
  },

  // Daily reward for signed-in players, by streak day (day 7 and later pay the last amount).
  // Missing a day starts the streak again. Days follow UTC, like the daily buying limits.
  dailyRewardUsd: [100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000, 3_500_000_000, 5_000_000_000],

  // Ten-minute Rush rules from the plan (not wired into the UI yet).
  rush: {
    seconds: 600,
    maxPerItem: 20,
    priceCeilingUsd: 10_000_000_000,
    noCompanies: true,
    noCrypto: true,
    oneClubPerRun: true,
  },

  // Decided by Ope on 29 Dec 2026.
  worldPresident: {
    termDays: 7,

    // OPEN: default, waiting on Ope.
    // "one-category": the president changes prices in one category per term.
    // "all": the president changes every price.
    priceScope: "one-category" as "one-category" | "all",
    priceChangeRange: [-0.25, 0.25] as const,
    resetAfterTerm: true,
  },

  // OPEN: default, waiting on Ope.
  // "once-at-a-time": a player can hold the Presidency again later, after a cooldown.
  // "once-ever": a player can only ever hold it once.
  presidencyLimit: "once-at-a-time" as "once-at-a-time" | "once-ever",
  presidencyCooldownDays: 30,

  // OPEN: default, waiting on Ope.
  // true: a guest gets one free 10-minute Rush before the $10B sign-up gate applies.
  guestFreeRush: true,
} as const;
