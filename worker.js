const SITE = "https://raw.githubusercontent.com/Alvinb245/nvm/main/www";
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", webmanifest: "application/manifest+json", png: "image/png" };
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api/ai") {
      if (req.method !== "POST") return new Response("POST only", { status: 405 });
      if (req.headers.get("x-pass") !== env.PASSCODE) return Response.json({ error: "Wrong passcode" }, { status: 401 });
      try {
        const raw = await req.text();
        if (raw.length > 400000) return Response.json({ error: "Request too large" }, { status: 413 });
        const { input, json } = JSON.parse(raw);
        const list = typeof input === "string" ? [{ role: "user", content: input }] : input;
        const messages = [];
        list.forEach((m, i) => {
          const role = i === 0 && list.length > 1 ? "system" : m.role === "assistant" ? "assistant" : "user";
          const last = messages[messages.length - 1];
          if (last && last.role === role) last.content += "\n" + m.content;
          else messages.push({ role, content: String(m.content) });
        });
        const out = await env.AI.run(MODEL, { messages, max_tokens: json ? 3000 : 500, temperature: json ? 0.2 : 0.8, chat_template_kwargs: { enable_thinking: false } });
        const text = (out.response ?? out.choices?.[0]?.message?.content ?? "").trim();
        return Response.json({ text });
      } catch (e) {
        const msg = String(e.message || e);
        return Response.json({ error: /neurons|allocation|4006/i.test(msg) ? "Today's free AI allowance is used up. It resets at 3 am." : "AI error: " + msg.slice(0, 200) }, { status: 502 });
      }
    }
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/[\w.-]+$/.test(file)) return new Response("Not found", { status: 404 });
    const r = await fetch(SITE + file, { cf: { cacheTtl: 60 } });
    if (!r.ok) return new Response("Nvm is not uploaded yet.", { status: 404 });
    return new Response(r.body, { headers: { "content-type": TYPES[file.split(".").pop()] || "application/octet-stream", "cache-control": "no-cache" } });
  },
};
