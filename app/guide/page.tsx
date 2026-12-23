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
          <p className="muted">These calculator assumptions reflect the FY 2026–27 rules supplied for this estimate. Choose a scheme and its tax profile is inferred from its name; there is no manual tax-category selector. Scheme names are only a clue, not proof of statutory classification. Hybrid, multi-asset and otherwise ambiguous schemes are marked for factsheet review, and no after-tax value is shown until their classification is known.</p>
          <p className="muted">For equity-oriented funds, each SIP instalment has its own holding period: gains on units held 12 months or less use the 20% short-term rate; gains on units held longer use the 12.5% long-term rate. The ₹1.25 lakh annual exemption is applied once to estimated long-term gains. Equity-oriented status depends on statutory domestic-equity exposure, which should be confirmed from the latest factsheet.</p>
          <p className="muted">Specified debt funds purchased on or after 1 April 2023 are modelled at the assumed marginal slab rate regardless of holding period. For other non-equity funds, short-term gains use the assumed slab rate and qualifying long-term gains use 12.5%; the estimate assumes a 24-month threshold for unlisted funds and 12 months for listed ETFs. Hybrid and international/gold fund treatment depends on statutory classification and purchase date, so verify these assumptions before relying on an estimate.</p>
          <p className="muted">The estimate adds 4% health and education cess, 0.005% purchase stamp duty and 0.001% redemption STT for equity funds. Tax applies to gains, not the invested principal. IDCW/dividend payouts are taxed at your slab rate but are excluded from NAV-only projections because the fund directory does not provide your payout amounts. A switch between schemes is generally treated as a taxable redemption.</p>
          <p className="muted">These are estimates, not tax advice. Surcharge, the effect of other gains/losses and personal circumstances are not fully modelled. Check current rules and your fund’s classification with the <a className="text-link" href="https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1" target="_blank" rel="noreferrer">Income Tax Department</a> and a qualified tax professional before redeeming.</p>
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
