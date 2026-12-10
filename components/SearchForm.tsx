"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type Example = { label: string; address: string };

export function SearchForm({ examples, initialAddress = "", initialSize = 1000 }: { examples: Example[]; initialAddress?: string; initialSize?: number }) {
  const router = useRouter();
  const [address, setAddress] = useState(initialAddress);
  const [size, setSize] = useState(String(initialSize));
  const [pending, setPending] = useState(false);

  function go(target: string) {
    const clean = target.trim();
    if (!clean) return;
    const n = Number(size);
    const q = Number.isFinite(n) && n > 0 ? `?size=${Math.round(n)}` : "";
    setPending(true);
    router.push(`/t/${encodeURIComponent(clean)}${q}`);
  }

  return (
    <div>
      <form
        className="searchbar"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          go(address);
        }}
      >
        <input
          className="grow"
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Solana token address, e.g. DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
          spellCheck={false}
          aria-label="Solana token address"
        />
        <input
          className="size mono"
          type="number"
          min={0}
          step="any"
          value={size}
          onChange={(e) => setSize(e.target.value)}
          aria-label="Position size in USD"
          title="Position size in USD"
        />
        <button type="submit" disabled={pending || address.trim().length === 0}>
          {pending ? "Reading..." : "Check exit"}
        </button>
      </form>
      <div className="chips">
        {examples.map((ex) => (
          <button
            type="button"
            key={ex.address}
            className="chip"
            onClick={() => {
              setAddress(ex.address);
              go(ex.address);
            }}
          >
            {ex.label}
          </button>
        ))}
      </div>
      <p className="hint">The second box is the size you hold, in dollars. Every verdict is computed for that size.</p>
    </div>
  );
}
