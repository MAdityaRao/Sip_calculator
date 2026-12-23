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
          <p className="muted">In the historical SIP simulator, each monthly installment uses that month’s last available NAV observation. The calculator models SIP contributions at the start of each month; the final value uses the latest available NAV.</p>
        </section>
        <section className="card guide-card">
          <h2>How the tax estimate works</h2>
          <p className="muted">For equity-oriented funds (generally at least 65% in domestic equity), each SIP instalment is treated as a separate holding: units held for 12 months or less use the 20% short-term rate; units held longer use the 12.5% long-term rate, with the ₹1.25 lakh annual exemption applied once. A 4% health and education cess is added. The equity estimate assumes no other Section 112A gains have used that exemption.</p>
          <p className="muted">For debt and other non-equity funds, the calculator uses the marginal rate you enter for all gains. This is a conservative simplification: tax treatment depends on the fund, acquisition date, holding period and applicable law, and some debt-fund gains are taxed at slab rates regardless of holding period. Surcharge, loss set-offs and personal tax circumstances are not modelled.</p>
          <p className="muted">These are estimates, not tax advice. Check current rules and your fund’s classification with the <a className="text-link" href="https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1" target="_blank" rel="noreferrer">Income Tax Department</a> before redeeming.</p>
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
