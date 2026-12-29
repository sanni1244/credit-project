"""Appends 18+ items, smoking items and Black market (satire) items to data/item-catalogue.csv (idempotent)."""
import csv, sys
from pathlib import Path

path = Path(sys.argv[1])
rows = list(csv.DictReader(path.open(encoding="utf-8")))
fields = list(rows[0].keys())
have = {r["name"].strip().lower() for r in rows}

EST = "Typical retail price range, game estimate (not a sourced price)"
SAT = "Game price set for balance (no real price exists)"
ADULT, SMOKE, BLACK = "Adults only (18+)", "Smoking (18+)", "Black market (satire)"

def row(name, cat, price, cap=50, unique=False, adult=False, signup=False, bad=0.0, note="", src=EST):
    return {
        "name": name, "category": cat, "tag": "", "price_usd": f"{float(price)}", "unique": str(unique),
        "confidence": "estimate", "locked_until_signup": str(signup), "age_gate": "18" if adult else "0",
        "requires": "", "streak_days": "0", "daily_cap": str(cap), "own_group": "", "impact": "", "country": "",
        "good_per_1000_usd": "0.0", "bad_per_1000_usd": f"{float(bad)}", "min_notoriety": "0",
        "earns_1pct_per_5min": "False", "legacy_per_1000_usd": "0.0", "world_rank": "", "note": note,
        "source_title": src, "source_url": "", "source_date": "2026-12-29", "checked_on": "2026-12-29",
    }

new = []
A = lambda n, p, cap=50, **k: new.append(row(n, ADULT, p, cap, adult=True, **k))
S = lambda n, p, cap=50, bad=1, **k: new.append(row(n, SMOKE, p, cap, adult=True, bad=bad, **k))
B = lambda n, p, cap=10, bad=10, **k: new.append(row(n, BLACK, p, cap, signup=True, bad=bad, note="satire", src=SAT, **k))

# ---- Love dolls and companions
for n, p in [
    ("Inflatable party gag doll", 25), ("TPE love doll, full size", 1200), ("TPE love doll with movable skeleton", 1600),
    ("Silicone love doll, premium", 3500), ("Silicone love doll, hyper-realistic", 6500), ("Custom silicone love doll, made to order", 9000),
    ("Male silicone love doll", 2800), ("Male TPE love doll", 1400), ("Fantasy elf love doll", 2200), ("Alien-themed novelty love doll", 1900),
    ("AI robot companion doll with voice", 12000), ("AI robot companion doll, top model", 25000), ("Love doll torso, TPE", 450),
    ("Love doll torso, silicone", 900), ("Spare love doll head", 350), ("Love doll wig set, 5 styles", 120), ("Love doll outfit pack", 80),
    ("Love doll heating kit", 90), ("Love doll cleaning and care kit", 45), ("Love doll storage flight case", 320),
    ("Love doll repair kit", 35), ("Love doll standing stand", 150), ("A doll for every day of the week (7 dolls)", 24500),
    ("Private love doll collection room", 150000),
]: A(n, p, 20 if p > 1000 else 50)

# ---- Vibrators
for n, p in [
    ("Bullet vibrator", 15), ("Bullet vibrator, rechargeable", 30), ("Rabbit vibrator", 60), ("Rabbit vibrator, premium", 140),
    ("Wand massager, corded", 50), ("Wand massager, cordless", 120), ("G-spot vibrator", 45), ("Clitoral suction toy", 90),
    ("Clitoral suction toy, luxury", 200), ("App-controlled vibrator", 110), ("Long-distance couples vibrator", 180),
    ("Wearable panty vibrator", 70), ("Vibrating ring for couples", 25), ("Finger vibrator", 20), ("Waterproof shower vibrator", 35),
    ("Lipstick-shaped discreet vibrator", 25), ("Thrusting rabbit vibrator", 130), ("Heated vibrator", 95), ("Dual-motor vibrator", 85),
    ("Vibrator subscription box, 1 year", 600), ("24K gold luxury vibrator", 15000), ("Diamond-studded luxury vibrator", 55000),
    ("Platinum vibrator with sapphires", 120000),
]: A(n, p, 20 if p > 10000 else 100)

# ---- Dildos
for n, p in [
    ("Silicone dildo, 6 inch", 30), ("Silicone dildo, 8 inch", 45), ("Realistic dildo with suction cup", 40),
    ("Double-ended dildo", 50), ("Glass dildo", 55), ("Stainless steel dildo", 90), ("Glow-in-the-dark dildo", 25),
    ("Fantasy dragon dildo", 80), ("Vibrating dildo", 60), ("Squirting dildo", 75), ("Inflatable dildo", 70),
    ("Make-your-own dildo moulding kit", 50), ("Wooden handcrafted dildo", 120), ("Crystal quartz dildo", 150),
    ("Dildo display case collection", 2000), ("Giant novelty dildo, 3 feet", 300), ("Solid gold dildo", 85000),
]: A(n, p, 20 if p > 5000 else 100)

