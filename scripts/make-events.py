"""Builds data/events.json: the random events that can happen to a player.

Each event is [id, scope, kind, value, title, body].
  scope: "any" (everyone), "c:<Category>" (owns something in that category), "co" (runs a company),
         "co:<type>" (runs a company of that type), "country" (runs a country), "earn" (earning is on).
  kind:  "f" share of the balance, "v" share of what they own in the scope's category,
         "s" share of one month of company sales, "g" share of one month of the country's GDP,
         "e" hours of earning income.
  value: signed; positive is good for the player.
Placeholders filled in by the game: {item}, {company}, {country}, {amount}.
Content limits match the catalogue: no drugs, no harm to people, nothing involving children.

Run: python3 -I scripts/make-events.py
"""
import itertools
import json
import random
from pathlib import Path

rng = random.Random(20261230)
events: list[list] = []
seen: set[tuple[str, str]] = set()


def add(scope, kind, lo, hi, title, body):
    key = (title, body)
    if key in seen:
        return
    seen.add(key)
    v = round(rng.uniform(lo, hi), 5)
    events.append([0, scope, kind, v, title, body])


def expand(scope, kind, lo, hi, title, body, **slots):
    """Every combination of the slot lists makes its own event."""
    names = list(slots)
    for combo in itertools.product(*(slots[n] for n in names)):
        fill = dict(zip(names, combo))
        add(scope, kind, lo, hi, title.format(**fill, item="{item}", company="{company}", country="{country}", amount="{amount}"),
            body.format(**fill, item="{item}", company="{company}", country="{country}", amount="{amount}"))


CITIES = ["Lagos", "Abuja", "Accra", "Nairobi", "Cairo", "Johannesburg", "London", "Paris", "Berlin", "Madrid", "Rome",
          "Lisbon", "Dubai", "Doha", "Mumbai", "Singapore", "Tokyo", "Seoul", "Hong Kong", "Sydney", "Toronto", "New York",
          "Los Angeles", "Miami", "Chicago", "Mexico City", "Sao Paulo", "Buenos Aires", "Istanbul", "Zurich", "Monaco",
          "Amsterdam", "Stockholm", "Oslo", "Bangkok", "Kigali", "Dakar", "Marrakech", "Cape Town", "Vienna"]
DAYS = ["on a quiet Monday", "on a rainy Tuesday", "midweek", "on a Thursday night", "on a busy Friday", "over the weekend",
        "on a public holiday", "at dawn", "late at night", "during lunch"]

# ---------- everyone ----------
GOOD_ANY = [
    ("Tax refund", "The tax office in {city} found an old overpayment and sends back {amount}."),
    ("Lucky find", "A forgotten account in {city} turns up {day}, holding {amount}."),
    ("Old bet pays off", "A friendly bet you made in {city} years ago finally comes good: {amount}."),
    ("Prize draw", "You win a prize draw at a charity gala in {city}. It comes to {amount}."),
    ("Interest surprise", "A bank in {city} pays a bonus rate on your savings {day}: {amount}."),
    ("Book deal", "A publisher in {city} pays {amount} for your memoir, sight unseen."),
    ("Speaking fee", "A conference in {city} pays {amount} for a twenty-minute talk."),
    ("Refund from an airline", "An airline refunds a cancelled charter from {city}: {amount}."),
    ("Insurance payout", "An old insurance policy in {city} pays out {amount} {day}."),
    ("Viral video", "A clip of you in {city} goes viral and the ad money comes to {amount}."),
    ("Patent royalties", "A gadget you once invested in sells well in {city}. Your royalties: {amount}."),
    ("Inheritance", "A distant cousin in {city} leaves you {amount}."),
    ("Stock tip works", "A tip you heard at dinner in {city} pays off: {amount}."),
    ("Currency swing", "The exchange rate moves your way in {city} {day}: {amount}."),
    ("Old debt repaid", "A business partner in {city} finally pays back {amount}."),
]
BAD_ANY = [
    ("Surprise tax bill", "The tax office in {city} says you underpaid. The bill is {amount}."),
    ("Lost luggage", "Your luggage goes missing in {city} {day}. Replacing it all costs {amount}."),
    ("Parking fines", "A pile of parking fines from {city} arrives at once: {amount}."),
    ("Bad bet", "A bet you made at a dinner in {city} goes the wrong way: {amount}."),
    ("Bank fees", "A bank in {city} charges fees you didn't know about: {amount}."),
    ("Lawsuit", "Someone in {city} sues you over a deal gone wrong. Settling costs {amount}."),
    ("Scam email", "Your accountant in {city} falls for a fake invoice {day}. You're out {amount}."),
    ("Currency slump", "The exchange rate turns against you in {city}: {amount}."),
    ("Party bill", "The party you threw in {city} costs far more than planned: {amount}."),
    ("Burst pipe", "A burst pipe floods your apartment in {city}. Repairs come to {amount}."),
    ("Charity pledge", "You promised a gift on live TV in {city}, and now you pay it: {amount}."),
    ("Late fee", "A forgotten subscription in {city} adds up to {amount} in late fees."),
    ("Bad investment", "A start-up you backed in {city} closes {day}. You lose {amount}."),
    ("Hotel damage", "Your guests damage a hotel suite in {city}. The bill is {amount}."),
    ("Divorce lawyer", "A lawyer in {city} sends the bill for a friend's divorce you offered to cover: {amount}."),
]
for t, b in GOOD_ANY:
    expand("any", "f", 0.0002, 0.004, t, b, city=CITIES, day=DAYS[:4])
