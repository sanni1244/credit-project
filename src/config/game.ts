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
    maxOfflineHours: 12,
    // Items that earn sell back for this share of their price, so buy-earn-sell isn't free.
    sellBackShare: 0.9,
  },

  // Saint vs Villain: good and bad points come from items (per $1,000 spent) and from your company.
  // Level = number of digits in the points minus 3, from 0 to 10.
  conduct: {
    maxLevel: 10,
  },

  // Your own company: a way to spend on staff, with good or bad points for how you run it.
  company: {
    setupUsd: 5_000_000,
    maxStaff: 10_000,
    maxMonthsPerRun: 12,
    overheadPerStaffUsd: 1_500, // office, tools and the rest, per person per month
  },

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
