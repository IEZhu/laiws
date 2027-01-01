import { LANGUAGES } from "./languages.js"; // written by scripts/build.mjs

// What browsers send is not always the name a page is kept under.
const OLD_NAMES = { iw: "he", in: "id", ji: "yi", no: "nb", tl: "fil", mo: "ro", sh: "sr" };
const TRADITIONAL = /^zh-(hant|tw|hk|mo)/;

function find(tag) {
  if (LANGUAGES.includes(tag)) return tag;
  const base = tag.split("-")[0];
  const name = base === "zh" ? (TRADITIONAL.test(tag) ? "zh-hant" : "zh-hans") : OLD_NAMES[base] ?? base;
  return LANGUAGES.includes(name) ? name : null;
}

/** The first language of an Accept-Language header that the site has, English when it has none of them. */
export function pickLanguage(header) {
  const wanted = (header ?? "").slice(0, 1000).split(",").map((part, place) => {
    const [tag, ...settings] = part.trim().toLowerCase().split(";");
    const q = settings.map((s) => s.trim()).find((s) => s.startsWith("q="));
    const weight = q ? Number(q.slice(2)) : 1;
    return { tag: tag.trim(), weight: Number.isFinite(weight) ? weight : 0, place };
  });
  for (const { tag, weight } of wanted.sort((a, b) => b.weight - a.weight || a.place - b.place)) {
    const found = weight > 0 && tag && find(tag);
    if (found) return found;
  }
  return "en";
}
