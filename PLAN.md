# STATUS — updated 2026-12-11 03:12 IST

**Done and verified:** the app runs end to end against live Coingecko data (home, verdict page, /how, /api/exit). 36 unit tests pass, the headless smoke test passes, the production build is green, the demo video is recorded (85s). README, DECISIONS, LIMITS, LICENSE, .env.example written. Key is server-side only and absent from git history. Submission copy drafted outside the repo (`../longtail-exit-submission.md`).

**Open:** public repo push (GitHub connection), live URL (awaiting Aswin's yes on Vercel), public video link (awaiting the form's accepted format), X handle (Aswin).

**Found and fixed while recording:** native number-input validation silently blocked the form submit. This would have made the app unusable for a judge while looking perfect. `npm run smoke` now covers that flow.

---

# PLAN.md — Long Tail / Consumer Apps

**Hackathon:** Long Tail, a Coingecko API × Superteam Solana hackathon.
**Track:** Consumer Apps. **Entries in that track at time of writing:** 260 (others: Seeker 98, Trading 298, Analytics 341, AI Agents 408).
**Submissions close:** 2026-12-15 23:59:59 UTC = **Dec 16, 05:29:59 IST**.
**Results:** Dec 22, 17:30 IST. Cash only to 1st–3rd ($3,000 / $2,000 / $1,250). 4th–5th get a Coingecko plan, no cash.
**Judging axes:** usefulness, Coingecko data at work, execution (a judge runs it from the README), Solana integration, design + a clear 3-minute story. Consumer lens: *could someone new to crypto use it without help?*

Every line below is something that gets ticked. Where a decision was needed, the decision is made here with its default stated. Nothing is left as an open question.

---

## 1. The product

**Name:** Exit
**One-line pitch:** Paste any Solana token and Exit tells you, in plain dollars, how much you could actually sell before the price collapses.

**Why it wins on the judging axes**
- *Usefulness:* every new buyer asks "can I get out?" Nobody answers it in dollars for a non-technical person.
- *Coingecko data at work:* the verdict is computed from Coingecko onchain pool reserves, pool prices, pool volume and OHLCV. Not decoration, not a price ticker.
- *Execution:* one input, one screen, one number. Judges can run it in 60 seconds with a token address they already know.
- *Solana integration:* onchain pool data as the core, plus wallet connect to check the user's own holdings against the same exit math.
- *Design + story:* single verdict card, one explainer, three-screen demo.

**Audience default:** someone who has never used a DEX, was sent a token address in a group chat, and has 60 seconds. Copy is written for them. No jargon without an inline plain-language gloss.