# ---- Toys for men
for n, p in [
    ("Male masturbator sleeve", 25), ("Fleshlight-style stroker", 70), ("Automatic stroker", 150), ("Heated automatic stroker", 220),
    ("Vacuum penis pump", 40), ("Water penis pump", 90), ("Vibrating cock ring", 20), ("Silicone cock ring set", 15),
    ("Prostate massager", 60), ("App-controlled prostate massager", 130), ("Penis sleeve extender", 35), ("Delay cream for men", 18),
    ("VR stroker bundle", 450),
]: A(n, p, 100)

# ---- Anal play
for n, p in [
    ("Silicone butt plug, small", 15), ("Butt plug set, 3 sizes", 30), ("Jewelled butt plug", 20), ("Vibrating butt plug", 55),
    ("Inflatable butt plug", 45), ("Glass butt plug", 35), ("Anal beads", 18), ("Vibrating anal beads", 40), ("Anal training kit", 50),
    ("Tail butt plug costume", 40), ("Anal douche kit", 25), ("Anal lubricant, thick", 15), ("Gold-plated butt plug", 2500),
]: A(n, p, 100)

# ---- Strap-ons and couples
for n, p in [
    ("Strap-on harness kit", 60), ("Strapless strap-on", 90), ("Vibrating strap-on kit", 110), ("Couples toy kit, 10 pieces", 120),
    ("Couples vibrator, wearable", 140), ("Sex position wedge pillow", 90), ("Sex position ramp and wedge set", 180),
    ("Door-mounted sex swing", 60), ("Stand-alone sex swing frame", 450), ("Sex machine, basic", 450), ("Sex machine, pro", 1500),
    ("Luxury sex machine with remote", 3500), ("Sex chair", 600), ("Tantra chair", 1200), ("Sex furniture set for a room", 9000),
]: A(n, p, 50)

# ---- Bondage and kink
for n, p in [
    ("Fluffy handcuffs", 10), ("Metal handcuffs", 25), ("Satin blindfold", 10), ("Bondage rope, 10 m", 20), ("Bed restraint straps", 35),
    ("Spreader bar", 45), ("Leather paddle", 30), ("Riding crop", 25), ("Flogger whip", 40), ("Leather collar and leash", 40),
    ("Ball gag", 20), ("Nipple clamps", 15), ("Feather tickler", 8), ("Bondage tape", 12), ("Leather harness", 70),
    ("Latex bodysuit", 180), ("Leather corset", 150), ("Wax play candles, 3", 25), ("Bondage starter kit, 10 pieces", 70),
    ("Under-bed restraint system", 60), ("Wooden bondage cross", 1100), ("Bondage bed frame", 2500), ("Steel bondage cage", 1800),
    ("Private dungeon room fit-out", 75000),
]: A(n, p, 50)

# ---- Lingerie and costumes
for n, p in [
    ("Lace bodysuit", 45), ("Satin robe and slip set", 60), ("Fishnet stockings", 12), ("Garter belt set", 35), ("Babydoll nightie", 35),
    ("Crotchless panties", 15), ("Edible underwear", 10), ("Men's thong", 20), ("Men's harness briefs", 35), ("Latex dress", 140),
    ("Nurse costume", 40), ("Police officer costume", 45), ("French maid costume", 40), ("Bunny costume", 45), ("Pirate costume", 45),
    ("Firefighter costume", 50), ("Designer lingerie set (luxury brand)", 600), ("Couture lingerie with crystals", 8000),
    ("Diamond-encrusted lingerie set", 500000),
]: A(n, p, 50)

# ---- Lubes, oils and safer sex
for n, p in [
    ("Silicone lubricant", 15), ("Flavoured lubricant", 10), ("Warming lubricant", 12), ("Cooling lubricant", 12), ("Organic aloe lubricant", 14),
    ("CBD-free massage oil", 18), ("Edible massage oil", 15), ("Massage candle", 22), ("Pheromone cologne", 30), ("Body paint, chocolate", 12),
    ("Dental dams, 12", 15), ("Female condoms, 3", 10), ("Glow-in-the-dark condoms, 3", 8), ("Extra-large condoms, 12", 15),
    ("Bulk condoms, 1,000", 180), ("Toy cleaner spray", 10), ("Lifetime supply of condoms (50 years)", 9000),
]: A(n, p, 100)

# ---- Games, novelty and fun
for n, p in [
    ("Couples dice game", 8), ("Naughty card game", 20), ("Scratch-off positions poster", 15), ("Bachelorette party kit", 35),
    ("Novelty adult cake topper", 10), ("Adult colouring book", 12), ("Kama Sutra book, illustrated", 25), ("Naughty truth or dare game", 18),
    ("Adult board game", 35), ("Strip poker set", 30), ("Adult advent calendar", 120), ("Couples boudoir photoshoot", 600),
]: A(n, p, 100)