for t, b in BAD_ANY:
    expand("any", "f", -0.004, -0.0002, t, b, city=CITIES, day=DAYS[:4])

# ---------- what you own ----------
OWN = {
    "Cars": (
        [("Classic car boom", "Collectors in {city} are paying more for cars like your {item}."),
         ("Car show win", "Your {item} wins best in show in {city}. Sponsors pay you."),
         ("Film shoot", "A film crew in {city} rents your {item} for a chase scene.")],
        [("Crash in the car park", "Someone backs into your {item} in {city}. The repair is costly."),
         ("Recall notice", "Your {item} is recalled in {city} and the fix isn't free."),
         ("Flooded garage", "Heavy rain floods the garage in {city} where your {item} lives.")],
    ),
    "Yachts": (
        [("Charter season", "Your {item} is booked for the whole season out of {city}."),
         ("Boat show", "Buyers at the {city} boat show want yachts like your {item}.")],
        [("Storm at sea", "A storm off {city} damages your {item}."),
         ("Harbour fees", "The marina in {city} raises its fees for your {item}."),
         ("Engine trouble", "Your {item} breaks down near {city}. Parts are flown in.")],
    ),
    "Art": (
        [("Museum loan", "A museum in {city} pays to borrow your {item}."),
         ("Art market boom", "An auction in {city} sets records for works like your {item}.")],
        [("Restoration needed", "Experts in {city} say your {item} needs careful restoration."),
         ("Doubts about the artist", "A critic in {city} questions who really made your {item}. Its value dips.")],
    ),
    "Real estate": (
        [("Rents go up", "Tenants in {city} sign new leases for your {item}."),
         ("New metro line", "A new metro stop opens near your {item} in {city}. Values climb.")],
        [("Roof repairs", "The roof of your {item} in {city} needs replacing."),
         ("Property tax rise", "{city} raises property taxes on places like your {item}.")],
    ),
    "Sports teams": (
        [("Cup run", "Your {item} reaches the final in {city}. Ticket money pours in."),
         ("Star signing", "A star player joins your {item} and shirts sell out in {city}."),
         ("TV deal", "A broadcaster in {city} pays more to show your {item}.")],
        [("Relegation scare", "Your {item} loses badly in {city} and fans stay away."),
         ("Injury crisis", "Half the squad of your {item} is injured after a match in {city}."),
         ("Stadium repairs", "The stands at your {item}'s ground in {city} need fixing.")],
    ),
    "Crypto": (
        [("Crypto rally", "Traders in {city} pile into coins like your {item}."),
         ("Exchange listing", "A big exchange in {city} lists your {item}. The price jumps.")],
        [("Crypto crash", "A panic in {city} sends coins like your {item} tumbling."),
         ("Exchange outage", "An exchange in {city} goes down and your {item} slips while you wait.")],
    ),
    "Aviation": (
        [("Charter demand", "Business travellers in {city} charter your {item} all month."),
         ("Air show", "Your {item} stars at the {city} air show.")],
        [("Grounded for checks", "Your {item} is grounded in {city} for safety checks."),
         ("Fuel prices jump", "Fuel in {city} costs more, and your {item} drinks a lot of it.")],
    ),
    "Companies": (
        [("Shares rise", "Investors in {city} bid up shares of {item}."),
         ("Dividend", "{item} pays a fat dividend to shareholders in {city}.")],
        [("Shares fall", "Bad news from {city} knocks shares of {item}."),
         ("Profit warning", "{item} warns of lower profits at a meeting in {city}.")],
    ),
    "Space": (
        [("Launch success", "Your {item} goes off without a hitch from a pad near {city}."),
         ("Space tourism demand", "Travellers in {city} want rides like your {item}.")],
        [("Launch delay", "Weather near {city} delays your {item} again."),
         ("Space debris", "A bit of space junk scrapes your {item}.")],
    ),
    "Fashion & luxury": (
        [("Rare piece", "Collectors in {city} hunt for pieces like your {item}."),
         ("Red carpet", "A celebrity wears your {item} on a red carpet in {city}.")],
        [("Fake rumours", "A rumour in {city} says pieces like your {item} are fakes."),
         ("Spilled wine", "A waiter in {city} spills red wine on your {item}.")],
    ),
    "Pets": (
        [("Pet show", "Your {item} wins a ribbon at a pet show in {city}."),
         ("Pet influencer", "Photos of your {item} go viral in {city}. Brands pay for posts.")],
        [("Vet bills", "Your {item} eats something odd in {city}. The vet bill is big."),
         ("Chewed furniture", "Your {item} chews through a designer sofa in {city}.")],
    ),
    "Animals & livestock": (
        [("Good season", "Your {item} does well at the market in {city}."),
         ("Prize animal", "Your {item} wins a prize at a farm show near {city}.")],
        [("Feed prices rise", "Feed costs more near {city} this season."),
         ("Fence breaks", "Your {item} wanders off near {city} and the fence needs rebuilding.")],
    ),
    "Schools & hospitals": (
        [("Grant awarded", "A foundation in {city} gives a grant to your {item}."),
         ("Top marks", "Your {item} in {city} wins a national award. Donors follow.")],
        [("Repairs needed", "Your {item} in {city} needs a new roof and wiring."),
         ("Staff shortage", "Your {item} in {city} pays extra to fill open posts.")],
    ),
    "Buildings & infrastructure": (
        [("Toll income", "Traffic in {city} is up, and so is income from your {item}."),
         ("Landmark status", "Your {item} in {city} becomes a landmark. Tourists pay to visit.")],
        [("Maintenance due", "Your {item} in {city} needs costly maintenance."),
         ("Flood damage", "Floods in {city} damage your {item}.")],
    ),
    "Film & media": (
        [("Box office hit", "Your {item} does well in cinemas across {city}."),
         ("Streaming deal", "A streamer in {city} pays for the rights to your {item}.")],
        [("Bad reviews", "Critics in {city} pan your {item}."),
         ("Piracy", "Copies of your {item} leak online from {city}.")],
    ),
    "Musicians & celebrities": (
        [("Encore booking", "After your party, {item} is booked again in {city} and you take a cut."),
         ("Viral moment", "Your night with {item} in {city} goes viral. Sponsors call.")],
        [("Cancelled show", "Your booking of {item} in {city} is cancelled with no refund."),
         ("Rider costs", "{item}'s list of backstage requests in {city} costs a fortune.")],
    ),
    "Gold & crypto": (
        [("Gold rally", "Worried investors in {city} buy gold, and your {item} gains."),
         ("Safe haven", "Traders in {city} rush to assets like your {item}.")],
        [("Gold dips", "Calm markets in {city} send assets like your {item} lower."),
         ("Storage fees", "The vault in {city} raises fees for your {item}.")],
    ),
    "Sports stars": (
        [("Trophy win", "{item} wins a trophy in {city} and their value rises."),
         ("Boot deal", "{item} signs a boot deal in {city} and you take a share.")],
        [("Injury", "{item} is injured in {city} and out for months."),
         ("Poor form", "{item} has a bad run of games in {city}.")],
    ),
    "Hotels & travel": (
        [("Upgrade", "A hotel in {city} gives your stay a free upgrade and refunds part of the bill."),
         ("Travel credit", "A booking site in {city} refunds an overcharge on your trip.")],
        [("Cancelled trip", "A strike in {city} cancels your trip, and the deposit is lost."),
         ("Room damage", "Your group damages a suite in {city}.")],
    ),
}
for cat, (goods, bads) in OWN.items():
    for t, b in goods:
        expand(f"c:{cat}", "v", 0.01, 0.12, t, b, city=CITIES)
    for t, b in bads:
        expand(f"c:{cat}", "v", -0.1, -0.008, t, b, city=CITIES)

