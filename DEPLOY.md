# Deploy

The app is a stock Next.js 15 app with one server-only environment variable. No database, no
storage, no cron.

## Vercel (the path this was built for)

1. Import the repo at <https://vercel.com/new>. Framework is detected as Next.js; leave the
   build settings alone.
2. **Environment variable, the only one that matters:**
   - `CG_API_KEY` = a Coingecko Demo key. Mark it for Production, Preview and Development.
   - It is read on the server only. Never add a `NEXT_PUBLIC_` prefix to it.
3. Deploy, then check three things on the live URL:
   - `/` loads and the example buttons are visible.
   - `/t/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263?size=1000` shows a verdict, a pools
     table and a provenance line with a timestamp from the last minute.
   - `/api/exit?address=nope` returns a 400 with `invalid_address`, and
     `/api/exit?address=DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263` returns 200.
4. If the verdict page shows "No Coingecko API key is configured", the variable did not reach
   the deployment; fix it in Settings > Environment Variables and redeploy.

## Anywhere else

Any host that runs `npm install && npm run build && npm start` on Node 20+ works: Render,
Railway, Fly, a VPS. Set `CG_API_KEY` in the environment. The app keeps a 60 second in-process
cache, so run one instance unless you move the cache to a shared store first.

## What to watch

- The free Demo plan allows 100 calls a minute and 10,000 a month. Each verdict page costs
  three calls, and the cache absorbs repeats. If traffic ever outgrows that, the fix is a
  shared cache (Redis) plus a paid key, not more instances.
- Rate limiting is reported to the user as "Coingecko is rate-limiting us", never as an empty
  page, so a spike degrades honestly.