# ---- Subscriptions, experiences and businesses (legal, adults only)
for n, p, cap in [
    ("Adult video site subscription, 1 month", 30, 50), ("Adult video site subscription, 1 year", 300, 10), ("Adult VR headset bundle", 700, 10),
    ("Adult creator subscription, 1 month", 15, 50), ("Tip an adult creator $1,000", 1000, 20), ("Strip club VIP table for a night", 2500, 5),
    ("Burlesque show front-row tickets", 300, 10), ("Couples sex therapy, 10 sessions", 2000, 2), ("Adult toy shop", 250000, 2),
    ("Love hotel in Tokyo", 4500000, 1), ("Adult toy factory", 20000000, 1), ("Adult entertainment studio", 60000000, 1),
]: A(n, p, cap)

# ---- Smoking and vaping (18+)
for n, p in [
    ("Pack of Marlboro Red (US)", 10), ("Carton of Marlboro Red (US)", 95), ("Pack of Camel cigarettes", 9), ("Pack of Newport menthols", 10),
    ("Pack of Dunhill cigarettes", 12), ("Pack of Benson & Hedges", 11), ("Carton of Benson & Hedges", 100), ("Pack of Rothmans", 9),
    ("Pack of clove cigarettes", 12), ("Pack of slim cigarettes", 10), ("Roll-your-own tobacco pouch", 18), ("Rolling papers, 50 packs", 30),
    ("Cohiba Behike cigar", 120), ("Box of Cohiba Behike cigars, 10", 1300), ("Davidoff cigar", 30), ("Box of Davidoff cigars, 25", 650),
    ("Cuban Montecristo No. 2 cigar", 35), ("Box of Montecristo No. 2, 25", 800), ("Gurkha His Majesty's Reserve cigar", 1500),
    ("Briar tobacco pipe", 80), ("Meerschaum pipe", 250), ("Pipe tobacco tin", 20), ("Shisha hookah set", 80), ("Shisha flavour tobacco, 250 g", 15),
    ("Disposable vape", 12), ("Refillable vape pod kit", 35), ("Vape juice, 10 bottles", 70), ("Nicotine pouches, 1 can", 6),
    ("Zippo lighter", 25), ("S.T. Dupont luxury lighter", 1500), ("Cigar cutter, gold", 400), ("Walk-in cigar humidor", 25000),
    ("Desktop cigar humidor", 300), ("Cigar lounge membership, 1 year", 3500), ("A cigarette every hour for a year", 4400),
    ("Lifetime supply of cigarettes (50 years)", 180000), ("Tobacco plantation in Cuba", 3000000), ("Cigarette factory", 150000000),
]: S(n, p, 20 if p > 10000 else 100, bad=2)

# ---- Black market (satire): illegal in real life, pretend only
for n, p, cap, bad in [
    ("Black-market kidney", 200000, 2, 15), ("Black-market liver", 500000, 1, 15), ("Black-market heart", 1000000, 1, 15),
    ("Black-market cornea", 30000, 2, 15), ("Fake passport", 15000, 3, 10), ("Fake driver's licence", 300, 5, 8), ("Fake university degree", 2000, 5, 6),
    ("Forged painting sold as real", 250000, 3, 10), ("Fake Rolex", 200, 20, 4), ("Fake designer handbag", 150, 20, 4),
    ("Pirated movie collection", 20, 20, 3), ("Stolen car from a chop shop", 12000, 5, 10), ("Stolen supercar", 300000, 2, 10),
    ("Smuggled tiger cub", 15000, 1, 20), ("Ivory carving", 60000, 2, 20), ("Rhino horn", 300000, 1, 25), ("Smuggled shark fins, 10 kg", 8000, 3, 15),
    ("Black-market caviar, 1 kg", 6000, 5, 8), ("Conflict diamonds, 10 carats", 1000000, 2, 20), ("Illegal gold mine", 8000000, 1, 20),
    ("Illegal logging of a rainforest", 3000000, 1, 25), ("Bribe a customs officer", 5000, 5, 10), ("Bribe a building inspector", 20000, 5, 10),
    ("Buy a politician's vote (satire)", 2000000, 2, 15), ("Insider trading tip", 1000000, 2, 15), ("Launder money through art", 10000000, 1, 15),
    ("Underground casino night", 50000, 3, 8), ("Illegal street race entry", 5000, 5, 6), ("Underground fight club ticket", 500, 5, 5),
    ("Moonshine, 1 jug", 40, 20, 3), ("Unlicensed fireworks crate", 300, 5, 4), ("Smuggled fuel tanker", 400000, 2, 15),
    ("Sanction-busting oil tanker", 60000000, 1, 25), ("Private mercenary squad, 1 month", 5000000, 1, 25),
    ("Secret Swiss bank vault", 2500000, 1, 10), ("Fake identity, full package", 100000, 1, 12), ("Smuggle yourself into space (satire)", 90000000, 1, 10),
]: B(n, p, cap, bad)

added = [r for r in new if r["name"].strip().lower() not in have]
with path.open("a", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields)
    for r in added:
        w.writerow(r)
cats = {}
for r in new:
    cats[r["category"]] = cats.get(r["category"], 0) + 1
print("candidates", len(new), "added", len(added), cats)
