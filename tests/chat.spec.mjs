import { test, expect } from "@playwright/test";
const box = (p) => p.getByRole("textbox", { name: "Your question" });
const btn = (p, name) => p.getByRole("button", { name, exact: true });
async function send(p, q = "mic") {
  await box(p).fill(q);
  await box(p).press("Enter");
}
test("mobile, theme, two turns, local rating, privacy and reset", async ({
  page: p,
}) => {
  const external = [];
  p.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1:3167/")) external.push(r.url());
  });
  await p.setViewportSize({ width: 360, height: 720 });
  await p.goto("/");
  await expect(p.getByText(/No live AI/)).toBeVisible();
  await expect(btn(p, "Send")).toBeDisabled();
  await btn(p, "Toggle theme").click();
  await expect(btn(p, "Toggle theme")).toHaveAttribute("aria-pressed", "true");
  await send(p);
  await expect(p.getByRole("status")).toContainText("Audio");
  await btn(p, "Yes").click();
  await expect(p.getByRole("status")).toContainText("Rating saved");
  await send(p, "still not working");
  await expect(p.getByRole("status")).toContainText("organizer");
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await btn(p, "Reset").click();
  await expect(box(p)).toBeFocused();
  await expect(p.locator("article")).toHaveCount(1);
  expect(external).toEqual([]);
});
for (const kind of ["network", "broken", "http", "malformed"])
  test("retry " + kind, async ({ page: p }) => {
    await p.goto("/");
    await p.route(
      "**/api/chat",
      (route) =>
        kind === "network"
          ? route.abort()
          : route.fulfill({
              status: kind === "http" ? 503 : 200,
              contentType: "application/x-ndjson",
              body: kind === "malformed" ? "bad\n" : '{"text":"half"}\n',
            }),
      { times: 1 },
    );
    await send(p);
    await expect(box(p)).toHaveValue("mic");
    await btn(p, "Retry").click();
    await expect(p.getByRole("status")).toContainText("Reply complete");
    await expect(p.locator(".user")).toHaveCount(1);
  });
test("rapid enter, abort and leave", async ({ page: p }) => {
  await p.goto("/");
  let n = 0;
  await p.route("**/api/chat", async (r) => {
    n++;
    await new Promise((resolve) => setTimeout(resolve, 700));
    await r.abort().catch(() => {});
  });
  await send(p);
  await box(p).press("Enter");
  await btn(p, "Stop").click();
  await expect(box(p)).toHaveValue("mic");
  expect(n).toBe(1);
  await btn(p, "Retry").click();
  await p.goto("about:blank");
});
test("no feedback write endpoint", async ({ request }) =>
  expect(
    (await request.post("/api/feedback", { data: { id: "fake" } })).status(),
  ).toBe(404));
test("device coach streams locally and stays out of guide history", async ({
  page: p,
}) => {
  await p.addInitScript(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({
          destroy() {},
          async *promptStreaming() {
            yield "Try ";
            yield "a specific example.";
          },
        }),
      },
    }),
  );
  const requests = [];
  p.on("request", (r) => {
    if (r.url().endsWith("/api/chat")) requests.push(r.postData());
  });
  await p.goto("/");
  await btn(p, "Use AI coach").click();
  await send(p, "private practice question");
  await expect(p.getByRole("status")).toContainText("specific example");
  expect(requests).toEqual([]);
  await btn(p, "Use guide").click();
  await send(p, "mic");
  await expect(p.getByRole("status")).toContainText("Audio");
  expect(requests.length).toBe(1);
  expect(requests[0]).not.toContain("private");
});
