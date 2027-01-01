import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import worker from "../src/index.js";
import { LANGUAGES } from "../src/languages.js";
import { pickLanguage } from "../src/language.js";
import { RULE, build, lawText, readLanguages, wholeSet } from "../scripts/build.mjs";

const SITE = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, SITE), "utf8");
const all = readLanguages();
const english = all.find(({ code }) => code === "en");
const RTL = ["ar", "fa", "he", "ur", "ps", "sd", "ug", "yi", "ckb", "dv"];
const strings = (value) => (typeof value === "string" ? [value] : Object.values(value).flatMap(strings));

function assets() {
  const calls = [];
  return { calls, ASSETS: { async fetch(request) { calls.push(new URL(request.url).pathname); return new Response("page"); } } };
}

test("every language has every text, and the one file name stays as it is", () => {
  const shape = (t) => Object.keys(t).filter((key) => key !== "dir").sort();
  for (const t of all) {
    assert.deepEqual(shape(t), shape(english), t.code);
    assert.equal(t.laws.length, 5, t.code);
    for (const [i, law] of t.laws.entries()) {
      assert.deepEqual(Object.keys(law), ["name", "text", "plain"], t.code);
      assert.equal(law.text.split("`human-decides`").length, i ? 1 : 2, `${t.code} law ${i}`);
      assert.equal(law.text.replace("`human-decides`", "").includes("`"), false, `${t.code} law ${i}`);
    }
    assert.match(t.where, /Agents-Core/, t.code);
    assert.equal(t.dir ?? "ltr", RTL.includes(t.code) ? "rtl" : "ltr", t.code);
    for (const text of strings(t)) {
      assert.ok(text.trim(), `${t.code}: an empty text`);
      assert.doesNotMatch(text, /[–—<>]/, `${t.code}: a long dash or a tag in "${text}"`);
    }
    if (t !== english) {
      const left = ["lead", "why", "voice", "order", "where", "origin", "open"].filter((key) => t[key] === english[key]);
      assert.deepEqual(left, [], `${t.code}: left in English`);
    }
  }
  assert.equal(new Set(all.map(({ code }) => code)).size, all.length);
});

test("the English laws are the approved text, word for word", () => {
  // The same text stands in rules/rule-laiws.mdc of Agents-Core. A human approves every change: see CONTRIBUTING.md.
  assert.equal(createHash("sha256").update(lawText(english).trim()).digest("hex"), "17d3d5b7a2347db88fa48f96f441edf8601d902111d686f41d4d6722aa84548f");
});

