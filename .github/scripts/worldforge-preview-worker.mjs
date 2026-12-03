export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true, service: "worldforge-preview" }, {
        headers: { "Cache-Control": "no-store" }
      });
    }
    if (url.pathname === "/" && request.method === "GET") {
      url.pathname = "/worldforge.html";
      return Response.redirect(url, 302);
    }
    return env.ASSETS.fetch(request);
  }
};
