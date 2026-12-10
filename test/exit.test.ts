import { describe, expect, it } from "vitest";
import { bandFor, buildExitModel, capacityForDepth, impactForSize, tokenPriceInPool } from "../lib/exit";
import { loadFixture, fixtureNames } from "../lib/fixtures";
import type { Pool } from "../lib/types";

const pool = (over: Partial<Pool> = {}): Pool => ({
  id: "solana_pool1",
  address: "pool1",
  name: "TEST / USDC",
  dex: "raydium",
  baseTokenAddress: "TOKEN",
  quoteTokenAddress: "USDC",
  baseTokenPriceUsd: 1,
  quoteTokenPriceUsd: 1,
  reserveInUsd: 100_000,
  volume24hUsd: 10_000,
  createdAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
  ...over,
});

describe("capacityForDepth", () => {
  it("matches the closed form at 5% impact", () => {
    expect(capacityForDepth(1_000, 0.05)).toBeCloseTo(25.978, 3);
  });
  it("matches the closed form at 2% impact", () => {
    expect(capacityForDepth(1_000, 0.02)).toBeCloseTo(10.1525, 4);
  });
  it("really does move the price by the stated impact in a constant-product pool", () => {
    const tokens = 1_000_000;
    const quote = 1_000_000;
    const price = quote / tokens;
    const depthUsd = quote; // one side of a 50/50 pool
    for (const impact of [0.01, 0.02, 0.05, 0.1]) {
      const capacityUsd = capacityForDepth(depthUsd, impact);
      const soldTokens = capacityUsd / price;
      const newPrice = price * (tokens / (tokens + soldTokens)) ** 2;
      expect(1 - newPrice / price).toBeCloseTo(impact, 9);
    }
  });
  it("is linear in depth", () => {
    expect(capacityForDepth(2_000, 0.05)).toBeCloseTo(2 * capacityForDepth(1_000, 0.05), 6);
  });
  it("returns 0 for zero, negative and non-finite depth", () => {
    expect(capacityForDepth(0, 0.05)).toBe(0);
    expect(capacityForDepth(-5, 0.05)).toBe(0);
    expect(capacityForDepth(Number.NaN, 0.05)).toBe(0);
  });
  it("returns 0 for out-of-range impact", () => {
    expect(capacityForDepth(1_000, 0)).toBe(0);
    expect(capacityForDepth(1_000, 1)).toBe(0);
  });
});

describe("impactForSize", () => {
  it("inverts capacityForDepth", () => {
    const depth = 500_000;
    for (const impact of [0.01, 0.02, 0.05, 0.1]) {
      const capacity = capacityForDepth(depth, impact);
      expect(impactForSize(depth, capacity)).toBeCloseTo(impact, 9);
    }
  });
  it("is small for a size far below depth", () => {
    expect(impactForSize(1_000_000, 1_000)).toBeLessThan(0.002);
  });
  it("is total when there is no depth", () => {
    expect(impactForSize(0, 1_000)).toBe(1);
  });
  it("is zero for a zero size", () => {
    expect(impactForSize(1_000_000, 0)).toBe(0);
  });
});

describe("bandFor", () => {
  it("is EXITABLE at exactly 10x", () => {
    expect(bandFor(10_000, 1_000)).toBe("EXITABLE");
  });
  it("is THIN just under 10x", () => {
    expect(bandFor(9_999, 1_000)).toBe("THIN");
  });
  it("is THIN at exactly 1x", () => {
    expect(bandFor(1_000, 1_000)).toBe("THIN");
  });
  it("is TRAP just under 1x", () => {
    expect(bandFor(999, 1_000)).toBe("TRAP");
  });
  it("is TRAP for a non-positive position", () => {
    expect(bandFor(10_000, 0)).toBe("TRAP");
  });
});

describe("tokenPriceInPool", () => {
  it("reads the base side", () => {
    expect(tokenPriceInPool(pool({ baseTokenPriceUsd: 2.5 }), "TOKEN")).toBe(2.5);
  });
  it("reads the quote side", () => {
    expect(tokenPriceInPool(pool({ quoteTokenPriceUsd: 0.4 }), "USDC")).toBe(0.4);
  });
  it("returns null when the token is not in the pool", () => {
    expect(tokenPriceInPool(pool(), "OTHER")).toBeNull();
  });
});

