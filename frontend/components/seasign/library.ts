import archive from "../../../backend/assets/swatches/catalog.json";
import { publicAsset } from "@/lib/site";

export const image = (name: string) =>
  publicAsset("/seasign/" + name + ".webp");
export const garments = ["Shirt", "Blouse", "Kebaya", "Dress", "Scarf"];
export const palettes = [
  {
    name: "Sea glass",
    inks: ["#183b41", "#4e807b", "#f4e5bb", "#dc8956", "#7bb3a7", "#f6c677"],
  },
  {
    name: "Blue hour",
    inks: ["#192b52", "#476798", "#eee8ca", "#c16a5b", "#a0c4c3", "#6887af"],
  },
  {
    name: "Spice market",
    inks: ["#782114", "#d45425", "#fff0c6", "#2d3140", "#deb354", "#543124"],
  },
];
export const traditions = [
  {
    name: "Batik",
    place: "Indonesia",
    id: "mega-mendung",
    title: "Drawn in wax",
    link: "https://ich.unesco.org/en/RL/indonesian-batik-00170",
    story:
      "Draw dots and lines in hot wax, dye the cloth, remove the wax. A maker can repeat this process for each colour. Across Indonesia, batik can mark different moments in a person’s life.",
    care: "Ask which patterns are suitable for the garment and the occasion. A digital print can show the drawing, but only wax and dye make batik.",
  },
  {
    name: "Songket",
    place: "Malaysia",
    id: "pucuk-rebung",
    title: "Light caught in thread",
    link: "https://ich.unesco.org/en/RL/songket-01505",
    story:
      "In the Malay Peninsula and Sarawak, weavers place extra gold or silver threads among the base threads. Light brings the flowers and geometric shapes into view as the fabric moves.",
    care: "Check how a border sits at the hem with the weaver. The flat colours here stand in for metallic yarn.",
  },
  {
    name: "Krama",
    place: "Cambodia",
    id: "krama",
    title: "A grid for everyday life",
    link: "https://ich.unesco.org/en/RL/cultural-practices-and-expressions-linked-to-krama-a-traditional-woven-textile-in-cambodia-02115",
    story:
      "Coloured threads cross on a loom to form checks in a rectangular cotton or silk cloth. A krama can be worn as a scarf or head covering and used in daily work.",
    care: "These checks are a new exercise in colour. Ask the maker about the intended use and dimensions of a finished cloth.",
  },
  {
    name: "Tais",
    place: "Timor-Leste",
    id: "tais",
    title: "Colour carried in bands",
    link: "https://ich.unesco.org/en/RL/tais-traditional-textile-01688",
    story:
      "Women weave dyed cotton by hand. Colours and patterns vary between communities. Families use tais to welcome newborns and to mark important ceremonies.",
    care: "Never assume a band or colour belongs to every community. This exercise uses invented stripes. Specific motifs need advice and permission from their custodians.",
  },
];
export type Piece = {
  id: string;
  name: string;
  origin: string;
  region: string;
  craft: string;
  artist: string;
  text: string;
  care: string;
  link: string;
  colours: string[];
  fee: number;
  edit: boolean;
  move: boolean;
  hue: string;
  uses: string[];
  src: string;
};
export const makers = [
  {
    name: "Wax & Water",
    story:
      "This example studio pairs hand-drawn bouquets with bold coastal colours. Its sample agreement lets a designer change selected colours while keeping the flower shapes intact.",
  },
  {
    name: "The Border Room",
    story:
      "This example portfolio follows the edges of woven cloth. Try a narrow border on a sleeve, then look at how the same design changes on a scarf.",
  },
  {
    name: "Check & Stripe",
    story:
      "This example desk studies the rhythm of thread. It places simple intersections and bands beside one another without copying ceremonial patterns.",
  },
  {
    name: "Clove Studio",
    story:
      "An example of a printmaker’s portfolio, from tiny dots to large stamped flowers. Compare the prints at two sizes to see which details survive.",
  },
];
const notes: Record<string, [string, string]> = {
  "peranakan-buketan": [
    "Coral flowers and jade leaves grow from long, curving stems. The bouquets sit just above and below one another.",
    "Buketan means a bouquet arrangement. The design draws on Peranakan batik from Pekalongan on the north coast of Java.",
  ],
  "mega-mendung": [
    "Follow a line around the edges of a rain cloud. Each band of blue curls into the next cloud.",
    "This drawing looks to the cloud patterns of Cirebon. The museum link shows a historical cloth with a different arrangement of blues.",
  ],
  "malaysian-block-batik": [
    "Four petals meet a pair of leaves. Pale lines show where the wax would keep dye off the cloth.",
    "East Coast makers press a patterned block into wax and then onto cloth. The technique is known as batik blok or batik terap.",
  ],
  "kawung-beton": [
    "Four oval seeds frame each small diamond. Look closely for the dots running down the middle of each seed.",
    "Kawung patterns have links to the Yogyakarta court. Ask a local expert about the particular design and occasion before using one.",
  ],
  "pucuk-rebung": [
    "Two rows of pointed bamboo shoots meet a dotted line. Try this border at the edge of a scarf.",
    "The name refers to a young bamboo shoot. This pattern appears across Malay textiles, including on the main panel of a sarong.",
  ],
  "lasem-batik": [
    "Round leaves on long stems follow the curve of seaweed against a warm red background.",
    "This study draws on latohan, a seaweed design. Makers in Lasem on Java’s north coast bring together Chinese and Javanese traditions.",
  ],
  "madura-gentongan": [
    "Red and golden leaves overlap on a deep blue background. Fine lines show the veins of each leaf.",
    "In Tanjung Bumi, a gentong is an earthenware jar used to soak cloth during dyeing. This drawing suggests the colours of the cloth.",
  ],
  "awan-larat": [
    "One winding stem opens into folded leaves. See what happens when the pattern turns a corner.",
    "Awan larat is a flowing arrangement of plants. Look for similar lines along the edges of Malay songket cloth and in woodcarving.",
  ],
  "bunga-cengkih": [
    "Small clove buds and flowers scatter across a golden field.",
    "This study comes from a pattern shared by several crafts. Malaysian batik makers also use clove buds, both as the main design and to fill small gaps.",
  ],
  "batik-tulis-nitik": [
    "Tiny squares build eight-pointed flowers and diamonds. Zoom in to see the spaces between them.",
    "Nitik makers in Bantul use a wax pen called a canting. A split at its tip makes a square mark.",
  ],
};
function study(
  id: string,
  craft: string,
  maker: number,
  hue: string,
  fee: number,
  edit = true,
  move = false,
  uses = garments,
): Piece {
  const a = archive.find((x) => x.id === id)!;
  return {
    id,
    name: a.name,
    origin: a.country,
    region: a.region,
    craft,
    artist: makers[maker].name,
    text: notes[id]?.[0] ?? a.description,
    care: notes[id]?.[1] ?? a.cultural_note,
    link: a.source_url,
    colours: a.palette,
    fee,
    edit,
    move,
    hue,
    uses,
    src: publicAsset("/specimens/" + id + ".png"),
  };
}
// Two colour studies. The thread intersections are drawn from scratch; neither
// template is a transcription of a ceremonial design.
function woven(id: "krama" | "tais"): Piece {
  const check = id === "krama",
    t = traditions[check ? 2 : 3];
  const colours = check
    ? ["#9f2626", "#ffe4be", "#41373d", "#d68664"]
    : ["#1f2943", "#b83220", "#f3bf49", "#f5e6ca", "#527569"];
  const stripes = check
    ? [0, 0, 0, 0, 3, 1, 1, 1, 1, 1, 1, 1, 3, 0, 0, 2]
    : [
        0, 0, 1, 1, 1, 2, 1, 0, 2, 3, 4, 3, 2, 0, 1, 2, 1, 1, 1, 0, 0, 0, 3, 0,
        2, 0, 3, 0, 0, 4, 4, 4,
      ];
  const lines = stripes
    .map(
      (n, i) =>
        '<rect x="' +
        i +
        '" width="1.02" height="32" fill="' +
        colours[n] +
        '"/>',
    )
    .join("");
  const thread =
    '<path stroke-width=".022" stroke="#130b03" opacity=".4" d="' +
    Array.from(
      { length: 256 },
      (_, i) => "M" + i / 8 + " 0v32M0 " + i / 8 + "h32",
    ).join("") +
    '"/>';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 ' +
    stripes.length +
    " " +
    stripes.length +
    '">' +
    lines +
    (check
      ? '<g opacity=".47" transform="translate(16) rotate(90)">' +
        lines +
        "</g>"
      : "") +
    thread +
    "</svg>";
  return {
    id,
    name: check ? "River check" : "Ochre bands",
    origin: t.place,
    region: t.place,
    craft: t.name,
    artist: makers[2].name,
    text: t.story,
    care: t.care,
    link: t.link,
    colours,
    fee: check ? 480 : 720,
    edit: check,
    move: false,
    hue: check ? "Red" : "Gold",
    uses: check ? garments : ["Scarf", "Shirt"],
    src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
  };
}
export const pieces = [
  study("peranakan-buketan", "Batik", 0, "Blue", 920),
  study("malaysian-block-batik", "Block batik", 3, "Gold", 700, true, true),
  study("mega-mendung", "Batik", 0, "Blue", 1000),
  study("lasem-batik", "Batik", 3, "Red", 820, true, true),
  study("pucuk-rebung", "Songket", 1, "Green", 850, true, false, [
    "Kebaya",
    "Dress",
    "Scarf",
  ]),
  woven("krama"),
  woven("tais"),
  study("madura-gentongan", "Batik", 3, "Blue", 780, true, true),
  study("awan-larat", "Songket", 1, "Green", 990, false, false, [
    "Scarf",
    "Dress",
    "Kebaya",
  ]),
  study("bunga-cengkih", "Songket", 1, "Gold", 750),
  study("batik-tulis-nitik", "Batik", 3, "Brown", 620, true, true),
  study("kawung-beton", "Batik", 0, "Brown", 900, false),
];
export const coast = [
  pieces[2],
  pieces[0],
  pieces[1],
  pieces[4],
  pieces[5],
  pieces[7],
];
export const find = (id: string) => pieces.find((p) => p.id === id);
export const rm = (n: number) =>
  "RM " + n.toLocaleString("en-MY", { maximumFractionDigits: 2 });
