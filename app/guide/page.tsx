export const metadata={title:"Investment Guide - InvestScope"};
export default function Page(){
 return <main className="shell guide-page">
 <div className="muted" style={{fontSize:13}}>METHODLOGY & RISK</div><h1 style={{margin:"8px 0 18px"}}>Investment guide</h1>
 <div className="guide-grid">
  <section className="card guide-card"><h2>Mutual fund ranking</h2><p className="muted">Rankings use a limited sample of eligible schemes from the MFAPI directory. They are not exhaustive market rankings. Eligible schemes are filtered to Direct Growth plans where available, then scored using available 3-year, 5-year, and 1-year returns. Missing periods are excluded from a fund’s weighted score.</p><p className="muted">Minimum history requirements are applied before a period-specific CAGR is shown. Volatility, drawdown, and AUM remain unavailable until a verified source supplies the required observations or fund metadata.</p></section>
  <section className="card guide-card"><h2>Return calculations</h2><p className="muted">CAGR is calculated from the NAV nearest the required historical date:</p><code style={{display:"block",padding:12,border:"1px solid #293137",borderRadius:8,color:"#35c28b",overflowWrap:"anywhere"}}>(Ending NAV / Starting NAV)^(1 / Years) - 1</code><p className="muted">For the investment simulator, one SIP installment is purchased at the last available NAV observation in each month, up to 12 installments per year. The final value uses the latest NAV.</p></section>
  <section className="card guide-card"><h2>Risk interpretation</h2><p className="muted">Past NAV performance may not repeat. Higher short-term returns do not imply lower risk or a guaranteed outcome. Compare data availability, category exposure, investment horizon, and expense ratios supplied by verified sources.</p></section>
  <section className="card guide-card"><h2>Important disclaimer</h2><p className="muted">Mutual fund investments are subject to market risks. InvestScope provides educational research and historical calculations, not personalized regulated investment advice. Read scheme documents and verify data with official sources before investing.</p></section>
 </div>
 </main>;
}