# ---------- your companies ----------
MONTHS = ["this month", "this quarter", "this week", "at year end"]
CO_GOOD = [
    ("Big order", "A buyer in {city} places a huge order with {company} {when}."),
    ("Award win", "{company} wins an industry award in {city}. Customers follow."),
    ("Government contract", "{company} wins a contract from {city}'s government {when}."),
    ("Viral product", "A product from {company} goes viral in {city}."),
    ("Partner deal", "A firm in {city} signs a partnership with {company} {when}."),
    ("Staff idea", "A worker at {company}'s {city} office has an idea that saves money {when}."),
    ("Tax break", "{city} gives {company} a tax break for creating jobs."),
    ("Rival stumbles", "A rival of {company} in {city} has a bad {when}, and customers switch."),
]
CO_BAD = [
    ("Supplier strike", "A supplier of {company} in {city} goes on strike {when}."),
    ("Product recall", "{company} recalls a product sold in {city} {when}."),
    ("Data breach", "Hackers break into {company}'s systems in {city}."),
    ("Bad press", "A newspaper in {city} runs a story about {company} {when}."),
    ("Power cut", "A blackout in {city} shuts {company}'s office for days."),
    ("Lawsuit", "A customer in {city} sues {company} {when}."),
    ("Warehouse fire", "A fire at {company}'s warehouse in {city}. Nobody is hurt, but stock is lost."),
    ("Key staff leave", "Senior staff leave {company}'s {city} office {when}."),
]
for t, b in CO_GOOD:
    expand("co", "s", 0.1, 1.5, t, b, city=CITIES, when=MONTHS)
