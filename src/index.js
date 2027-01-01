import { secure, safeAssetPath } from "./security.js";
import { pickLanguage } from "./language.js";

const CANONICAL_HOST = "laiws.ai";
// Nothing on the page comes from another host, and nothing may be added to it.
const POLICY = "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return secure(new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } }));
    }
    if (!safeAssetPath(url.pathname)) return secure(new Response("Bad Request", { status: 400 }));
    if (url.hostname !== CANONICAL_HOST || url.protocol !== "https:" || url.port) {
      return secure(Response.redirect(`https://${CANONICAL_HOST}${url.pathname}${url.search}`, 301));
    }
    const home = url.pathname === "/";
    // The home page is the same page in the language the browser asks for. /en, /ru and the others hold still.
    if (home) url.pathname = `/${pickLanguage(request.headers.get("Accept-Language"))}`;
    const response = secure(await env.ASSETS.fetch(new Request(url, request)));
    response.headers.set("Content-Security-Policy", POLICY);
    if (url.pathname === "/laiws.mdc" && response.ok) { // read by people in a browser and by programs from any page
      response.headers.set("Content-Type", "text/plain; charset=utf-8");
      response.headers.set("Access-Control-Allow-Origin", "*");
    }
    if (home) {
      response.headers.set("Vary", "Accept-Language");
      response.headers.set("Cache-Control", "private, max-age=0, must-revalidate");
    }
    return response;
  },
};
