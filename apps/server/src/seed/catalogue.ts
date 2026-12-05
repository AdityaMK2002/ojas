// Static catalogue definition. Kept as data so the seed stays readable.

export type ProductDef = {
  name: string;
  category: "women" | "men" | "accessories";
  type: string;
  practice?: "studio" | "run" | "lounge";
  price: number;
  compareAt?: number;
  colors: string[];
  blurb: string;
  drop?: "solstice" | "monsoon" | "aarambh";
  newArrival?: boolean;
  popularity: number;
  sizes?: string[];
};

export const COLOR_HEX: Record<string, string> = {
  Onyx: "#26262a",
  Oat: "#d9cfc0",
  Sage: "#8b9a8a",
  Bone: "#ece7dc",
  Espresso: "#4a3a31",
  Dune: "#b9a58b",
  Slate: "#4a4f57",
  "Rose clay": "#c7b8b0",
  Umber: "#7a6a5c",
  Terracotta: "#b8644a",
  Fog: "#bfc4c8",
  Midnight: "#1f2a3a",
  Moss: "#5d6b57",
};

export const WOMEN_SIZES = ["XS", "S", "M", "L", "XL"];
export const MEN_SIZES = ["S", "M", "L", "XL", "XXL"];

export const products: ProductDef[] = [
  // ── Women: bras
  { name: "Aura Seamless Bra", category: "women", type: "bra", practice: "studio", price: 3490, colors: ["Oat", "Onyx", "Sage"], blurb: "A second-skin bra with a smooth, seamless finish and light support for slow flows.", newArrival: true, popularity: 92 },
  { name: "Lumen Longline Bra", category: "women", type: "bra", practice: "studio", price: 3290, colors: ["Bone", "Sage"], blurb: "Longline coverage with a softly sculpted band. Layers beautifully or stands alone.", popularity: 71 },
  { name: "Halo Sculpt Bra", category: "women", type: "bra", practice: "studio", price: 3790, colors: ["Onyx", "Espresso", "Rose clay"], blurb: "Contoured and supportive with a sculpted neckline made for sweat-ready sessions.", drop: "solstice", popularity: 88 },
  { name: "Cove Support Bra", category: "women", type: "bra", practice: "run", price: 3990, colors: ["Slate", "Dune"], blurb: "Medium-high support with a locking back band for miles and intervals.", drop: "aarambh", popularity: 64 },
  // ── Women: tops
  { name: "Drift Cropped Tank", category: "women", type: "top", practice: "run", price: 2490, colors: ["Dune", "Bone", "Slate"], blurb: "Featherweight and cropped, with a scooped back that lets air in.", newArrival: true, popularity: 80 },
  { name: "Stillness Long Sleeve", category: "women", type: "top", practice: "studio", price: 3990, colors: ["Oat", "Onyx"], blurb: "A fitted, buttery long sleeve with thumbholes for the cool-down.", popularity: 66 },
  { name: "Mist Ribbed Tank", category: "women", type: "top", practice: "lounge", price: 2290, colors: ["Fog", "Onyx", "Terracotta"], blurb: "A ribbed everyday tank that moves from the mat to the market.", drop: "monsoon", popularity: 58 },
  // ── Women: leggings
  { name: "Solace High-Waist Legging", category: "women", type: "legging", practice: "studio", price: 5990, colors: ["Onyx", "Espresso"], blurb: "Our signature legging. Buttery, opaque and sculpting, with a waistband that stays put.", drop: "solstice", popularity: 98 },
  { name: "Airlift Sculpt Legging", category: "women", type: "legging", practice: "studio", price: 6490, colors: ["Onyx", "Midnight", "Moss"], blurb: "Compressive and glossy, with a high rise that holds through every transition.", popularity: 90 },
  { name: "Studio 7/8 Legging", category: "women", type: "legging", practice: "studio", price: 5490, colors: ["Slate", "Oat"], blurb: "A cropped 7/8 length that shows off your practice. Soft, stretchy and squat-proof.", popularity: 74 },
  { name: "Glide Run Tight", category: "women", type: "legging", practice: "run", price: 5990, colors: ["Midnight", "Onyx"], blurb: "Lightweight run tights with a key pocket and reflective details for early starts.", drop: "solstice", popularity: 69 },
  { name: "Cloud Flare Legging", category: "women", type: "legging", practice: "lounge", price: 6290, colors: ["Espresso", "Dune"], blurb: "A relaxed flare in cloud-soft fabric. Built for slow mornings and studio commutes.", drop: "solstice", popularity: 77 },
  // ── Women: shorts, pants
  { name: "Cadence Run Short", category: "women", type: "short", practice: "run", price: 3990, colors: ["Slate", "Dune", "Onyx"], blurb: "A breathable run short with a built-in liner and a zip pocket.", popularity: 61 },
  { name: "Ember Wide-Leg Pant", category: "women", type: "pant", practice: "lounge", price: 6490, colors: ["Rose clay", "Onyx"], blurb: "A fluid wide-leg with a drawcord waist. Effortless before and after class.", popularity: 73 },
  { name: "Haven Jogger", category: "women", type: "jogger", practice: "lounge", price: 5290, colors: ["Fog", "Moss"], blurb: "Soft brushed-back jogger with a tapered leg and generous pockets.", drop: "aarambh", popularity: 55 },
  { name: "Seam Biker Short", category: "women", type: "short", practice: "studio", price: 2990, colors: ["Onyx", "Oat"], blurb: "A sculpting biker short with a high waist and a sleek, seam-free finish.", drop: "monsoon", popularity: 83 },
  // ── Outerwear
  { name: "Haven Zip Jacket", category: "women", type: "jacket", practice: "lounge", price: 8990, compareAt: 10990, colors: ["Sage", "Oat"], blurb: "A cropped, cloud-soft zip jacket in plush double-knit. Wear it open or zipped to the chin.", popularity: 86 },
  { name: "Veil Shell Jacket", category: "women", type: "jacket", practice: "run", price: 11990, colors: ["Onyx", "Slate"], blurb: "A packable water-repellent shell with taped seams and a hidden hood.", drop: "solstice", popularity: 79 },
  { name: "Soft Terry Hoodie", category: "women", type: "jacket", practice: "lounge", price: 6990, colors: ["Bone", "Umber", "Onyx"], blurb: "Heavyweight organic-cotton terry with a roomy hood and a boxy, cropped fit.", drop: "solstice", popularity: 84 },
  // ── Men: tops
  { name: "Orbit Oversized Tee", category: "men", type: "tee", practice: "lounge", price: 2990, colors: ["Umber", "Bone", "Onyx"], blurb: "A heavyweight oversized tee with a dropped shoulder and a clean, quiet silhouette.", newArrival: true, popularity: 89 },
  { name: "Tempo Training Tee", category: "men", type: "tee", practice: "run", price: 2490, colors: ["Slate", "Onyx", "Midnight"], blurb: "A fast-drying training tee with flatlock seams. Light, cool and chafe-free.", popularity: 76 },
  { name: "Anchor Long Sleeve", category: "men", type: "tee", practice: "lounge", price: 3490, colors: ["Oat", "Moss"], blurb: "A soft long sleeve with a relaxed fit that gets better with every wash.", popularity: 59 },
  { name: "Flux Muscle Tank", category: "men", type: "tank", practice: "run", price: 2290, colors: ["Onyx", "Fog"], blurb: "A cut-away tank with breathable mesh panels for the heaviest sets.", drop: "aarambh", popularity: 52 },
  // ── Men: bottoms
  { name: "Pace Training Short", category: "men", type: "short", practice: "run", price: 3490, colors: ["Onyx", "Slate", "Moss"], blurb: "A lightweight 7-inch short with a zip pocket and a smooth, stay-put waistband.", popularity: 78 },
  { name: "Rally Lounge Jogger", category: "men", type: "jogger", practice: "lounge", price: 5490, colors: ["Slate", "Umber"], blurb: "A brushed-fleece jogger with a tapered leg and ribbed cuffs.", popularity: 70 },
  { name: "Stride Lined Short", category: "men", type: "short", practice: "run", price: 3790, colors: ["Midnight", "Dune"], blurb: "A lined run short with a hidden phone pocket and reflective trim.", drop: "monsoon", popularity: 63 },
  { name: "Basecamp Pant", category: "men", type: "pant", practice: "lounge", price: 6290, colors: ["Moss", "Onyx"], blurb: "A four-way stretch tapered pant that goes from hike to dinner.", drop: "monsoon", popularity: 67 },
  { name: "Ridge Zip Fleece", category: "men", type: "jacket", practice: "lounge", price: 8490, colors: ["Umber", "Onyx"], blurb: "A recycled-fleece zip layer with a stand collar and a soft, stable hand-feel.", drop: "monsoon", popularity: 72 },
  // ── Accessories
  { name: "Grounded Yoga Mat", category: "accessories", type: "mat", practice: "studio", price: 6990, colors: ["Sage", "Onyx", "Terracotta"], blurb: "A 5mm natural-rubber mat with serious grip and a plush, supportive feel.", popularity: 85, sizes: ["One size"] },
  { name: "Carry Everyday Tote", category: "accessories", type: "bag", price: 4990, colors: ["Oat", "Onyx"], blurb: "A structured canvas tote that fits a mat, a change of clothes and a laptop.", popularity: 68, sizes: ["One size"] },
  { name: "Sip Insulated Bottle", category: "accessories", type: "bottle", price: 1990, colors: ["Bone", "Onyx", "Moss"], blurb: "A 750ml double-wall steel bottle that keeps drinks cold for 24 hours.", popularity: 75, sizes: ["One size"] },
  { name: "Soft Studio Towel", category: "accessories", type: "towel", price: 1490, colors: ["Bone", "Slate"], blurb: "A quick-dry microfibre towel with a grippy corner. Folds down to nothing.", popularity: 50, sizes: ["One size"] },
  { name: "Grip Crew Sock", category: "accessories", type: "sock", practice: "studio", price: 990, colors: ["Bone", "Onyx"], blurb: "Combed-cotton crew socks with silicone grip dots on the sole.", popularity: 62, sizes: ["S/M", "M/L"] },
  { name: "Dawn Run Cap", category: "accessories", type: "cap", practice: "run", price: 1790, colors: ["Onyx", "Dune"], blurb: "An unstructured, ultralight run cap with a sweat-wicking band.", popularity: 57, sizes: ["One size"] },
];

