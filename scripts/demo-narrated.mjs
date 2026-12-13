import { chromium } from "playwright";
import fs from "node:fs/promises";

/**
 * Records the narrated cut. Reads /tmp/segments.json (an array of durations in
 * seconds, one per narration segment) and runs each visual beat for exactly that
 * long, so the concatenated narration lines up with the picture.
 */
const OUT = "/downloads/video-narrated";
await fs.mkdir(OUT, { recursive: true });

const durations = JSON.parse(await fs.readFile("/tmp/segments.json", "utf8"));
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const FRESH = "9PjVeywZNMR8prDYZy29eDxeQdEcsP52dwXyKi6LEZMc"; // PUNCH/STONK, launched hours ago, ~$25k of depth
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Absolute schedule: segment i runs from cum[i] to cum[i+1], measured from the moment
// the first frame of the title card is on screen. Actions happen at the start of a
// window; the code then waits until the window closes, so nothing can drift.
const cum = durations.reduce((acc, d) => [...acc, acc[acc.length - 1] + d], [0]);
let t0 = 0;
const elapsed = () => Date.now() - t0;
async function until(ms) {
  const left = ms - elapsed();
  if (left > 0) await wait(left);
  else console.log("overran window by", -left, "ms");
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: OUT, size: { width: 1280, height: 720 } },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
const pageCreatedAt = Date.now(); // recording starts with the first frame of this page

async function scrollTo(y, ms = 900) {
  await page.evaluate((t) => window.scrollTo({ top: t, behavior: "smooth" }), y);
  await wait(ms);
}

// 1 - title card
await page.setContent(`<html><body style="margin:0;background:#0a0b0d;color:#eceeef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">
  <div style="text-align:center">
    <div style="display:flex;gap:12px;align-items:center;justify-content:center;margin-bottom:28px">
      <span style="width:12px;height:12px;border-radius:50%;background:#4ade80;box-shadow:0 0 18px #4ade80;display:inline-block"></span>
      <span style="font-size:26px;font-weight:650;letter-spacing:-0.02em">Exit</span>
    </div>
    <div style="font-size:52px;font-weight:650;letter-spacing:-0.035em;line-height:1.1;max-width:900px">Can you actually<br/>get out of this token?</div>
    <div style="margin-top:26px;color:#9aa3ab;font-size:19px">Liquidity, priced against the size you actually hold.</div>
  </div>
</body></html>`);
t0 = Date.now();
console.log("VIDEO_OFFSET_MS", t0 - pageCreatedAt);

// 2 - the trap: start the navigation a beat before the line, so the verdict is on
// screen when the narration names the token
await until(cum[1] * 1000 - 2600);
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
const addr = page.locator('input[aria-label="Solana token address"]');
await addr.click();
await addr.type(BONK, { delay: 22 });
await page.fill('input[aria-label="Position size in USD"]', "250000");
await wait(700);
await page.getByRole("button", { name: /check exit/i }).click();
await page.waitForURL(/\/t\//, { timeout: 20000 });
await page.waitForLoadState("networkidle");
await until(cum[2] * 1000 - 4000);
await scrollTo(420, 700);
await until(cum[2] * 1000);

// 3 - same token, smaller size
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await wait(600);
await page.fill('input[aria-label="Your position size in USD"]', "1000");
await page.getByRole("button", { name: /re-run/i }).click();
await page.waitForURL(/size=1000/, { timeout: 20000 });
await page.waitForLoadState("networkidle");
await until(cum[3] * 1000);

// 4 - the thesis, held on the card
await scrollTo(300, 1200);
await until(cum[4] * 1000);

// 5 - pools and provenance
await scrollTo(1050, 1100);
await until(cum[4] * 1000 + (durations[4] * 1000) / 2);
await scrollTo(99999, 1100);

// 6 - a token launched hours ago
await until(cum[5] * 1000 - 2600);
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
const addr2 = page.locator('input[aria-label="Solana token address"]');
await addr2.click();
await addr2.type(FRESH, { delay: 16 });
await page.fill('input[aria-label="Position size in USD"]', "10000");
await page.getByRole("button", { name: /check exit/i }).click();
await page.waitForURL(/\/t\//, { timeout: 20000 });
await page.waitForLoadState("networkidle");
await until(cum[6] * 1000 - 4500);
await scrollTo(420, 800);
await until(cum[6] * 1000);

// 7 - end card
await page.setContent(`<html><body style="margin:0;background:#0a0b0d;color:#eceeef;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">
  <div style="text-align:center">
    <div style="display:flex;gap:12px;align-items:center;justify-content:center;margin-bottom:26px">
      <span style="width:12px;height:12px;border-radius:50%;background:#4ade80;box-shadow:0 0 18px #4ade80;display:inline-block"></span>
      <span style="font-size:26px;font-weight:650;letter-spacing:-0.02em">Exit</span>
    </div>
    <div style="font-size:40px;font-weight:650;letter-spacing:-0.03em">Ask what your exit costs.<br/>Before you need it.</div>
    <div style="margin-top:24px;color:#9aa3ab;font-size:17px">Solana liquidity from the Coingecko Onchain API.</div>
  </div>
</body></html>`);
await until(cum[7] * 1000 + 400);
console.log("timeline done at", elapsed(), "ms, expected", cum[7] * 1000);

await context.close();
await browser.close();
const files = (await fs.readdir(OUT)).filter((f) => f.endsWith(".webm"));
console.log("recorded:", files);
