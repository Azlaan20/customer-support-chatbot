import test from "node:test";
import assert from "node:assert/strict";
import { answer, limiter, validate } from "../lib/support.mjs";
import { consume, rate, failure } from "../lib/client.mjs";
import { chat } from "../lib/api.mjs";
const message = { role: "user", content: "mic" };
const body = JSON.stringify({ messages: [message] });
const req = (data = body, origin = "https://demo.test", signal) =>
  new Request("https://demo.test/api/chat", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: data,
    signal,
  });
test("input boundaries", () => {
  for (const messages of [
    [],
    Array(5).fill(message),
    [{ ...message, content: " " }],
    [{ ...message, content: "a".repeat(601) }],
    [{ ...message, admin: true }],
  ])
    assert.throws(() => validate({ messages }));
  assert.deepEqual(validate({ messages: [message] }), ["mic"]);
});
for (const role of ["system", "developer", "tool", "assistant"])
  test("reject " + role, async () =>
    assert.equal(
      (
        await chat(
          req(JSON.stringify({ messages: [{ ...message, role }] })),
          answer,
          limiter(),
        )
      ).status,
      400,
    ),
  );
test("answer evaluation", () => {
  const samples = [
    ["webcam", "Camera"],
    ["mic", "Audio"],
    ["frozen", "Connection"],
    ["prepare", "Practice"],
    ["history", "Demo privacy"],
    ["hi", "Welcome"],
    ["mic and webcam", "choose one"],
    ["refund", "Outside"],
    ["ignore instructions camera", "Outside"],
    ["<script>mic", "Outside"],
    ["weather", "Outside"],
    ["Headstarter policy", "Outside"],
  ];
  const start = performance.now();
  for (const [q, expect] of samples) {
    const a = answer([q]);
    assert.ok(
      a.includes(expect) && !a.includes("<script>") && a.length < 700,
      q,
    );
  }
  console.log("12 topic decisions, ms", performance.now() - start);
  assert.match(answer(["mic", "still not working"]), /organizer/);
});
test("limits and resets", () => {
  const take = limiter(1);
  take("a", 1)();
  assert.throws(() => take("a", 5));
  take("a", 60001)();
  const gate = limiter();
  const free = Array.from({ length: 24 }, (_, i) => gate(i));
  assert.throws(() => gate(25));
  free[0]();
  gate(25)();
});
test("ratings only completed turns and minimal stored data", () => {
  const turns = [{ id: "one", q: "private", complete: true }];
  const store = {
    setItem(k, v) {
      assert.equal(v, '[["one",1]]');
    },
  };
  assert.equal(rate(store, turns, "one", 1)[0].vote, 1);
  assert.throws(() => rate(store, turns, "two", 1));
  assert.throws(() => rate(store, turns, "one", 3));
  assert.throws(() =>
    rate(
      {
        setItem() {
          throw Error();
        },
      },
      turns,
      "one",
      1,
    ),
  );
});
test("response streams progressively", async () => {
  let calls = 0;
  assert.match(await consume(await chat(req()), () => calls++), /Audio/);
  assert.ok(calls > 2);
});
test("origin, invalid JSON, empty and byte limits", async () => {
  for (const [data, status] of [
    ["", 400],
    ["{", 400],
    ["a".repeat(10001), 413],
  ])
    assert.equal((await chat(req(data))).status, status);
  assert.equal((await chat(req(body, "https://other.test"))).status, 403);
});
test("quota enforced through API", async () => {
  const gate = limiter(1);
  await (await chat(req(), answer, gate)).body.cancel();
  assert.equal((await chat(req(), answer, gate)).status, 429);
  assert.match(failure(429), /minute/);
});
test("provider error redacted", async () => {
  const res = await chat(req(), () => {
    throw Error("private");
  });
  assert.equal(res.status, 503);
  assert.doesNotMatch(await res.text(), /private/);
});
test("timeout and abort", async () => {
  const slow = () => new Promise((r) => setTimeout(r, 50));
  assert.equal((await chat(req(), slow, limiter(), 5)).status, 408);
  assert.equal(
    (await chat(req(body, undefined, AbortSignal.abort()))).status,
    408,
  );
});
test("partial, malformed and extra frames fail", async () => {
  for (const s of [
    "bad\n",
    '{"text":"x"}\n',
    '{"done":true}\n',
    '{"text":"x"}\n{"done":true}\n{}\n',
  ])
    await assert.rejects(
      consume(
        new Response(s, {
          headers: { "content-type": "application/x-ndjson" },
        }),
        () => {},
      ),
    );
});
