"""Appends the Nuclear (satire) items to data/item-catalogue.csv (idempotent).
Bad ones need the Presidency item and a Villain (Notoriety) level; good ones are open to signed-in players."""
import csv, sys
from pathlib import Path

path = Path(sys.argv[1])
rows = list(csv.DictReader(path.open(encoding="utf-8")))
fields = list(rows[0].keys())
have = {r["name"].strip().lower() for r in rows}
SAT = "Game price set for balance (no real price exists)"
PRES = "Buy the Presidency (satire)"

def row(name, price, cap, notoriety=0, requires="", good=0.0, bad=0.0, note="satire"):
    return {
        "name": name, "category": "Nuclear (satire)", "tag": "nuclear", "price_usd": f"{float(price)}", "unique": "False",
        "confidence": "estimate", "locked_until_signup": "True", "age_gate": "0", "requires": requires, "streak_days": "0",
        "daily_cap": str(cap), "own_group": "", "impact": "", "country": "", "good_per_1000_usd": f"{float(good)}",
        "bad_per_1000_usd": f"{float(bad)}", "min_notoriety": str(notoriety), "earns_1pct_per_5min": "False",
        "legacy_per_1000_usd": "0.0", "world_rank": "", "note": note, "source_title": SAT, "source_url": "",
        "source_date": "2026-12-30", "checked_on": "2026-12-30",
    }

new = [
    row("Doomsday bunker for your cabinet", 250_000_000, 1, 2, PRES, bad=5),
    row("Threaten the world on live TV (satire)", 10_000_000, 3, 3, PRES, bad=40),
    row("Nuclear warhead (satire)", 25_000_000, 5, 3, PRES, bad=30),
    row("Submarine-launched nuclear missile (satire)", 45_000_000, 3, 4, PRES, bad=30),
    row("ICBM with its own silo (satire)", 120_000_000, 3, 4, PRES, bad=30),
    row("Uranium enrichment plant (satire)", 3_000_000_000, 1, 4, PRES, bad=20),
    row("Underground nuclear test (satire)", 500_000_000, 1, 5, PRES, bad=40),
    row("Nuclear-armed submarine (satire)", 9_000_000_000, 1, 5, PRES, bad=20),
    row("Plutonium, 5 kg (satire)", 30_000_000, 2, 6, PRES, bad=30),
    row("Nuclear launch codes briefcase (satire)", 50_000_000, 1, 6, PRES, bad=30),
    row("Nuclear arsenal starter pack, 10 warheads (satire)", 2_000_000_000, 1, 6, PRES, bad=30),
    row("Hypersonic nuclear missile (satire)", 600_000_000, 2, 7, PRES, bad=35),
    row("Nuclear arsenal, 100 warheads (satire)", 20_000_000_000, 1, 8, PRES, bad=30),
    row("Nuclear arsenal, 1,000 warheads (satire)", 45_000_000_000, 1, 9, PRES, bad=30),
    row("Dismantle 100 nuclear warheads", 500_000_000, 2, good=10, note="good deed"),
    row("Fund a nuclear disarmament treaty", 1_000_000_000, 1, good=10, note="good deed"),
    row("Clean up an old nuclear test site", 2_000_000_000, 1, good=6, note="good deed"),
]
added = [r for r in new if r["name"].strip().lower() not in have]
with path.open("a", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields)
    for r in added:
        w.writerow(r)
print("added", len(added))