for t, b in CO_BAD:
    expand("co", "s", -1.2, -0.1, t, b, city=CITIES, when=MONTHS)

CO_TYPE = {
    "tech": (["{company}'s app tops the charts in {city}", "{company} lands a cloud contract in {city}"],
             ["{company}'s servers crash during a launch in {city}", "A bug in {company}'s app angers users in {city}"]),
    "clean": (["{company} wins a solar tender in {city}", "{city} pays {company} for clean power at a premium"],
              ["Cloudy weeks in {city} cut {company}'s output", "Panel prices jump for {company} in {city}"]),
    "food": (["A celebrity chef in {city} praises {company}'s food", "{company}'s snack sells out in {city}"],
             ["A food inspector in {city} closes {company}'s kitchen for a week", "Crop prices jump for {company} in {city}"]),
    "media": (["{company}'s show is a hit in {city}", "A streamer in {city} licenses {company}'s films"],
              ["{company}'s film flops in {city}", "Advertisers in {city} pull out of {company}'s shows"]),
    "fashion": (["{company}'s line steals the show at {city} fashion week", "A star in {city} wears {company}'s designs"],
                ["{company}'s new line flops in {city}", "Copycats in {city} sell fakes of {company}'s designs"]),
    "airline": (["Holiday demand fills {company}'s flights to {city}", "{company} wins new routes to {city}"],
                ["A storm grounds {company}'s fleet in {city}", "Fuel prices in {city} squeeze {company}"]),
    "plastic": (["{company} wins a packaging order in {city}", "{company} finds a cheaper resin in {city}"],
                ["{city} bans single-use plastic and {company}'s orders drop", "A clean-up fine in {city} hits {company}"]),
    "oil": (["Oil prices jump and {company} sells more from {city}", "{company} strikes a new well near {city}"],
            ["An oil spill near {city} costs {company} a fine", "Oil prices fall and {company}'s {city} sales slide"]),
    "coal": (["A cold winter in {city} lifts {company}'s sales", "{company} wins a supply deal in {city}"],
             ["{city} closes coal plants and {company} loses a buyer", "A safety fine in {city} hits {company}"]),
    "tobacco": (["{company} wins a duty-free deal in {city}", "A new market in {city} opens for {company}"],
                ["{city} raises tobacco taxes on {company}", "A ban on adverts in {city} hurts {company}"]),
}
TYPE_TITLES_GOOD = ["Good news", "Lucky break", "Sales boost", "New customers"]
TYPE_TITLES_BAD = ["Bad news", "Setback", "Sales slump", "Costly problem"]
for typ, (goods, bads) in CO_TYPE.items():
    for n, g in enumerate(goods):
        expand(f"co:{typ}", "s", 0.2, 2.0, TYPE_TITLES_GOOD[n % 4], g + " {when}.", city=CITIES, when=MONTHS)
    for n, b in enumerate(bads):
        expand(f"co:{typ}", "s", -1.5, -0.2, TYPE_TITLES_BAD[n % 4], b + " {when}.", city=CITIES, when=MONTHS)

