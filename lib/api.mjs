import { answer, validate, limiter, Fault } from "./support.mjs";
import { setTimeout as wait } from "node:timers/promises";
const take = limiter();
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
async function read(req) {
  const reader = req.body?.getReader();
  if (!reader) throw new Fault(400);
  let bytes = 0,
    str = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 10000) {
        void reader.cancel();
        throw new Fault(413);
      }
      str += decoder.decode(value, { stream: true });
    }
    return JSON.parse(str + decoder.decode());
  } catch (e) {
    if (e instanceof Fault) throw e;
    throw new Fault(400);
  }
}
export async function chat(req, provider = answer, quota = take, ms = 8000) {
  let release;
  try {
    if (
      req.headers.get("origin") !==
        (process.env.VERCEL ? "https:" : new URL(req.url).protocol) +
          "//" +
          (req.headers.get("host") || new URL(req.url).host) ||
      ["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site"))
    )
      throw new Fault(403);
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      throw new Fault(415);
    release = quota(
      process.env.VERCEL
        ? req.headers.get("x-vercel-forwarded-for") || "shared"
        : "local",
    );
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(ms)]);
    const work = async () => provider(validate(await read(req)));
    const reply = await Promise.race([
      work(),
      new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(new Fault(408)), {
          once: true,
        });
        if (signal.aborted) reject(new Fault(408));
      }),
    ]);
    if (typeof reply !== "string" || !reply || reply.length > 700)
      throw Error();
    const chunks = reply.match(/.{1,14}/gs);
    const enc = new TextEncoder();
    let finished = false;
    function finish() {
      if (!finished) {
        finished = true;
        release();
      }
    }
    return new Response(
      new ReadableStream({
        async pull(c) {
          try {
            await wait(35, null, { signal });
            if (finished) return;
            const text = chunks.shift();
            c.enqueue(
              enc.encode(
                JSON.stringify(text ? { text } : { done: true }) + "\n",
              ),
            );
            if (!text) {
              finish();
              c.close();
            }
          } catch {
            finish();
            c.error(Error("Interrupted"));
          }
        },
        cancel: finish,
      }),
      {
        headers: {
          ...headers,
          "Content-Type": "application/x-ndjson; charset=utf-8",
        },
      },
    );
  } catch (e) {
    release?.();
    const status = e instanceof Fault ? e.status : 503;
    return Response.json({ error: "Request unavailable" }, { status, headers });
  }
}