test("the whole set is the laws and the rule they name, for any AI, and the button copies the same file", () => {
  const text = read("public/laiws.mdc");
  assert.equal(text, wholeSet(english));
  assert.match(text, /^---\ndescription: [^\n]+\nalwaysApply: true\n---\n# laiws\n/);
  assert.ok(text.includes(lawText(english)));
  const rule = read("rules/human-decides.mdc").split("---\n")[2].trim().split("\n").slice(2).join("\n");
  assert.ok(rule.length > 1500 && text.endsWith(`\n## human-decides\n\n${rule}\n`));
  // It is for everyone: no product, no address and no tool that only one server has.
  assert.doesNotMatch(text, /Agents-Core|https?:|decision_|signer_|passkey/);
  const shown = read("public/en.html").match(/<pre[^>]*>([\s\S]*?)<\/pre>/)[1].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
  assert.equal(shown, text);
});

test("the rule has the text a human approved", () => {
  const own = RULE.match(/^https:\/\/github\.com\/IEZhu\/laiws\/blob\/main\/(.+)$/)[1];
  assert.equal(createHash("sha256").update(read(own)).digest("hex"), "58a2611bb5ad4dfe86546d87b96408ca0e435ab778c8ded69a77dd3e69633b32");
});

test("the pages are built from the texts, and no old page is left", () => {
  for (const [name, text] of Object.entries(build())) assert.equal(read(name), text, `${name} is stale: npm run build`);
  const pages = readdirSync(new URL("public/", SITE)).filter((name) => name.endsWith(".html")).sort();
  assert.deepEqual(pages, LANGUAGES.map((code) => `${code}.html`).sort());
});

test("a page links to every language and loads nothing from another host", () => {
  for (const code of LANGUAGES) {
    const html = read(`public/${code}.html`);
    for (const other of LANGUAGES) assert.ok(html.includes(`<a href="/${other}" hreflang="${other}"`), `${code} to ${other}`);
    for (const [, src] of html.matchAll(/<(?:script|img|link rel="(?:stylesheet|icon)")[^>]*?(?:src|href)="([^"]+)"/g)) {
      assert.match(src, /^\/[^/]/, code);
      assert.ok(existsSync(new URL(`public${src}`, SITE)), src);
    }
    assert.doesNotMatch(html, /<script(?! src="\/(?:theme\.js"|page\.js" defer)>)|<style|\sstyle=|\son[a-z]+=/, code);
  }
});

test("the fonts are on the site, and hold every letter of every page", () => {
  const css = read("public/fonts.css");
  const faces = [...css.matchAll(/font-family:"laiws ([^"]+)"[^}]*?url\(([^)]+)\)[^}]*?unicode-range:([^}]+)\}/g)].map(([, family, url, ranges]) => {
    assert.ok(existsSync(new URL(`public${url}`, SITE)), url);
    return { family, ranges: ranges.split(",").map((range) => range.slice(2).split("-").map((n) => parseInt(n, 16))) };
  });
  const holds = (family, sign) => faces.some((face) => face.family === family && face.ranges.some(([from, to = from]) => sign >= from && sign <= to));
  const own = { ja: "sans jp", ko: "sans kr", "zh-hans": "sans sc" };
  const system = ["ha"]; // set in the fonts of the system, see public/style.css
  for (const t of all.filter(({ code }) => !system.includes(code))) {
    // The names of the languages in the list are set in the fonts of the system.
    const missing = new Set(strings({ ...t, english: "", dir: "", name: "" }).join("").match(/./gsu).filter((sign) => {
      const n = sign.codePointAt(0);
      return n > 0x20 && ![0xa0, 0x200c, 0x200d].includes(n) && !holds("sans", n) && !(own[t.code] && holds(own[t.code], n));
    }));
    assert.deepEqual([...missing], [], `${t.code}: run scripts/fonts.py, or say in the pull request that the fonts need these letters`);
  }
  assert.equal(readdirSync(new URL("public/fonts/", SITE)).filter((name) => name.endsWith(".woff2")).length, faces.length);
});

test("both themes set the same colours, by the system and by choice", () => {
  const css = read("public/style.css");
  const [, system] = css.match(/prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)\{([^}]+)\}/);
  const [, chosen] = css.match(/\n:root\[data-theme=dark\]\{([^}]+)\}/);
  assert.equal(system.trim(), chosen.trim());
});

test("the browser's language is chosen, English when the site has none of them", () => {
  const cases = {
    "ru-RU,ru;q=0.9,en;q=0.8": "ru", "xx, ru;q=0.5": "ru", "en;q=0.1, ru;q=0.9": "ru", "ru;q=0": "en", "xx": "en", "": "en", "*": "en",
    "ru;q=abc, en": "en", "RU": "ru", "pt-BR": "pt", "zh-CN": "zh-hans", "zh-TW, ja": "ja", "tl": "fil", "in": "id",
  };
  for (const [header, code] of Object.entries(cases)) assert.equal(pickLanguage(header), code, header);
  assert.equal(pickLanguage(null), "en");
  assert.equal(pickLanguage("x,".repeat(100000)), "en");
});

test("the worker serves the home page by language and the others by address", async () => {
  const env = assets();
  const home = await worker.fetch(new Request("https://laiws.ai/", { headers: { "accept-language": "ru" } }), env);
  await worker.fetch(new Request("https://laiws.ai/en", { headers: { "accept-language": "ru" } }), env);
  assert.deepEqual(env.calls, ["/ru", "/en"]);
  assert.equal(home.headers.get("vary"), "Accept-Language");
  assert.match(home.headers.get("content-security-policy"), /default-src 'none'.*font-src 'self'/);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
});

test("the whole set opens as text, from any page", async () => {
  const response = await worker.fetch(new Request("https://laiws.ai/laiws.mdc"), assets());
  assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
});

test("the worker answers other hosts with a redirect and refuses odd requests", async () => {
  const env = assets();
  for (const origin of ["http://laiws.ai", "https://www.laiws.ai", "https://laiws.ai:8443", "https://laiws-site.account.workers.dev"]) {
    const response = await worker.fetch(new Request(`${origin}/ru?q=1`), env);
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), "https://laiws.ai/ru?q=1");
  }
  assert.equal((await worker.fetch(new Request("https://laiws.ai/", { method: "POST" }), env)).status, 405);
  assert.equal((await worker.fetch(new Request("https://laiws.ai/%2e%2e%2fsecret"), env)).status, 400);
  assert.deepEqual(env.calls, []);
});