# ---------- your country ----------
SEASONS = ["this spring", "this summer", "this autumn", "this winter", "after the rains", "before the elections"]
COUNTRY_GOOD = [
    ("Tourism boom", "Tourists flock to {country} {season}, and hotels are full."),
    ("Oil discovered", "Engineers find oil off the coast of {country} {season}."),
    ("Trade deal", "{country} signs a trade deal with its neighbours {season}."),
    ("World Cup host", "{country} is picked to host a big tournament. Investors arrive {season}."),
    ("Good harvest", "Farmers in {country} have a record harvest {season}."),
    ("Tech hub", "Start-ups move to {country} {season} for its new tech visa."),
    ("Mining find", "A gold seam is found in the hills of {country} {season}."),
    ("Diaspora money", "People abroad send more money home to {country} {season}."),
]
COUNTRY_BAD = [
    ("Floods", "Floods hit {country} {season}. Rebuilding is costly."),
    ("Drought", "A drought ruins crops across {country} {season}."),
    ("Strike", "Public workers in {country} strike for better pay {season}."),
    ("Debt payment due", "A loan {country} took years ago is due {season}."),
    ("Earthquake", "An earthquake damages roads and bridges in {country} {season}. Nobody is lost, but repairs are big."),
    ("Currency crisis", "The currency of {country} slides {season}."),
    ("Border dispute", "A border dispute costs {country} money and trade {season}."),
    ("Power grid failure", "The power grid in {country} fails {season} and needs fixing."),
]
COUNTRY_VOICE = ["The finance ministry reports it.", "Your advisers bring the news.", "It's on every front page.",
                 "The central bank confirms it.", "Your press office calls.", "The radio breaks the story."]
for t, b in COUNTRY_GOOD:
    expand("country", "g", 0.005, 0.06, t, b + " {voice}", season=SEASONS, voice=COUNTRY_VOICE)
for t, b in COUNTRY_BAD:
    expand("country", "g", -0.05, -0.004, t, b + " {voice}", season=SEASONS, voice=COUNTRY_VOICE)

# ---------- earning ----------
EARN_GOOD = ["Your schools win a national prize and donors add {amount}.",
             "Parents in {city} fund a new wing at one of your schools: {amount}.",
             "An alumni dinner in {city} raises {amount} for your schools."]
EARN_BAD = ["A storm in {city} damages one of your schools. Repairs cost {amount}.",
            "Teacher pay rises in {city} and your schools cover it: {amount}."]
for b in EARN_GOOD:
    expand("earn", "e", 0.5, 4, "Your schools do well", b, city=CITIES)
for b in EARN_BAD:
    expand("earn", "e", -3, -0.3, "A cost at your schools", b, city=CITIES)

rng.shuffle(events)
for n, e in enumerate(events, start=1):
    e[0] = n

out = Path("data/events.json")
out.write_text(json.dumps({"version": "2026-12-30", "events": events}, ensure_ascii=False, separators=(",", ":")))
by_scope: dict[str, int] = {}
for e in events:
    by_scope[e[1].split(":")[0]] = by_scope.get(e[1].split(":")[0], 0) + 1
print(len(events), "events", by_scope, f"{out.stat().st_size / 1e6:.2f} MB")
