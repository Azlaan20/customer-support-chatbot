"use client";
import { useEffect, useRef, useState } from "react";
import { consume, rate, failure } from "../lib/client.mjs";
const ideas = [
  "How can I prepare?",
  "My mic is silent",
  "Camera not working",
  "Connection issues",
];
export default function Home() {
  const [turns, set] = useState([]),
    [draft, edit] = useState(""),
    [busy, lock] = useState(false),
    [light, theme] = useState(false),
    [status, say] = useState(""),
    [notice, note] = useState("");
  const active = useRef(null),
    input = useRef(null),
    log = useRef(null),
    follow = useRef(true);
  useEffect(() => {
    const stop = () => active.current?.abort();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
  useEffect(() => {
    if (follow.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, status]);
  async function ask(q = draft, id) {
    if (active.current || !q.trim() || q.length > 600) return;
    const control = new AbortController();
    active.current = control;
    const base = turns.filter((t) => t.complete).slice(-19);
    const item = { id: id || crypto.randomUUID(), q: q.trim(), a: "" };
    follow.current = true;
    set([...base, item]);
    edit("");
    note("");
    lock(true);
    say("Replying…");
    let code = 0;
    const timer = setTimeout(() => {
      code = 408;
      control.abort();
    }, 12000);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: control.signal,
        body: JSON.stringify({
          messages: [...base, item]
            .slice(-4)
            .map((t) => ({ role: "user", content: t.q })),
        }),
      });
      if (!response.ok) code = response.status;
      const a = await consume(response, (part) => {
        if (!control.signal.aborted) set([...base, { ...item, a: part }]);
      });
      control.signal.throwIfAborted();
      set([...base, { ...item, a, complete: true }]);
      say("Reply complete.");
    } catch {
      const reason =
        control.signal.aborted && !code ? "Stopped." : failure(code);
      set([...base, item]);
      edit(q);
      say(reason);
    } finally {
      clearTimeout(timer);
      active.current = null;
      lock(false);
      input.current?.focus({ preventScroll: true });
    }
  }
  function vote(id, value) {
    try {
      set(rate(sessionStorage, turns, id, value));
      note("Rating saved in this tab.");
    } catch {
      note("Rating could not be saved.");
    }
  }
  function reset() {
    if (active.current) return;
    try {
      sessionStorage.removeItem("support-votes");
      note("");
    } catch {
      note("Could not clear local ratings.");
    }
    set([]);
    edit("");
    say("Chat cleared.");
    input.current.focus();
  }
  const last = turns.at(-1);
  return (
    <main className={light ? "light" : ""}>
      <section aria-label="Interview support">
        <header>
          <div className="badge" aria-hidden="true">
            ✦
          </div>
          <div>
            <h1>Chat with Support</h1>
            <small>Interview practice · Simulated demo</small>
          </div>
          <button
            onClick={() => theme(!light)}
            aria-label="Toggle theme"
            aria-pressed={light}
          >
            {light ? "☾" : "☀"}
          </button>
          <button disabled={busy} onClick={reset}>
            Reset
          </button>
        </header>
        <div
          ref={log}
          className="log"
          tabIndex={0}
          role="region"
          aria-label="Chat history"
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}
        >
          <article>
            <div className="bot">✦</div>
            <p>
              Hi! I can help you practice for an interview or check your setup.
              What would you like to try?
            </p>
          </article>
          {!turns.length && (
            <div className="ideas">
              {ideas.map((q) => (
                <button key={q} disabled={!!draft} onClick={() => ask(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
          {turns.map((t) => (
            <div key={t.id}>
              <article className="user">
                <p>
                  <span className="sr">You: </span>
                  {t.q}
                </p>
              </article>
              {t.a && (
                <article>
                  <div className="bot">✦</div>
                  <p>
                    <span className="sr">Support: </span>
                    {t.a}
                  </p>
                </article>
              )}
              {t.complete && (
                <div
                  className="rating"
                  role="group"
                  aria-label={"Rate reply to " + t.q.slice(0, 40)}
                >
                  Helpful?{" "}
                  {[1, -1].map((n) => (
                    <button
                      key={n}
                      aria-pressed={t.vote === n}
                      disabled={busy}
                      onClick={() => vote(t.id, n)}
                    >
                      {n === 1 ? "Yes" : "No"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <footer>
          <div role="status" aria-live="polite">
            {status} {notice}
            <span className="sr">{last?.complete ? last.a : ""}</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft, last && !last.complete ? last.id : null);
            }}
          >
            <textarea
              rows={2}
              ref={input}
              aria-label="Your question"
              placeholder="Ask a question…"
              maxLength={600}
              value={draft}
              readOnly={busy}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (!active.current && !e.repeat)
                    e.currentTarget.form.requestSubmit();
                }
              }}
            />
            {busy ? (
              <button
                key="stop"
                type="button"
                onClick={() => active.current?.abort()}
              >
                Stop
              </button>
            ) : (
              <button
                key="send"
                type="submit"
                className="send"
                disabled={!draft.trim()}
              >
                {last && !last.complete && draft.trim() === last.q
                  ? "Retry"
                  : "Send"}
              </button>
            )}
          </form>
          <small>
            No live AI or official support. Avoid personal details. Ratings stay
            in this tab.
          </small>
        </footer>
      </section>
    </main>
  );
}
