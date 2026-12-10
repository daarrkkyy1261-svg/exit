import { chromium } from "playwright";
import fs from "node:fs/promises";

const OUT = "/downloads/video";
await fs.mkdir(OUT, { recursive: true });

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const TEDDY = "DjJG7npZFWKqcNbeadW3FZ9Be8HRSPy53bMQCtBrPt6o";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: OUT, size: { width: 1280, height: 720 } },
  deviceScaleFactor: 2,
});
const page = await context.newPage();

async function caption(text) {
  await page.evaluate((t) => {
    let el = document.getElementById("__cap");
    if (!el) {
      el = document.createElement("div");
      el.id = "__cap";
      el.style.cssText = [
        "position:fixed", "left:50%", "bottom:26px", "transform:translateX(-50%)",
        "background:rgba(10,11,13,0.92)", "border:1px solid #2a2f36", "color:#eceeef",
        "font:500 17px/1.35 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif",
        "padding:13px 22px", "border-radius:12px", "z-index:2147483647",
        "box-shadow:0 12px 40px rgba(0,0,0,0.55)", "max-width:900px", "text-align:center",
        "letter-spacing:-0.01em", "transition:opacity .25s ease", "opacity:0",
      ].join(";");
      document.body.appendChild(el);
    }
    el.textContent = t;
    requestAnimationFrame(() => { el.style.opacity = "1"; });
  }, text);
  await wait(120);
}

async function noCaption() {
  await page.evaluate(() => {
    const el = document.getElementById("__cap");
    if (el) el.style.opacity = "0";
  });
}

async function scrollTo(y, ms = 900) {
  await page.evaluate((target) => window.scrollTo({ top: target, behavior: "smooth" }), y);
  await wait(ms);
}

// --- title card ---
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
await wait(3800);

// --- home ---
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await wait(900);
await caption("Paste a Solana token. Name the size you hold.");
await wait(1800);

const addrInput = page.locator('input[aria-label="Solana token address"]');
await addrInput.click();
await addrInput.type(BONK, { delay: 18 });
await wait(700);
const sizeInput = page.locator('input[aria-label="Position size in USD"]');
await sizeInput.fill("250000");
await wait(600);
await caption("BONK. A $250,000 position.");
await wait(1400);
await page.getByRole("button", { name: /check exit/i }).click();
await page.waitForLoadState("networkidle");
await wait(1600);
await noCaption();
await wait(1200);

// --- the trap ---
await caption("BONK, $250,000: selling would move the price about 66%.");
await wait(3200);
await scrollTo(560, 1100);
await wait(2400);
await caption("That is the verdict. Trap.");
await wait(2600);

// --- same token, small size ---
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await wait(900);
await caption("Same token. Same market. A $1,000 position.");
await wait(2000);
const sizeInput2 = page.locator('input[aria-label="Your position size in USD"]');
await sizeInput2.fill("1000");
await page.getByRole("button", { name: /re-run/i }).click();
await page.waitForLoadState("networkidle");
await wait(1500);
await noCaption();
await caption("$1,000 moves it 0.56%. The verdict flips to Thin.");
await wait(3400);

// --- pools and provenance ---
await scrollTo(1150, 1200);
await wait(1500);
await caption("Every pool counted, with the pools left out named.");
await wait(3000);
await scrollTo(99999, 1500);
await wait(1500);
await caption("And the endpoint and read time behind every number.");
await wait(2800);

// --- a token launched hours ago ---
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await wait(800);
const addr2 = page.locator('input[aria-label="Solana token address"]');
await addr2.click();
await addr2.type(TEDDY, { delay: 14 });
const size2 = page.locator('input[aria-label="Position size in USD"]');
await size2.fill("10000");
await wait(500);
await caption("A token launched a few hours ago. $10,000 position.");
await wait(1600);
await page.getByRole("button", { name: /check exit/i }).click();
await page.waitForLoadState("networkidle");
await wait(1800);
await noCaption();
await wait(900);
const bodyText = await page.innerText("body");
const teddyOk = !/could not answer|not a Solana token/i.test(bodyText);
await caption(teddyOk ? "One pool, under $30K of depth. Selling would move it about 69%." : "New tokens often have no usable pool at all.");
await wait(3400);
await scrollTo(520, 1100);
await wait(2800);
await noCaption();

// --- how it works ---
await page.goto("http://localhost:3000/how", { waitUntil: "networkidle" });
await wait(700);
await caption("The formula is on the page, not in a black box.");
await wait(3000);
await scrollTo(700, 1200);
await wait(2400);
await caption("Constant-product depth, summed across pools, inverted for your size.");
await wait(3200);

// --- the API ---
await page.goto(`http://localhost:3000/api/exit?address=${BONK}&size=250000`, { waitUntil: "networkidle" });
await wait(900);
await caption("The same answer as JSON, for anything that wants to build on it.");
await wait(3200);

// --- end card ---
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
await wait(3600);

await context.close();
await browser.close();
const files = await fs.readdir(OUT);
console.log("video files:", files.filter((f) => f.endsWith(".webm")));
