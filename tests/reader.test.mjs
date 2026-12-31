import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp } from "node:fs/promises";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

test("production FluxRead", { timeout: 60_000 }, async (t) => {
  const category = { id: 1, title: "Sample category", user_id: 7 };
  const feed = { id: 1, title: "Sample feed", category };
  const articles = Array.from({ length: 55 }, (_, index) => ({
    id: index + 1,
    feed_id: feed.id,
    feed,
    title: index === 53 ? "Fast item" : index === 54 ? "Slow item" : "Article " + (index + 1),
    status: "unread",
    starred: false,
    content: "<p>Article text</p>",
    url: "https://example.invalid/article",
    published_at: new Date(Date.now() - index * 1000).toISOString(),
  }));
  const offsets = [];
  const mutations = [];
  let slowSearchStarted = false;
  const upstream = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (body) => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (req.headers["x-auth-token"] !== "test-token") {
      res.writeHead(401).end();
      return;
    }
    if (url.pathname === "/v1/feeds/refresh") {
      res.writeHead(204).end();
      return;
    }
    if (url.pathname === "/v1/me") return send({ id: 7, username: "reader" });
    if (url.pathname === "/v1/categories") return send([category]);
    if (url.pathname === "/v1/feeds") return send([feed]);
    if (url.pathname === "/v1/feeds/counters") return send({ unreads: { 1: 55 }, reads: {} });
    if (url.pathname !== "/v1/entries") return res.writeHead(404).end();
    if (req.method === "PUT") {
      let text = "";
      for await (const chunk of req) text += chunk;
      const body = JSON.parse(text);
      mutations.push(body.entry_ids);
      for (const article of articles) {
        if (body.entry_ids.includes(article.id)) article.status = body.status;
      }
      return res.writeHead(204).end();
    }

    const status = url.searchParams.get("status");
    const search = url.searchParams.get("search");
    const offset = Number(url.searchParams.get("offset") || 0);
    const limit = Number(url.searchParams.get("limit") || 50);
    if (search === "slow") {
      slowSearchStarted = true;
      await sleep(750);
    }
    const matches = articles.filter((article) =>
      (!status || article.status === status) &&
      (!search || search === "server-match" || article.title.toLowerCase().includes(search))
    );
    offsets.push(offset);
    send({ total: matches.length, entries: matches.slice(offset, offset + limit) });
  });
  t.after(() => { upstream.close(); upstream.closeAllConnections(); });
  const serverUrl = "http://127.0.0.1:" + await listen(upstream);
  const reservation = createServer();
  const port = await listen(reservation);
  await new Promise((resolve, reject) => reservation.close((err) => err ? reject(err) : resolve()));
  const browserEnabled = process.env.FLUXREAD_BROWSER_TEST === "1";
  if (browserEnabled) {
    await cp(".next/static", ".next/standalone/.next/static", { recursive: true });
  }

  const app = spawn(process.execPath, [".next/standalone/server.js"], {
    env: {
      ...process.env,
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      MINIFLUX_URL: serverUrl,
      MINIFLUX_ALLOWED_URLS: "",
      MINIFLUX_API_KEY: "",
      MINIFLUX_USERNAME: "",
      MINIFLUX_PASSWORD: "",
      COOKIE_SECURE: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  app.stdout.on("data", (data) => { output += data; });
  app.stderr.on("data", (data) => { output += data; });
  t.after(() => app.kill());

  const baseUrl = "http://127.0.0.1:" + port;
  const request = (path, options) => fetch(baseUrl + path, options);
  let home;
  for (let attempt = 0; attempt < 50 && !home && app.exitCode === null; attempt++) {
    home = await request("/").catch(() => undefined);
    if (!home) await sleep(150);
  }
  assert.equal(home?.status, 200, output);
  const login = (url, token) => request("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, authType: "token", token }),
  });

  const status = await request("/api/auth");
  assert.deepEqual(await status.json(), { authenticated: false, configuredUrls: [serverUrl] });
  assert.equal((await request("/api/miniflux/v1/entries")).status, 401);
  assert.equal((await login("invalid-url", "test-token")).status, 400);
  assert.equal((await login(serverUrl, "wrong-token")).status, 401);

  const response = await login(serverUrl + "/v1/", "test-token");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.id, 7);
  const sessionCookie = response.headers.getSetCookie().find((value) => value.startsWith("fluxread_session_id="));
  assert.match(sessionCookie, /^fluxread_session_id=[\w-]{43};/);
  assert.match(sessionCookie, /httponly/i);
  const headers = { cookie: sessionCookie.split(";")[0] };

  const account = await request("/api/auth", { headers });
  assert.equal((await account.json()).authenticated, true);
  const entries = await request("/api/miniflux/v1/entries?offset=30", { headers });
  assert.equal((await entries.json()).entries[0].id, 31);
  assert.equal(entries.headers.get("cache-control"), "no-store");
  assert.equal((await request("/api/miniflux/v1/feeds/refresh", { method: "PUT", headers })).status, 204);
  assert.equal((await request("/api/miniflux/v1/users", { headers })).status, 404);
  assert.equal((await request("/api/auth", { method: "DELETE", headers })).status, 200);
  assert.equal((await request("/api/miniflux/v1/entries", { headers })).status, 401);

  await t.test("reader pagination, search, bulk read and modal focus", { skip: !browserEnabled }, async (browserTest) => {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch({ headless: true, channel: process.env.FLUXREAD_BROWSER_CHANNEL });
    browserTest.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
    page.setDefaultTimeout(10_000);
    await page.route("**/*", (route) =>
      route.request().url().startsWith(baseUrl + "/") ? route.continue() : route.abort());
    await page.goto(baseUrl);
    const address = page.getByLabel("Miniflux 服务器地址");
    assert.equal(await address.inputValue(), serverUrl);
    await address.fill("https://miniflux.example.com");
    assert.equal(await address.inputValue(), "https://miniflux.example.com");
    await address.fill(serverUrl + "/v1/");
    await page.getByPlaceholder("在 Miniflux 设置 → API Keys 中创建").fill("test-token");
    await page.locator('button[type="submit"]').click();

    await page.getByRole("button", { name: /Article 1\b/ }).click();
    await page.getByRole("button", { name: "加载更多", exact: true }).click();
    await page.getByRole("button", { name: /Article 51\b/ }).waitFor();
    assert(offsets.includes(49), "unread offset should account for the article just marked read");

    const search = page.getByPlaceholder("搜索文章...");
    await search.fill("server-match");
    await page.getByRole("button", { name: "加载更多搜索结果", exact: true }).click();
    await page.getByRole("button", { name: /Slow item/ }).waitFor();

    await search.fill("slow");
    for (let attempt = 0; attempt < 50 && !slowSearchStarted; attempt++) await sleep(20);
    assert(slowSearchStarted);
    await search.fill("fast");
    await page.getByRole("button", { name: /Fast item/ }).waitFor();
    await sleep(800);
    assert.equal(await page.getByRole("button", { name: /Slow item/ }).count(), 0);

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "将已加载的未读文章标为已读" }).click();
    for (let attempt = 0; attempt < 50 && mutations.length < 2; attempt++) await sleep(25);
    assert.deepEqual(mutations, [[1], [54]]);

    const settings = page.getByTitle("偏好设置").filter({ visible: true });
    const dialog = page.getByRole("dialog", { name: "偏好设置" });
    await settings.click();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert(await settings.evaluate((element) => document.activeElement === element));
  });
});