type TypeCopy = { fabric: string; fit: string; care: string; details: string[] };

export const copyByType: Record<string, TypeCopy> = {
  bra: { fabric: "78% recycled nylon, 22% elastane", fit: "Medium support. True to size.", care: "Machine wash cold, inside out. Line dry.", details: ["Seamless knit construction", "Removable cups", "Four-way stretch", "Moisture-wicking"] },
  top: { fabric: "80% recycled nylon, 20% elastane", fit: "Fitted. Size up for a looser feel.", care: "Machine wash cold with like colours. Line dry.", details: ["Brushed-soft interior", "Four-way stretch", "Anti-odour finish"] },
  legging: { fabric: "75% recycled nylon, 25% elastane", fit: "High rise, second-skin fit. True to size.", care: "Machine wash cold, inside out. Do not tumble dry.", details: ["Squat-proof and opaque", "Hidden waistband pocket", "Flatlock seams", "Moisture-wicking"] },
  short: { fabric: "88% recycled polyester, 12% elastane", fit: "Regular fit. True to size.", care: "Machine wash cold. Tumble dry low.", details: ["Built-in liner", "Zip pocket", "Quick-dry finish"] },
  pant: { fabric: "92% recycled polyester, 8% elastane", fit: "Relaxed fit through the leg.", care: "Machine wash cold. Line dry.", details: ["Drawcord waist", "Side pockets", "Four-way stretch"] },
  jogger: { fabric: "80% organic cotton, 20% recycled polyester", fit: "Tapered. True to size.", care: "Machine wash cold. Tumble dry low.", details: ["Brushed-back fleece", "Ribbed cuffs", "Deep side pockets"] },
  jacket: { fabric: "Recycled nylon shell or organic cotton terry", fit: "Boxy, cropped. Size down for a closer fit.", care: "Machine wash cold. Line dry.", details: ["Full-length zip", "Side pockets", "Water-repellent finish on shells"] },
  tee: { fabric: "100% organic cotton, 220 gsm", fit: "Oversized. True to size for a relaxed feel.", care: "Machine wash cold. Tumble dry low.", details: ["Pre-washed for softness", "Dropped shoulder", "Ribbed collar"] },
  tank: { fabric: "88% recycled polyester, 12% elastane", fit: "Regular fit.", care: "Machine wash cold. Line dry.", details: ["Mesh ventilation panels", "Quick-dry", "Flatlock seams"] },
  mat: { fabric: "Natural tree rubber with a microfibre top", fit: "183 x 68 cm, 5mm thick.", care: "Wipe clean with a damp cloth. Air dry.", details: ["Non-slip grip", "Free of PVC and toxins", "Includes carry strap"] },
  bag: { fabric: "Heavyweight organic cotton canvas", fit: "42 x 38 x 14 cm.", care: "Spot clean. Air dry.", details: ["Interior zip pocket", "Padded shoulder straps", "Fits a yoga mat"] },
  bottle: { fabric: "18/8 stainless steel", fit: "750ml.", care: "Hand wash. Not dishwasher safe.", details: ["24 hours cold, 12 hours hot", "Leak-proof lid", "BPA free"] },
  towel: { fabric: "Recycled microfibre", fit: "183 x 63 cm.", care: "Machine wash cold. Do not use fabric softener.", details: ["Quick-dry", "Corner grip pocket", "Packs small"] },
  sock: { fabric: "75% combed cotton, 20% nylon, 5% elastane", fit: "Fits UK 3–9 (S/M) and UK 8–12 (M/L).", care: "Machine wash cold. Tumble dry low.", details: ["Silicone grip dots", "Arch support", "Cushioned heel"] },
  cap: { fabric: "100% recycled nylon", fit: "Adjustable.", care: "Hand wash. Air dry.", details: ["Sweat-wicking band", "Ultralight", "Reflective logo"] },
};

export const reviewSnippets: { rating: number; title: string; body: string }[] = [
  { rating: 5, title: "Worth every rupee", body: "The fabric feels incredible and holds its shape through a full session. I have already ordered a second colour." },
  { rating: 5, title: "Quietly perfect", body: "Understated, soft and well made. The fit is spot on and it has survived many washes." },
  { rating: 4, title: "Really lovely", body: "Great quality and very comfortable. Runs very slightly small, so I would size up if you are between sizes." },
  { rating: 5, title: "My daily go-to", body: "I wear it for the studio, errands and travel. Looks smart enough for anything and never loses its softness." },
  { rating: 4, title: "Great, with one note", body: "Beautiful fabric and construction. The colour is a touch deeper than the photos, which I actually love." },
  { rating: 5, title: "Exactly as described", body: "Comfortable, supportive and opaque. Delivery was quick and the packaging was minimal and neat." },
  { rating: 3, title: "Good, not perfect", body: "Nice material but the fit was a bit snug for me through the hip. The quality is clearly there." },
  { rating: 5, title: "A new favourite", body: "I bought this on a whim and now reach for it every day. Feels premium and lasts." },
];
