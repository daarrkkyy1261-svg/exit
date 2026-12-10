import { chromium } from "playwright";
const base = process.env.BASE_URL ?? "http://localhost:3000";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const fail = (m) => { console.error("FAIL:", m); process.exitCode = 1; };

await page.goto(base + "/", { waitUntil: "networkidle" });
await page.fill('input[aria-label="Solana token address"]', BONK);
await page.fill('input[aria-label="Position size in USD"]', "250000");
await page.locator('button[type="submit"]').click();
await page.waitForURL(/\/t\//, { timeout: 15000 }).catch(() => fail("form submit did not navigate"));
if (page.url().includes("/t/")) console.log("ok: form navigates to", page.url().replace(base, ""));
const bigText = await page.innerText("body");
if (!/would move the price about/.test(bigText)) fail("verdict headline missing");
else console.log("ok: verdict rendered");

await page.fill('input[aria-label="Your position size in USD"]', "1000");
await page.getByRole("button", { name: /re-run/i }).click();
await page.waitForURL(/size=1000/, { timeout: 15000 }).catch(() => fail("re-run did not update size"));
console.log("ok: re-run for a new size ->", page.url().replace(base, ""));

const api = await page.request.get(`${base}/api/exit?address=${BONK}&size=1000`);
const json = await api.json();
if (api.status() !== 200 || !json.model?.band) fail("api bad response");
else console.log("ok: api", json.model.band, "capacity5", Math.round(json.model.capacity5pctUsd));
const bad = await page.request.get(`${base}/api/exit?address=nope`);
if (bad.status() !== 400) fail("api should 400 on a bad address");
else console.log("ok: api rejects a bad address with 400");

await browser.close();
console.log(process.exitCode ? "SMOKE FAILED" : "SMOKE PASSED");
