import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "InvestScope - Indian Investment Intelligence",
  description: "Mutual fund research and investment calculators.",
  icons: { icon: "/investscope-mark.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full" data-scroll-behavior="smooth">
      <body className="min-h-full">
        <Navbar />
        {children}
        <footer className="site-footer">
          <div className="shell footer-content">
            <p>Educational research only. Mutual fund investments are subject to market risk; historical performance is not a guarantee of future returns.</p>
            <p>Verify NAV dates and scheme information with official sources before making investment decisions.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
