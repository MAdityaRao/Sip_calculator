import Link from "next/link";

export default function Home() {
  const categories = [
    ["SMALL CAP", "Smaller listed companies", "/mutual-funds?category=small"],
    ["MID CAP", "Mid-sized companies", "/mutual-funds?category=mid"],
    ["LARGE CAP", "Larger, established companies", "/mutual-funds?category=large"],
    ["FLEXI CAP", "Invests across market sizes", "/mutual-funds?category=flexi"],
    ["NIFTY 50", "Funds linked to the Nifty 50", "/mutual-funds?category=nifty"],
  ];

  return (
    <main className="shell home-page">
      <section className="home-hero-grid">
        <div className="card home-hero">
          <div>
            <div className="eyebrow accent">Tools for Indian mutual fund investors</div>
            <h1>The details matter.</h1>
            <p className="muted">Compare a fund’s available NAV history and try a few investment amounts. Use the numbers to ask better questions—not to predict what comes next.</p>
          </div>
          <div className="home-actions">
            <Link className="btn btn-primary" href="/mutual-funds">Browse mutual funds</Link>
            <Link className="btn" href="/calculators">Try the calculators</Link>
          </div>
        </div>
        <aside className="card market-card">
          <div className="eyebrow">What’s on this desk</div>
          <h2 className="market-title">Where would you like to start?</h2>
          <p className="muted market-intro">Choose a task. You can go deeper when you’re ready.</p>
          <div className="market-list">
            <Link className="market-row" href="/mutual-funds"><span><strong>Fund explorer</strong><span className="muted">Find schemes and compare available returns</span></span><span className="market-arrow" aria-hidden="true">↗</span></Link>
            <Link className="market-row" href="/calculators"><span><strong>Calculators</strong><span className="muted">Model SIP, lump-sum and target amounts</span></span><span className="market-arrow" aria-hidden="true">↗</span></Link>
            <Link className="market-row" href="/mutual-funds?mode=nav#fund-search"><span><strong>NAV history</strong><span className="muted">Find a scheme to inspect its historical NAV</span></span><span className="market-arrow" aria-hidden="true">↗</span></Link>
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
