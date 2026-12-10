"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SizeForm({ address, size }: { address: string; size: number }) {
  const router = useRouter();
  const [value, setValue] = useState(String(size));

  return (
    <form
      className="searchbar"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const n = Math.max(1, Math.round(Number(value) || size));
        router.push(`/t/${encodeURIComponent(address)}?size=${n}`);
      }}
    >
      <input
        className="size mono"
        type="number"
        min={0}
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Your position size in USD"
      />
      <button type="submit">Re-run for this size</button>
    </form>
  );
}
