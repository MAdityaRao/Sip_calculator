export const metadata={title:"Investment Guide - InvestScope"};
export default function Page() {
  return (
    <main className="shell guide-page">
      <header className="page-intro">
        <div className="eyebrow">A little context goes a long way</div>
        <h1>How to read the numbers</h1>
        <p className="muted">A quick guide to what these pages calculate, what the data can tell you, and what it leaves out.</p>
      </header>
      <div className="guide-grid">
        <section className="card guide-card">
          <h2>What the fund rankings show</h2>
          <p className="muted">Rankings use a limited sample of eligible schemes from the MFAPI directory, so they are not a complete list of the market. Where available, schemes are filtered to Direct Growth plans and compared using their 3-year, 5-year and 1-year returns. A missing return period is left out of that scheme’s score.</p>
          <p className="muted">A return is shown only when enough NAV history is available. We don’t currently show volatility, drawdown or assets under management because we don’t have a verified source for those figures.</p>
        </section>
        <section className="card guide-card">
          <h2>How returns are calculated</h2>
          <p className="muted">CAGR describes the annualized change between two NAV observations. We use the observation closest to the requested start date:</p>
          <code className="formula">(Ending NAV / Starting NAV)^(1 / Years) - 1</code>
          <p className="muted">In the historical SIP simulator, each monthly installment uses that month’s last available NAV observation. The final value uses the latest available NAV.</p>
        </section>
        <section className="card guide-card">
          <h2>Returns aren’t the whole story</h2>
          <p className="muted">A stronger past return doesn’t mean a fund took less risk, or that it will do as well again. Check the NAV date, compare funds within a suitable category, and think about whether the investment horizon fits your needs.</p>
        </section>
        <section className="card guide-card">
          <h2>Use this as a starting point</h2>
          <p className="muted">InvestScope is for educational research and historical calculations, not personalized or regulated investment advice. Mutual fund investments are subject to market risk. Read the scheme documents and verify details with official sources before investing.</p>
        </section>
      </div>
    </main>
  );
}
