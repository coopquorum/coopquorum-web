import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import Link from "next/link";
import { WalletButton } from "@/components/WalletButton";
import { TreasuryProvider } from "@/lib/treasury-context";
import { WalletProvider } from "@/lib/wallet";
import messages from "@/messages/en.json";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-atkinson",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: messages.app.name,
  description: messages.app.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf6ee" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1611" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${atkinson.variable} ${fraunces.variable}`}>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only rounded bg-field px-4 py-2 font-bold text-on-field focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10"
        >
          {messages.nav.skip}
        </a>
        <TreasuryProvider>
          <WalletProvider>
            <header className="border-b border-furrow/40">
              <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 md:px-6">
                <Link href="/" className="figures flex min-h-11 items-center text-h2 font-semibold text-soil">
                  {messages.app.name}
                </Link>
                <nav aria-label={messages.nav.menu} className="order-last w-full md:order-none md:w-auto">
                  <ul className="flex gap-4">
                    <li>
                      <Link href="/proposals" className="flex min-h-11 items-center underline-offset-4 hover:underline">
                        {messages.nav.proposals}
                      </Link>
                    </li>
                    <li>
                      <Link href="/members" className="flex min-h-11 items-center underline-offset-4 hover:underline">
                        {messages.nav.members}
                      </Link>
                    </li>
                    <li>
                      <Link href="/onboarding" className="flex min-h-11 items-center underline-offset-4 hover:underline">
                        {messages.nav.onboarding}
                      </Link>
                    </li>
                  </ul>
                </nav>
                <WalletButton />
              </div>
            </header>
            <main id="main" className="mx-auto max-w-3xl scroll-mt-4 px-4 py-8 md:px-6">{children}</main>
          </WalletProvider>
        </TreasuryProvider>
      </body>
    </html>
  );
}
