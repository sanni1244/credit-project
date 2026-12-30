import {
  Apple, Armchair, Baby, BedDouble, Bitcoin, BookOpen, Bone, Briefcase, Brush, Building2, Car, CarFront, Cigarette, Clapperboard,
  Coins, CookingPot, Cpu, Dumbbell, Fish, Flag, Flame, Gamepad2, Gem, Ghost, GraduationCap, Hammer, Headphones, HeartHandshake,
  House, Laptop, Luggage, Map, Medal, Mic, Orbit, Package, Palette, PawPrint, Pill, Plane, Printer, Puzzle, Repeat, Rocket, Sailboat,
  Satellite, Scissors, Shield, Shirt, ShoppingBasket, Skull, Smartphone, Sparkles, Sun, Tractor, TreePine, Trophy, Tv, Users,
  Radiation, Utensils, VenetianMask, Vote, Zap, type LucideIcon,
} from "lucide-react";

/** One icon per category. Items will get their own pictures later; until then the category icon stands in. */
const ICONS: Record<string, LucideIcon> = {
  "Everyday & food": Utensils,
  "Tech & gadgets": Cpu,
  Subscriptions: Repeat,
  "Fashion & luxury": Gem,
  "Gold & crypto": Coins,
  "Musk-verse": Satellite,
  Space: Rocket,
  Cars: Car,
  Aviation: Plane,
  Military: Shield,
  Yachts: Sailboat,
  "Real estate": House,
  Art: Palette,
  Companies: Briefcase,
  "Buildings & infrastructure": Building2,
  "Film & media": Clapperboard,
  "Nigeria & Africa": Map,
  "Charity & impact": HeartHandshake,
  "Lagos living": Sun,
  "Sports teams": Trophy,
  "Sports stars": Medal,
  "Hotels & travel": BedDouble,
  "Musicians & celebrities": Mic,
  "Schools & hospitals": GraduationCap,
  "Politics (satire)": Vote,
  "Countries (estimate)": Flag,
  "Planets (estimate)": Orbit,
  Pets: PawPrint,
  "Family & life": Users,
  "Good deeds": Sparkles,
  "Bad deeds (satire)": Skull,
  Crypto: Bitcoin,
  "Travel & holidays": Luggage,
  "Phones & tablets": Smartphone,
  "Groceries & drinks": ShoppingBasket,
  "Makeup & beauty": Brush,
  "Hair care": Scissors,
  "Electronics & gadgets": Tv,
  "Computers & office tech": Laptop,
  "Home & kitchen": CookingPot,
  "Cars & car accessories": CarFront,
  "Toys & games": Puzzle,
  "Sports & fitness": Dumbbell,
  Baby: Baby,
  "Video games": Gamepad2,
  "Pet supplies": Bone,
  "Office equipment & stationery": Printer,
  Books: BookOpen,
  "Tools, plumbing & electrical": Hammer,
  "Health & personal care": Pill,
  "Music & audio": Headphones,
  Fashion: Shirt,
  "Fruit & vegetables": Apple,
  "Bills & energy": Zap,
  "Fish & aquariums": Fish,
  "Weird & random": Ghost,
  "Adults only (18+)": Flame,
  "Trees & plants": TreePine,
  "Furniture & chairs": Armchair,
  "Animals & livestock": Tractor,
  "Smoking (18+)": Cigarette,
  "Black market (satire)": VenetianMask,
  "Nuclear (satire)": Radiation,
};

// Full class names so Tailwind keeps them.
const TINTS = [
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
];

function tintFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function CategoryIcon({ name, size = "md", plain = false }: { name: string; size?: "sm" | "md"; plain?: boolean }) {
  const Icon = ICONS[name] ?? Package;
  if (plain) return <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />;
  const box = size === "sm" ? "h-6 w-6 rounded-lg" : "h-9 w-9 rounded-xl";
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center ${box} ${tintFor(name)}`}>
      <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-[18px] w-[18px]"} strokeWidth={2} />
    </span>
  );
}
