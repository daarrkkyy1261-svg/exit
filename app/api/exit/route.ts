import { NextResponse } from "next/server";
import { cached } from "../../../lib/cache";
import { fetchSnapshot } from "../../../lib/coingecko";
import { buildExitModel } from "../../../lib/exit";
import { isSolanaAddress, parseSize } from "../../../lib/examples";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const address = (searchParams.get("address") ?? "").trim();
  const size = parseSize(searchParams.get("size") ?? undefined);

  if (!isSolanaAddress(address)) {
    return NextResponse.json(
      { error: "invalid_address", message: "That is not a Solana token address. They are 32 to 44 base58 characters." },
      { status: 400 },
    );
  }

  const result = await cached(`snapshot:${address}`, 60_000, () => fetchSnapshot(address));
  if (result.kind === "unavailable") {
    const status =
      result.reason === "not_found" ? 404 : result.reason === "rate_limited" ? 429 : result.reason === "no_key" ? 503 : 502;
    return NextResponse.json({ error: result.reason, message: result.message }, { status });
  }

  const model = buildExitModel(address, result.snapshot.pools, { positionUsd: size });
  return NextResponse.json({
    model,
    provenance: {
      source: "Coingecko Onchain API",
      network: "solana",
      endpoints: [
        `/onchain/networks/solana/tokens/${address}/info`,
        `/onchain/networks/solana/tokens/${address}/pools?page=1`,
      ],
      readAt: result.snapshot.capturedAt,
      positionUsd: size,
    },
  });
}
