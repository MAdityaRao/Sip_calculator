import Link from "next/link";

export default function Home(){
  const cards=[
    ["SMALL CAP","Small-cap strategies","/mutual-funds?category=small"],["MID CAP","Mid-cap strategies","/mutual-funds?category=mid"],
    ["LARGE CAP","Large-cap strategies","/mutual-funds?category=large"],["FLEXI CAP","Flexible allocation","/mutual-funds?category=flexi"],
    ["NIFTY 50","Index fund research","/mutual-funds?category=nifty"]
  ];
  return <main className="shell home-page">
    <section className="home-hero-grid">
      <div className="card home-hero">
        <div><div className="accent" style={{fontSize:13,fontWeight:700,letterSpacing:".08em"}}>INVESTMENT INTELLIGENCE</div><h1>Make decisions with real evidence.</h1><p className="muted">Research Indian mutual funds, backtest NAV-based investments, compare risk and returns, and calculate clear scenarios.</p></div>
        <div className="home-actions"><Link className="btn btn-primary" href="/mutual-funds">Explore funds</Link><Link className="btn" href="/calculators">Open calculators</Link></div>
      </div>
      <div className="card market-card">
        <h2 style={{marginTop:0}}>Research tools</h2><div className="muted" style={{fontSize:13}}>Data and calculations</div>
        <div className="market-list">{[["MFAPI","Mutual-fund NAV source","External"],["Calculators","Instant local results","Ready"],["Historical data","NAV-based backtests","External"]].map(([a,b,c])=><div className="market-row" key={a}><div><strong>{a}</strong><div className="muted" style={{fontSize:12}}>{b}</div></div><span className={c==="Ready"?"positive":"muted"} style={{fontSize:12}}>{c}</span></div>)}</div>
      </div>
    </section>
    <section style={{marginTop:34}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"end",marginBottom:14}}><div><div className="muted" style={{fontSize:13}}>ADVANCED GUIDE</div><h2 style={{margin:"6px 0"}}>Mutual fund categories</h2></div><Link className="muted" href="/mutual-funds">View all →</Link></div>
      <div className="home-category-grid">{cards.map(([title,desc,href])=><Link key={title} className="card category-card" href={href}><strong>{title}</strong><span className="muted" style={{fontSize:13,marginTop:"auto"}}>{desc}</span></Link>)}</div>
    </section>
  </main>;
}