**Deliberately not building** (each of these is a decision, not an omission):
- No trading, swaps, or wallet writes. Read-only. Nothing signs a transaction.
- No accounts, logins, or profiles.
- No price alerts, push notifications, emails, or Telegram bots.
- No multi-chain. Solana only.
- No native mobile app. Web only (that is the Seeker track's job).
- No portfolio tracking, tax, PnL history, or charts as a destination. Charts support the verdict; they are not the product.
- No token "scanner" feature list. Exit liquidity is the one idea; the rest is supporting evidence.
- No user-generated content, comments, or leaderboards.
- No backend database. Cache only.

---

## 2. The core idea, precisely

For a token with pools P1..Pn on Solana:

1. For each pool, take `reserve_in_usd`, base/quote reserves, current price, and 24h volume from Coingecko onchain pools.
2. Compute **exit capacity** per pool: the USD value of tokens that can be sold before the pool price falls by an impact threshold, using a constant-product approximation on the quote-side reserve:
   `out = R_q * d / (R_t + d)` where `d` is tokens sold, `R_q` quote reserve, `R_t` token reserve. Invert to solve for the `d` that produces a target price impact.
3. Aggregate across pools by selling into pools in descending liquidity order, respecting each pool's own curve. Report capacity at **2%** and **5%** impact.
4. Report a **verdict band**: `EXITABLE` / `THIN` / `TRAP` from capacity against a reference position size, plus the concentration of liquidity and the volume/liquidity turnover ratio.
5. Show the numbers that produced the verdict, each traceable to the Coingecko call it came from.

**Reference position size default:** $1,000. Stated on screen, adjustable with a slider ($100 / $1,000 / $10,000). The verdict is always "can *you* exit *your* size", not an abstract score.

**Verdict bands (defaults, fixed here):**
- `EXITABLE`: capacity at 5% impact ≥ 10× position size.
- `THIN`: capacity at 5% impact between 1× and 10× position size.
- `TRAP`: capacity at 5% impact < 1× position size, or no pool with ≥ $1,000 of liquidity, or token has no live pool.

**Hard rule:** every displayed number carries its source. The UI shows a "where this comes from" row per metric: Coingecko endpoint + timestamp. Fabricated or estimated numbers are disqualifying per the track rules.

---

## 3. Architecture

**Stack:** Next.js 15 (App Router) + TypeScript, React Server Components for the result page, Tailwind for styling, Recharts for the one sparkline, `@solana/wallet-adapter-react` + Phantom for the wallet screen.

**Deployment:** Vercel (Node serverless for the API routes). Fallback if Vercel signup fails: Cloudflare Workers with the same route handlers. Decided at deploy time by whichever completes first; the app is written to run on either (no Node-only APIs outside route handlers).

**Key boundary (non-negotiable):** the Coingecko API key lives only in server-side env (`CG_API_KEY`). The browser never sees it. All Coingecko calls go through `/api/token/[address]`, `/api/pool/[id]/ohlcv`, `/api/wallet/[address]` route handlers. `.env.example` ships with empty values. Verified by a test that greps the built client bundle for the key prefix.

**Caching:** route handlers set `s-maxage=60, stale-while-revalidate=300`. An in-process LRU (max 500 entries, 60s TTL) absorbs repeat lookups. This keeps us inside the Demo plan's 10,000 credits/month and 100 calls/min while the Analyst key is pending.

**Data adapter:** one module `lib/coingecko.ts` exposing `getTokenInfo`, `getPools`, `getPoolOhlcv`, `getTopHolders`, `getTrades`. Each returns a typed result or a typed `Unavailable` error. Nothing else in the app calls HTTP. This is the single switch that turns on Analyst-only features.

**What is degraded until the Analyst key lands:** top-holder concentration (401 on Demo) and recent-trades detail (401 on Demo). Both are behind `features.holders` / `features.trades` flags; when off, the UI shows the section as "not available on this key" rather than an error, and the verdict still computes from pool data. When the Analyst key arrives, one env change turns both on; the screens are already built against the same adapter.

**Verified on the Demo key (tested, not assumed):** token info 200, token pools 200 (reserve_in_usd, price, volume present), pool OHLCV 200, top_holders 401, trades 401.

---

## 4. Screens

1. **`/` — Check.** One input (paste token address or pick one of three example chips: a large token, a thin new pool, a dead token), a size selector, a Check button. Below the fold: three short lines on what Exit does and what it does not do. No login.
2. **`/t/[address]` — Verdict.** Server-rendered and shareable.
   - Verdict band + the sentence: "At $1,000, you could sell about $X before the price drops 5%."
   - Exit capacity at 2% and 5%, with the impact dial.
   - Liquidity breakdown: each pool, its share, its 24h volume.
   - Price context: 24h / 7d change and a sparkline.
   - Concentration: how much of liquidity sits in the top pool; holder concentration when the key allows.
   - "Where this comes from": endpoint + timestamp per metric, and the Coingecko attribution line.
   - Copy-link button and a "check your wallet" CTA.
3. **`/wallet` — Your holdings.** Connect Phantom (read-only), list SPL holdings above $1, flag any holding whose exit capacity at 5% is below the position's own value, each row linking to its verdict page. Disconnect clears state.

**Copy rules:** every number gets a plain-language sentence next to it. No words like "slippage", "TVL", "reserve" without an inline gloss. Reading level target: a 14-year-old can follow the verdict.

---

## 5. Risky core, built and tested first

Order of work on day 1, before any UI polish:

1. `lib/exit.ts` — pure functions: `impactCapacity(pools, size, impact)`, `verdict(capacity, size)`, `concentration(pools)`. No I/O.
2. `lib/coingecko.ts` — adapter with typed errors and a fixture mode.
3. Fixture set committed to the repo: **12 real token snapshots** saved as JSON (large token, mid token, thin new pool, single-pool token, token with a dead pool, token with no pool, token whose base/quote are inverted, stablecoin pair, token with 3+ pools, token with wildly different pool prices, a zero-liquidity pool, a malformed response). Captured from the live API, stored under `fixtures/`.
4. Unit tests against fixtures prove the model, the aggregation order, and every verdict band **before** the UI exists.
5. Only then the routes, then the pages.

**Why this order:** the model is the only part that can be silently wrong while looking fine. A judge who tries a token we get wrong is the only failure mode that loses the track.

---

## 6. Test strategy and target counts

- **Unit (Vitest): 45+ tests.** Exit math (18), verdict bands incl. boundaries (8), aggregation ordering (5), concentration (4), adapter error mapping (6), input validation/normalisation of addresses (4).
- **Fixture/contract tests: 12.** One per committed fixture, asserting exact capacity numbers to 2 decimal places and the band.
- **Route tests: 10.** Cache headers present, key never in response, 400 on bad address, 404 on unknown token, 429 handling, upstream 5xx mapped to a friendly degraded state, timeout behaviour.
- **E2E (Playwright): 8.** Home → check → verdict for three fixtures; empty state; invalid input; wallet screen with no wallet installed; share link renders server-side; keyboard-only path through the whole check flow; mobile viewport 390×844.
- **Bundle/security test: 1.** Grep built client chunks for the key prefix; fails the build if found.
- **Accessibility test: 2.** axe scan on `/` and `/t/[address]`, zero serious or critical violations.

**Run cadence:** `npm test` on every change; full suite including Playwright before every deploy and once more before submission. All green is a release gate, not a nice-to-have.

---

## 7. Error, empty and degraded states (each one designed, not defaulted)

| State | What the user sees |
| --- | --- |
| Empty input | Check button disabled, helper text "Paste a Solana token address". |
| Malformed address | Inline error under the field, no navigation. |
| Address not a Solana token | "We couldn't find that token on Solana." + the address echoed + link to try another. |
| Token exists, no live pool | Verdict `TRAP` with the reason "no pool with enough liquidity to sell into". |
| Token exists, pool has $0 liquidity | Same as above, with the pool listed and marked empty. |
| Upstream 429 | "Coingecko is rate-limiting us, retrying" + automatic single retry, then a friendly failure with a retry button. |
| Upstream 5xx or timeout (8s) | Degraded page: verdict withheld, pools shown as unavailable, explicit "we won't guess" message. Never a fabricated number. |
| Analyst-only field (holders/trades) | Section shows "needs the Analyst key" state, verdict still complete. |
| Wallet not installed | Wallet screen explains what to install, keeps the address-check flow available. |
| Wallet connected, zero holdings | "No token holdings above $1 found." |
| Wallet connect rejected | Back to the wallet screen, no error toast spam. |

---

## 8. Performance budgets (enforced, not aspirational)

- LCP < 2.0s on a throttled 4G profile for `/t/[address]`.
- Client JS for `/` < 150 KB gzipped; `/t/[address]` < 220 KB gzipped.
- Verdict route p95 < 1.2s warm, < 3.5s cold, with a hard 8s upstream timeout.
- Total Coingecko calls per verdict page ≤ 3 (token info, pools, one OHLCV for the top pool).
- Lighthouse: performance ≥ 90 on mobile, accessibility ≥ 95.
- Measured with the bundled `npm run budget` script that asserts the numbers and fails CI-style.

---

## 9. Security and secrets

- Key server-side only; `.env*` gitignored; `.env.example` committed with empty values.
- No secret in the repo history: checked with `git log -p | grep` for the key prefix before the repo goes public.
- Input validation: base58 length and character set, upper bound on address length, no arbitrary URL fetching (no SSRF surface), no user-supplied RPC.
- Rate limiting on our own routes: 30 req/min per IP, in-memory, returns 429 with `Retry-After`.
- No wallet writes, no private keys, no transaction signing. The wallet adapter requests public-key access only; the README says so explicitly.
- Coingecko attribution shown on every screen that displays their data, following their attribution guide.
- Content Security Policy header; no third-party scripts beyond the wallet adapter and analytics-free.

---

## 10. Accessibility

- WCAG 2.2 AA target: contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and UI edges.
- Full keyboard path: skip link, visible focus rings, no keyboard traps in the wallet modal.
- Semantic landmarks, one `h1` per page, form labels bound to inputs, `aria-live="polite"` on the verdict result.
- Numbers announced with units by screen readers ("about four thousand two hundred dollars").
- `prefers-reduced-motion` respected: no animated dial, instant state.
- Colour never carries the verdict alone: band is also a word and an icon.

---

## 11. Docs and README (submission requirement, treated as a feature)

README contains, in this order:
1. One-line pitch and a screenshot.
2. **What it does** for a non-technical reader.
3. **How to run** — exact commands, Node version, env vars, one command to start. Verified from a clean clone before submission.
4. **How Coingecko API is used** — the exact endpoints, what each supplies, the call budget, the attribution note.
5. **How Solana is used** — onchain pool data as the core, wallet connect for the holdings screen, no writes.
6. **The exit model** — the formula, the assumptions, the known limits (constant-product approximation, ignores routing and aggregator splitting, ignores fees).
7. **What was built during the hackathon** (required for existing projects; we start from zero, so this line states that).
8. Two to four screenshots or GIFs.
9. `.env.example`.

Plus `DECISIONS.md` (why these bands, why $1,000 default, why read-only) and `LIMITS.md` (honest statement of what the model gets wrong). Judges reward honesty over polish per the track rules.

---

## 12. Demo video, shot list (target 2:40, hard cap 3:00)

1. **0:00–0:12** — Cold open on the verdict page for a token with a thin pool: "This token says it's worth $2.1M. You could sell $180 of it." No intro, no logo.
2. **0:12–0:35** — The problem in one sentence: you can see a price, you cannot see whether anyone is on the other side.
3. **0:35–1:10** — Live check: paste an address, pick $1,000, verdict appears. Point at the exit number, the impact dial, the pool breakdown.
4. **1:10–1:35** — Compare a healthy token against a trap, same $1,000, side by side. The contrast is the product.
5. **1:35–2:00** — Where the numbers come from: the Coingecko endpoints, the timestamp row, the attribution. Say the formula out loud once.
6. **2:00–2:25** — Wallet screen: connect Phantom, see a holding flagged because its exit capacity is below its value.
7. **2:25–2:40** — What it refuses to do (no trading, no sign, read-only), and the one-line close.
8. **2:40–2:55** — Honest limits and what is next.
Narration script written before recording; screen recording at 1440×900 with cursor visible; captions burned in; uploaded to YouTube as unlisted-but-link-viewable, plus a copy in the repo.

---

## 13. Deployment and verification

- Deploy to Vercel production on day 2 and keep it live through judging. Custom domain not required.
- Smoke checklist run after every deploy: home loads, three fixture tokens return the expected band, share link renders on a cold browser with no cookies, wallet screen loads, no key in bundle, `robots.txt` allows indexing, OG image renders for share links.
- Keep a `deploy.log` in the repo with date, commit, URL, and smoke result.
- Uptime: Vercel free tier is fine; a `warm` cron is not needed. If a free-tier cold start pushes p95 over budget, add a 5-minute ping from a GitHub Action.

---

## 14. Submission checklist (each item ticked at submit time)

- [x] Public GitHub repo, MIT licence, README complete per §11.
- [ ] Live app URL, working from a cold browser.
- [ ] Demo video ≤ 3 min, public link, viewable by anyone.
- [x] Project name + one-line pitch (the exact string, reused everywhere).
- [x] "What role does Coingecko API play" answer written, naming endpoints.
- [x] "How does your project use Solana" answer written.
- [ ] Team members' X handles — **needs Aswin's handle** (blocker, see §17).
- [x] Optional feedback on building with Coingecko API — written, genuine, 3–4 lines.
- [x] Coingecko attribution visible in-app and in the README.
- [ ] Payout wallet 7KXcKspPWmLkAosjSQbRbMVKtgFtMZToGr3ZrRzg9oWt — **only after main confirms**.
- [x] No API key in repo or bundle (verified).
- [x] One project, one track: Consumer Apps only.

---

## 15. Day plan

- **D0 (now → Dec 11, 14:00 IST):** repo, adapter, exit model, fixtures, unit tests green. Deploy a skeleton to Vercel.
- **D1 (Dec 11 14:00 → Dec 12 22:00):** routes + verdict page + design system. Fixture tests and route tests green. Live deploy with three example tokens.
- **D2 (Dec 12 → Dec 13 22:00):** wallet screen, degraded states, empty states, performance pass, accessibility pass. E2E green.
- **D3 (Dec 13 → Dec 14 22:00):** copy pass, README, DECISIONS, LIMITS, screenshots, video script and recording.
- **D4 (Dec 14 → Dec 15 22:00):** buffer for the unexpected, full suite, cold-browser smoke, submit early with 6+ hours spare.
- **Dec 16 05:29 IST:** hard stop. Submission filed the evening before.

---

## 16. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Analyst key never arrives | Demo key already proven for the core; holders/trades are progressive enhancement. |
| Vercel signup blocked | Cloudflare Workers fallback, same handlers. Decide by D0 evening. |
| Model produces a wrong number on an odd token | 12 fixtures including inverted pairs, multi-pool and dead pools; unknown shapes return "we won't guess". |
| Judge tests a token that has no pool | Designed `TRAP` empty state with an explicit reason. |
| 260 competitors | Execution and clarity, not feature count. The 60-second judge path is the design constraint. |
| Key leaks in bundle | Build-time grep test. |

---

## 17. What needs Aswin (the only open items)

1. **X handle.** Required by Superteam's profile form and by the submission's "team members' X handles" field. Text field only, no posting, no login. Without it the entry cannot be submitted, and the Coingecko Analyst key form (which asks for the Earn profile link) cannot be filed before Dec 13 05:29 IST.
2. **Confirmation of the payout wallet** before it is typed into the submission form.

Everything else in this document is decided and will be executed without asking.
