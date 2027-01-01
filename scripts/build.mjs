// Writes the pages of laiws.ai from languages/*.json: one page, once per language.
// node scripts/build.mjs [--check]   (--check writes nothing and exits 1 when a file is stale)
import { readFileSync, readdirSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITE = new URL("../", import.meta.url);
const HOST = "https://laiws.ai";
const REPO = "https://github.com/IEZhu/laiws";
export const RULE = `${REPO}/blob/main/rules/human-decides.mdc`;
const MARKS = ["<0", "1", "2", "3", "4"];
const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// The one name of a file in the text is a link to that file.
const rich = (text) => escape(text).replace("`human-decides`", `<a class="whole" href="${RULE}" translate="no"><bdi>human-decides</bdi></a>`);

export function readLanguages() {
  const all = readdirSync(new URL("languages/", SITE)).filter((name) => name.endsWith(".json")).sort()
    .map((name) => JSON.parse(readFileSync(new URL(`languages/${name}`, SITE), "utf8")));
  return all.sort((a, b) => a.english.localeCompare(b.english, "en"));
}

/** The laws as they go into the instructions of an AI: the approved English text, word for word. */
export function lawText(english) {
  return `# laiws\n\n${english.order}\n\n${english.laws.map(({ name, text }) => `- **${name}.** ${text}`).join("\n")}\n`;
}

/**
 * The whole set as one file, https://laiws.ai/laiws.mdc, for any AI: the five laws, and in full the rule that the law
 * below zero names. The button copies the same text. `alwaysApply` is how editors that read .mdc files keep a rule on.
 */
export function wholeSet(english) {
  const rule = readFileSync(new URL("rules/human-decides.mdc", SITE), "utf8").replace(/^---\n[\s\S]*?\n---\n# .*\n\n/, "");
  return `---\ndescription: Five laws for an AI that works for people. Follow all of them; in a clash, the earlier wins.\nalwaysApply: true\n---\n${lawText(english)}\n## human-decides\n\n${rule}`;
}

// Keeps together what a reader takes as one word. Spans only: the characters stay as approved.
function whole(html, code) {
  return html.split(/(<[^>]+>)/).map((part, i) => {
    if (i % 2) return part;
    const kept = part.replace(/(?<![\p{L}&;-])\p{L}+-\p{L}+(?![\p{L}-])/gu, (word) => {
      const [a, b] = word.split("-");
      return Math.min(a.length, b.length) <= 3 && word.length <= 14 ? `<span class="whole">${word}</span>` : word;
    });
    return ["ru", "uk", "pl"].includes(code)
      ? kept.replace(/(?<![\p{L}<&;-])\p{L} \p{L}{2,12}[,.:]?(?![\p{L}-])/gu, (words) => `<span class="whole">${words}</span>`) : kept;
  }).join("");
}

// The name, drawn: it stands on the edge of the field, so its feet must be cut flat. The line under AI lies below that edge.
const NAME = `<svg viewBox="0 0 452 150" role="img" aria-label="laiws"><path d="M0 0h28v150H0z"/><g class="ai"><path class="line" stroke-width="27" d="M53 84c3-13 14-20.5 31-20.5 19 0 29 9 29 28V150"/><path class="line" stroke-width="20" d="M113 97c-38 1-56 7-56 22 0 13 9 21 23 21 19 0 33-12 33-29"/><path d="M147 50h28v100h-28z"/><circle cx="161" cy="20" r="17"/><path class="under" d="M44 161h131v11H44z"/></g><g transform="translate(20)"><path d="M172 50h29l19 62 18-62h26l18 62 19-62h29l-33 100h-29l-17-58-17 58h-29z"/><path class="line" stroke-width="27" d="M412 84c-4-13-15-20.5-33-20.5-17 0-28 7-28 18 0 12 11 15 29 18 19 3 33 8 33 21 0 11-12 17.5-31 17.5-18 0-31-7-36-20"/></g></svg>`;

const MOON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z"/></svg>';
const SUN = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3.2"/><path class="rays" d="M8 .8v2M8 13.2v2M.8 8h2M13.2 8h2M2.9 2.9l1.4 1.4M11.7 11.7l1.4 1.4M2.9 13.1l1.4-1.4M11.7 4.3l1.4-1.4"/></svg>';

function page(t, all, english) {
  const own = `${HOST}/${t.code}`;
  const text = (value) => whole(escape(value), t.code);
  const mark = (i) => `<b class="mark" dir="ltr">${escape(MARKS[i])}</b>`;
  const law = (one, i) => `<li class="law"><div class="row">
  <div class="name">
    ${i ? `<h2>${mark(i)} ${escape(one.name)}</h2>` : `<h2>${escape(one.name)}</h2>
    <p class="border"><span>${escape(t.prepares)}</span>${mark(0)}<span>${escape(t.decides)}</span></p>`}
  </div>
  <div class="words">
    <p class="text">${whole(rich(one.text), t.code)}</p>
    <p class="plain">${text(one.plain)}</p>
  </div>
</div></li>`;
  return `<!doctype html>
<html lang="${t.code}" dir="${t.dir ?? "ltr"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>laiws. ${escape(t.lead)}</title>
<meta name="description" content="${escape(t.why)}">
<link rel="canonical" href="${own}">
${all.map(({ code }) => `<link rel="alternate" hreflang="${code}" href="${HOST}/${code}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${HOST}/">
<meta property="og:title" content="laiws">
<meta property="og:description" content="${escape(t.lead)}">
<meta property="og:url" content="${own}">
<meta property="og:image" content="${HOST}/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script src="/theme.js"></script>
<link rel="stylesheet" href="/fonts.css">
<link rel="stylesheet" href="/style.css">
<script src="/page.js" defer></script>
</head>
<body>
<header class="row top">
  <div class="title">
    <h1 lang="en" dir="ltr" translate="no">${NAME}</h1>
    <p class="say"><span lang="en-fonipa" dir="ltr" translate="no">/lɔɪs/</span> ${text(t.say)}</p>
  </div>
  <p class="lead">${text(t.lead)}</p>
  <p class="why">${text(t.why)}</p>
  <p class="voice">${text(t.voice)}</p>
  <p class="order">${text(t.order)}</p>
  <div class="tools">
  <button type="button" class="theme" hidden><span class="to-night">${MOON}${escape(t.night)}</span><span class="to-day">${SUN}${escape(t.day)}</span></button>
  <details class="languages">
    <summary><span>${escape(t.language)}</span> ${escape(t.name)}</summary>
    <ul>
${all.map((l) => `      <li><a href="/${l.code}" hreflang="${l.code}"${l.code === t.code ? ' aria-current="page"' : ""}><bdi lang="${l.code}">${escape(l.name)}</bdi>${l.name === l.english ? "" : ` <small lang="en" dir="ltr">${escape(l.english)}</small>`}</a></li>`).join("\n")}
    </ul>
  </details>
  </div>
</header>
<main>
<ol>
${t.laws.map(law).join("\n")}
</ol>
<section class="row">
  <h2>${escape(t.useTitle)}</h2>
  <div>
    <p>${text(t.use)}</p>
    <details class="take" data-copied="${escape(t.copied)}">
      <summary>${escape(t.copy)}</summary>
      <pre lang="en" dir="ltr" translate="no">${escape(wholeSet(english))}</pre>
    </details>
    <p class="file"><a href="/laiws.mdc" lang="en" dir="ltr" translate="no">laiws.ai/laiws.mdc</a></p>
  </div>
</section>
<section class="row">
  <h2>${escape(t.whereTitle)}</h2>
  <p>${text(t.where).replace("Agents-Core", '<a class="whole" href="https://agents-core.ai/" translate="no">Agents-Core</a>')}</p>
</section>
<section class="row">
  <h2>${escape(t.originTitle)}</h2>
  <p>${text(t.origin)}</p>
</section>
</main>
<footer class="row">
  <div>
    <p class="approved">${text(t.approved)}</p>
    <p>${text(t.open)} <a href="${REPO}">${escape(t.github)}</a></p>
  </div>
</footer>
</body>
</html>
`;
}

export function build() {
  const all = readLanguages();
  const english = all.find(({ code }) => code === "en");
  const files = Object.fromEntries(all.map((t) => [`public/${t.code}.html`, page(t, all, english)]));
  files["src/languages.js"] = `// Written by scripts/build.mjs.\nexport const LANGUAGES = ${JSON.stringify(all.map(({ code }) => code).sort())};\n`;
  files["public/sitemap.xml"] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...all.map(({ code }) => code)].map((code) => `<url><loc>${HOST}/${code}</loc></url>`).join("\n")}\n</urlset>\n`;
  files["public/laiws.mdc"] = wholeSet(english);
  files["public/robots.txt"] = `User-agent: *\nAllow: /\n\nSitemap: ${HOST}/sitemap.xml\n`;
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = build();
  const old = readdirSync(new URL("public/", SITE)).filter((name) => name.endsWith(".html") && name !== "404.html" && !files[`public/${name}`]);
  const stale = Object.entries(files).filter(([name, text]) => {
    const file = new URL(name, SITE);
    return !existsSync(file) || readFileSync(file, "utf8") !== text;
  });
  if (process.argv.includes("--check")) {
    for (const name of [...stale.map(([n]) => n), ...old]) console.error(`stale: ${name}`);
    process.exit(stale.length || old.length ? 1 : 0);
  }
  for (const [name, text] of stale) writeFileSync(new URL(name, SITE), text);
  for (const name of old) unlinkSync(new URL(`public/${name}`, SITE));
  console.log(`laiws.ai: ${Object.keys(files).filter((n) => n.endsWith(".html")).length} languages, ${stale.length} files written, ${old.length} removed`);
}
