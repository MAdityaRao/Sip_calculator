import Link from "next/link";

export function Navbar() {
  return (
    <header className="site-header">
      <nav className="shell site-nav" aria-label="Main navigation">
        <Link href="/" className="site-brand">
          <span className="brand-mark" aria-hidden="true">I</span>
          InvestScope
        </Link>
        <div className="nav-links">
          <Link href="/">Home</Link>
          <Link href="/calculators">Calculators</Link>
          <Link href="/mutual-funds">Mutual Funds</Link>
          <Link href="/guide">Investment Guide</Link>
        </div>
      </nav>
    </header>
  );
}
