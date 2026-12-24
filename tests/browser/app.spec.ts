import { test as base, expect, chromium } from "@playwright/test";
const test = base.extend({
  page: async ({}, runPage) => {
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
    const browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: [
        "--no-sandbox",
        ...(executablePath === "/tmp/chromium"
          ? [
              "--single-process",
              "--no-zygote",
              "--in-process-gpu",
              "--use-gl=angle",
              "--use-angle=swiftshader",
            ]
          : []),
      ],
    });
    const page = await browser.newPage({ baseURL: "http://127.0.0.1:3000" });
    await runPage(page);
    await browser.close();
  },
});
import { readFileSync } from "node:fs";
test("landing, demo, role reports and evidence navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /The meeting ends/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Explore the demo" }).click();
  await expect(
    page.getByText("Interactive demo", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Checkout experience · Weekly sync/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "What moved forward." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "#2", exact: true }).first().click();
  await expect(page.locator("#segment-2")).toHaveClass(/highlight/);
  await page.getByRole("button", { name: "Client", exact: true }).click();
  await expect(page.getByText("DRAFT · PM REVIEW REQUIRED")).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/meeting-report.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("demo task update remains local and updates counts", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Action items", exact: true }).click();
  const status = page.getByLabel("Status for Improve checkout error states");
  await status.selectOption("Done");
  await expect(
    page
      .locator(".kanban-column")
      .filter({ has: page.getByRole("heading", { name: "Done", exact: true }) })
      .getByText("Improve checkout error states", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Action items", exact: true }).click();
  await expect(
    page.getByLabel("Status for Improve checkout error states"),
  ).toHaveValue("In Progress");
});
test("mobile navigation and all demo screens have no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo");
  await expect(
    page.getByRole("heading", { name: "Your conversations, connected." }),
  ).toBeVisible();
  for (const name of [
    "Meetings",
    "Action items",
    "Projects",
    "Scope intelligence",
    "Integrations",
  ]) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByRole("button", { name: new RegExp("^" + name) }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBeTruthy();
  }
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator(".sidebar")
        .evaluate((el) => el.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(1);
  await page.screenshot({
    path: "docs/screenshots/mobile-dashboard.png",
    fullPage: true,
  });
});
test("anonymous, forged session, CSRF and webhook requests fail closed", async ({
  request,
}) => {
  expect((await request.get("/api/workspace")).status()).toBe(401);
  expect(
    (
      await request.get("/api/workspace", {
        headers: {
          cookie: "mi_google_session=eyJlbWFpbCI6InBtQGV4YW1wbGUuY29tIn0",
        },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/meeting/process", {
        data: { transcript: "hello" },
        headers: { Origin: "https://evil.example" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/meeting/process", {
        data: { transcript: "hello" },
        headers: { Origin: "http://localhost:3000" },
      })
    ).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/webhooks/meet", {
        data: { message: { data: "e30=" } },
      })
    ).status(),
  ).toBe(401);
  expect((await request.get("/api/jobs")).status()).toBe(401);
  expect((await request.post("/api/extension", { data: {} })).status()).toBe(
    401,
  );
});
test("caption adapter detects only supported visible caption rows", async ({
  page,
}) => {
  await page.setContent(
    '<main><p>Unrelated private page text</p><div jsname="tgaKEf"><span class="NWpY1d">Sara</span><div class="ygicle">Update the checkout.</div></div></main>',
  );
  await page.addScriptTag({
    content: readFileSync("extension/adapter.js", "utf8"),
  });
  const rows = await page.evaluate(() => {
    const a = (
      globalThis as unknown as {
        MeetCaptionAdapter: { rows: () => { speaker: string; text: string }[] };
      }
    ).MeetCaptionAdapter;
    return a.rows().map(({ speaker, text }) => ({ speaker, text }));
  });
  expect(rows).toEqual([{ speaker: "Sara", text: "Update the checkout." }]);
});
test("desktop visual review screens", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.screenshot({
    path: "docs/screenshots/landing.png",
    fullPage: true,
  });
  await page.goto("/demo");
  await page.screenshot({
    path: "docs/screenshots/dashboard.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Action items", exact: true }).click();
  await page.screenshot({ path: "docs/screenshots/tasks.png", fullPage: true });
});

