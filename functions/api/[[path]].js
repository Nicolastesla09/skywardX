// SKY-140b: Cloudflare Pages serves the site; this only hands /api/* to the skywardx-api Worker, so web and
// API share one origin (first-party cookies). It uses a service binding named API, not a public fetch():
// the Worker must see the visitor's own CF-Connecting-IP or everybody would share one rate limit.
// The request is passed on untouched, and the Worker's answer (status, redirects, Set-Cookie) comes back as is.
const fail = (status) => new Response(JSON.stringify({ ok: false, error: "unavailable" }), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
});

export async function onRequest({ request, env }) {
  if (typeof env.API?.fetch !== "function") return fail(503);
  try {
    // redirect: "manual" keeps the Worker's 302 (Google sign-in) for the browser to follow.
    return await env.API.fetch(new Request(request, { redirect: "manual" }));
  } catch (error) {
    console.error(JSON.stringify({ event: "api_binding_failed", error: String(error?.message || "unknown").slice(0, 120) }));
    return fail(503);
  }
}