export const cut = (fee: number) => Math.round(fee * 15) / 100;
export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const flags = {
  display: "Show a small marked preview",
  colour: "Change colours",
  shape: "Edit individual shapes",
  mix: "Combine with other artwork",
  sell: "Use in products for sale",
  training: "Train AI on this work",
  source: "Give the original file to a buyer",
  exclusive: "Offer to one buyer only",
};
export type Rights = Record<keyof typeof flags, boolean>;
export type Draft = {
  id: string;
  name: string;
  bio: string;
  place: string;
  craft: string;
  title: string;
  src: string;
  fee: number;
  rights: Rights;
  status: "Draft" | "In review" | "Approved" | "Withdrawn";
};
export type Edit = {
  id: string;
  garment: string;
  back: boolean;
  mm: number;
  x: number;
  y: number;
  inks: string[];
  locks: boolean[];
  flip: boolean;
  turn: number;
  pick?: { x: number; y: number; ink: string; locked: boolean };
};
export const fresh = (p: Piece): Edit => ({
  id: p.id,
  garment: p.uses[0],
  back: false,
  mm: 120,
  x: 0,
  y: 0,
  inks: p.colours.slice(),
  locks: p.colours.map(() => false),
  flip: false,
  turn: 0,
});
export type Board = {
  id: string;
  name: string;
  items: string[];
  palette: string[];
  ref?: string;
};
export type Order = {
  id: string;
  items: Edit[];
  units: number;
  buyer: string;
  use: string;
  region: string;
  created: string;
  stage: number;
  previous?: string;
  revision?: string;
  approve?: boolean;
  note?: string;
};
export type Project = {
  key: string;
  name: string;
  edit: Edit;
  photo?: { src: string; inks: string[] };
};
export type Shelf = {
  boards: Board[];
  active: string;
  drafts: Draft[];
  orders: Order[];
  edits: Record<string, Edit>;
  projects: Project[];
  reports: string[];
  photo?: { src: string; inks: string[] };
};
export function empty(): Shelf {
  return {
    boards: [{ id: "first", name: "My first board", items: [], palette: [] }],
    active: "first",
    orders: [],
    drafts: [],
    edits: {},
    projects: [],
    reports: [],
  };
}
export type Patch = (update: Partial<Shelf>) => void;
export function photoPiece(photo: NonNullable<Shelf["photo"]>): Piece {
  return {
    ...pieces[0],
    id: "photo",
    src: photo.src,
    name: "My photograph",
    origin: "On this device",
    artist: "Private study",
    colours: photo.inks,
    edit: true,
    move: true,
  };
}
export const stageNames = [
  "Sample requested",
  "Price offered",
  "Sample paid",
  "Workshop reviewed",
  "Sample approved",
  "Run confirmed",
  "Paid and licensed",
];
export function totals(items: Edit[]) {
  const fees = items.map((e) => find(e.id)!.fee);
  const rights = fees.reduce((n, f) => n + f, 0),
    artist = fees.reduce((n, f) => n + f - cut(f), 0);
  return {
    sample: 400 * items.length,
    artist,
    rights,
    service: 200 * items.length,
    total: rights + 600 * items.length,
  };
}
export const steps = [
  "Design preview",
  "Check the details",
  "Workshop approval",
];
export function sharedBoard(value: string) {
  try {
    const input = JSON.parse(decodeURIComponent(value)) as Board;
    if (
      typeof input.name !== "string" ||
      !Array.isArray(input.items) ||
      !Array.isArray(input.palette)
    )
      return;
    const items = [...new Set(input.items.filter((x) => !!find(x)))].slice(
      0,
      pieces.length,
    );
    const palette = input.palette
      .filter((x) => typeof x === "string" && /^#[a-f\d]{6}$/i.test(x))
      .slice(0, 10);
    if (items.length)
      return { id: uid(), items, palette, name: input.name.slice(0, 50) };
  } catch {}
}