test("simple Meet setup replaces technical resource form", async ({ page }) => {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Integrations", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your meetings, in one place." }),
  ).toBeVisible();
  await expect(page.getByLabel("Save meeting reports to")).toBeVisible();
  await expect(
    page.getByText("Google Meet space resource", { exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Save meeting reports to").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Enable automatic import" }).click();
  await expect(
    page.getByText("Sign in to enable real Google Meet imports."),
  ).toBeVisible();
});

test("sync configuration is authenticated and rejects foreign origins", async ({
  request,
}) => {
  expect((await request.get("/api/integrations/meet/sync")).status()).toBe(401);
  expect(
    (
      await request.post("/api/integrations/meet/sync", {
        headers: { origin: "https://untrusted.example" },
        data: { action: "sync" },
      })
    ).status(),
  ).toBe(403);
});

test("audio recorder rejects missing tab audio without starting a microphone", async ({
  page,
}) => {
  await page.route("**/api/workspace", (r) =>
    r.fulfill({
      json: {
        projects: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            name: "FYP Test",
            role: "pm",
          },
        ],
      },
    }),
  );
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => new MediaStream();
    navigator.mediaDevices.getUserMedia = async () => {
      throw new Error("Microphone must not be requested");
    };
  });
  await page.goto("/record");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Start recording", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "No meeting audio shared",
  );
  await expect(
    page.getByRole("button", { name: "Start recording", exact: true }),
  ).toBeEnabled();
});
test("real MediaRecorder saves mixed audio, restores draft and retains it after upload failure", async ({
  page,
}) => {
  await page.route("**/api/workspace", (r) =>
    r.fulfill({
      json: {
        projects: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            name: "FYP Test",
            role: "pm",
          },
        ],
      },
    }),
  );
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    function audio(frequency: number) {
      const c = new AudioContext();
      contexts.push(c);
      const o = c.createOscillator();
      o.frequency.value = frequency;
      const dest = c.createMediaStreamDestination();
      o.connect(dest);
      o.start();
      void c.resume();
      return dest.stream;
    }
    navigator.mediaDevices.getDisplayMedia = async () => {
      const stream = audio(440);
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      stream.addTrack(canvas.captureStream(1).getVideoTracks()[0]);
      return stream;
    };
    navigator.mediaDevices.getUserMedia = async () => audio(220);
  });
  await page.goto("/record");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Start recording", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Stop recording", exact: true }),
  ).toBeVisible();
  await expect.poll(() => page.locator("meter").first().evaluate((m: HTMLMeterElement) => m.value)).toBeGreaterThan(2);
  await expect.poll(() => page.locator("meter").nth(1).evaluate((m: HTMLMeterElement) => m.value)).toBeGreaterThan(2);
  await page.waitForTimeout(1100);
  await page
    .getByRole("button", { name: "Stop recording", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Create report", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((a: HTMLAudioElement) => a.readyState),
    )
    .toBeGreaterThan(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Create report", exact: true }),
  ).toBeVisible();
  await page.route("**/api/recordings", (r) =>
    r.fulfill({ status: 400, json: { error: "Model unavailable" } }),
  );
  await page
    .getByRole("button", { name: "Create report", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Model unavailable");
  await expect(
    page.getByRole("link", { name: "Download audio" }),
  ).toBeVisible();
  await page.unroute("**/api/recordings");
  await page.route("**/api/recordings", (r) =>
    r.fulfill({ json: { meetingId: "saved-meeting" } }),
  );
  await page
    .getByRole("button", { name: "Create report", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Open meeting report" }),
  ).toHaveAttribute("href", "/meetings/saved-meeting");
});
test("audio endpoint rejects unauthenticated and cross-origin requests", async ({
  request,
}) => {
  const cross = await request.post("/api/recordings", {
    headers: { origin: "https://attacker.example" },
  });
  expect(cross.status()).toBe(403);
  const unauth = await request.post("/api/recordings", {
    headers: { origin: "http://localhost:3000" },
  });
  expect(unauth.status()).toBe(401);
});
