import Link from "next/link";

export default function Home() {
  const categories = [
    ["SMALL CAP", "Smaller companies, higher swings", "/mutual-funds?category=small"],
    ["MID CAP", "A middle ground in company size", "/mutual-funds?category=mid"],
    ["LARGE CAP", "Established, larger companies", "/mutual-funds?category=large"],
    ["FLEXI CAP", "Managers can move across company sizes", "/mutual-funds?category=flexi"],
    ["NIFTY 50", "Funds tracking India's leading index", "/mutual-funds?category=nifty"],
  ];

  return (
    <main className="shell home-page">
      <section className="home-hero-grid">
        <div className="card home-hero">
          <div>
            <div className="eyebrow accent">A practical research desk for Indian mutual funds</div>
            <h1>Know what you’re investing in.</h1>
            <p className="muted">Look up funds, explore their NAV history, and see how a few different investment assumptions change the numbers. No return is guaranteed, and past performance is only one part of the picture.</p>
          </div>
          <div className="home-actions">
            <Link className="btn btn-primary" href="/mutual-funds">Browse mutual funds</Link>
            <Link className="btn" href="/calculators">Try the calculators</Link>
          </div>
        </div>
        <aside className="card market-card">
          <div className="eyebrow">What’s on this desk</div>
          <h2 className="market-title">Useful numbers, with context.</h2>
          <p className="muted market-intro">Each tool answers a different question. Start with the one you have.</p>
          <div className="market-list">
            <div className="market-row"><div><strong>Fund explorer</strong><div className="muted">Find schemes and compare available returns</div></div><span className="market-arrow" aria-hidden="true">↗</span></div>
            <div className="market-row"><div><strong>Calculators</strong><div className="muted">Model SIP, lump-sum and target amounts</div></div><span className="market-arrow" aria-hidden="true">↗</span></div>
            <div className="market-row"><div><strong>NAV history</strong><div className="muted">See what historical prices can—and can’t—tell you</div></div><span className="market-arrow" aria-hidden="true">↗</span></div>
          </div>
        </aside>
      </section>
      <section className="home-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">Explore by category</div>
            <h2>Start with the kind of fund you’re curious about.</h2>
          </div>
          <Link className="text-link" href="/mutual-funds">See all funds <span aria-hidden="true">→</span></Link>
        </div>
        <p className="muted home-section-note">Categories describe broad investment styles, not a recommendation. The funds shown are a sample of available data.</p>
        <div className="home-category-grid">
          {categories.map(([title, description, href], index) => (
            <Link key={title} className="card category-card" href={href}>
              <span className="category-index">0{index + 1}</span>
              <strong>{title}</strong>
              <span className="muted category-description">{description}</span>
              <span className="category-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="home-note">
        <span className="home-note-mark" aria-hidden="true">i</span>
        <p><strong>A note on the numbers.</strong> Return history can help you ask better questions, but it can’t predict what comes next. Check the NAV date, read the scheme documents, and consider risk alongside returns.</p>
        <Link className="text-link" href="/guide">How we calculate returns <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  );
}
