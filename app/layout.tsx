import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Exit - can you actually get out of this token?",
  description:
    "Pick a Solana token and a position size. Exit reads live Coingecko liquidity data and tells you whether you could sell without moving the price.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <div className="shell">
          <header className="topbar">
            <Link href="/" className="brand">
              <span className="dot" />
              Exit
            </Link>
            <nav className="nav">
              <Link href="/how">How it works</Link>
              <a href="https://docs.coingecko.com/" target="_blank" rel="noreferrer">
                Coingecko API
              </a>
            </nav>
          </header>
          {children}
          <footer>
            <span>Exit reads Coingecko Onchain data on Solana. Not investment advice.</span>
            <span className="mono">Every number shows its source and the time it was read.</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