describe("buildExitModel edge cases", () => {
  it("TRAPs a token with no pools", () => {
    const m = buildExitModel("TOKEN", [], { positionUsd: 1_000 });
    expect(m.band).toBe("TRAP");
    expect(m.capacity5pctUsd).toBe(0);
    expect(m.reasons[0]).toMatch(/no pool/i);
  });

  it("TRAPs a token whose pools are all dust", () => {
    const m = buildExitModel("TOKEN", [pool({ reserveInUsd: 200 })], { positionUsd: 1_000 });
    expect(m.band).toBe("TRAP");
    expect(m.excludedPools).toBe(1);
  });

  it("counts a pool where the token is the quote side", () => {
    const m = buildExitModel("USDC", [pool({ reserveInUsd: 1_000_000 })], { positionUsd: 1_000 });
    expect(m.poolCount).toBe(1);
    expect(m.band).toBe("EXITABLE");
  });

  it("adds capacity across pools", () => {
    const one = buildExitModel("TOKEN", [pool({ reserveInUsd: 100_000 })], { positionUsd: 1_000 });
    const two = buildExitModel(
      "TOKEN",
      [pool({ id: "a", address: "a", reserveInUsd: 100_000 }), pool({ id: "b", address: "b", reserveInUsd: 100_000 })],
      { positionUsd: 1_000 },
    );
    expect(two.capacity5pctUsd).toBeCloseTo(2 * one.capacity5pctUsd, 6);
  });

  it("flags a single-pool market", () => {
    const m = buildExitModel(
      "TOKEN",
      [pool({ id: "a", address: "a", reserveInUsd: 900_000 }), pool({ id: "b", address: "b", reserveInUsd: 1_000 })],
      { positionUsd: 1_000 },
    );
    expect(m.topPoolShare).toBeGreaterThan(0.9);
    expect(m.reasons.join(" ")).toMatch(/one pool/i);
  });

  it("flags pools that disagree on price", () => {
    const m = buildExitModel(
      "TOKEN",
      [
        pool({ id: "a", address: "a", reserveInUsd: 500_000, baseTokenPriceUsd: 1 }),
        pool({ id: "b", address: "b", reserveInUsd: 500_000, baseTokenPriceUsd: 1.5 }),
      ],
      { positionUsd: 1_000 },
    );
    expect(m.priceSpread).toBeCloseTo(1.5, 6);
    expect(m.reasons.join(" ")).toMatch(/disagree/i);
  });

  it("flags a market younger than two days", () => {
    const m = buildExitModel("TOKEN", [pool({ reserveInUsd: 500_000, createdAt: new Date().toISOString() })], {
      positionUsd: 1_000,
    });
    expect(m.oldestPoolDays).toBeLessThan(2);
    expect(m.reasons.join(" ")).toMatch(/two days/i);
  });
});

describe("real captured fixtures", () => {
  const names = fixtureNames();
  it("captured a useful set of tokens", () => {
    expect(names.length).toBeGreaterThanOrEqual(8);
  });

  for (const name of fixtureNames()) {
    it(`computes a stable verdict for ${name}`, () => {
      const snap = loadFixture(name);
      const m = buildExitModel(snap.info.address, snap.pools, { positionUsd: 1_000 });
      expect(["EXITABLE", "THIN", "TRAP"]).toContain(m.band);
      expect(m.capacity5pctUsd).toBeGreaterThanOrEqual(0);
      expect(m.liquidityUsd).toBeGreaterThanOrEqual(0);
      expect(m.capacity2pctUsd).toBeLessThanOrEqual(m.capacity5pctUsd);
      expect(m.impactForPosition).toBeGreaterThanOrEqual(0);
      expect(m.impactForPosition).toBeLessThanOrEqual(1);
      // every counted pool must actually contain the token
      for (const c of m.pools) {
        expect([c.pool.baseTokenAddress, c.pool.quoteTokenAddress]).toContain(snap.info.address);
      }
    });
  }
});
