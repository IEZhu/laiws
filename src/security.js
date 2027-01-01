// The policy of every response: pages, redirects and refusals alike.
export function secure(res) {
  const out = new Response(res.body, res);
  out.headers.set("X-Content-Type-Options", "nosniff");
  out.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  out.headers.set("X-Frame-Options", "DENY");
  // 1 year, no includeSubDomains (subdomains may host other things later), no preload.
  out.headers.set("Strict-Transport-Security", "max-age=31536000");
  return out;
}

// The asset service must receive an unambiguous path.
// Repeated decoding also rejects double-encoded traversal before another layer
// can interpret it. Every changed iteration shortens the string, so it terminates.
export function safeAssetPath(path) {
  try {
    for (;;) {
      if (!path.startsWith("/") || path.includes("//") || /[\\\x00-\x1f\x7f]/.test(path) || /(^|\/)\.{1,2}(\/|$)/.test(path)) return false;
      if (/%(?:2f|5c)/i.test(path)) return false;
      const decoded = decodeURIComponent(path);
      if (decoded === path) return true;
      path = decoded;
    }
  } catch {
    return false;
  }
}
