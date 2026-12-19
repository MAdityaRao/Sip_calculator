"use client";

import {useEffect,useMemo,useState} from "react";
import {XAxis,YAxis,Tooltip,ResponsiveContainer,AreaChart,Area,LineChart,Line,Legend,CartesianGrid} from "recharts";
import {NumericInput} from "@/components/numeric-input";
import {subtractUtcMonths} from "@/lib/dates";

type Observation={date:string;nav:number};
type FundData={
  schemeName:string;amc:string|null;category:string|null;latestNav:number|null;navDate:string|null;navAgeDays:number|null;
  oneYear:number|null;threeYear:number|null;fiveYear:number|null;tenYear:number|null;
};
export default function FundDetail({schemeCode}:{schemeCode:string}){
  const [fund,setFund]=useState<FundData|null>(null); const [history,setHistory]=useState<Observation[]>([]);
  const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [range,setRange]=useState("3Y");
  const [investmentType,setInvestmentType]=useState<"SIP"|"Lumpsum">("SIP"); const [amount,setAmount]=useState(5000); const [years,setYears]=useState(5);
  const [loadAttempt,setLoadAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      setLoading(true);setError("");
      Promise.all([
        fetch(`/api/mutual-funds/${schemeCode}`,{signal:controller.signal}),
        fetch(`/api/mutual-funds/${schemeCode}/history`,{signal:controller.signal})
      ]).then(async([fundResponse,historyResponse])=>{
        const [fundData,historyData]=await Promise.all([fundResponse.json(),historyResponse.json()]);
        if(controller.signal.aborted)return;
        if(!fundResponse.ok||!historyResponse.ok)throw new Error(fundData.error||historyData.error||"Unable to load mutual fund details");
        if(typeof fundData.schemeName!=="string"||!Array.isArray(historyData.observations))throw new Error("The fund provider returned incomplete data");
        setFund(fundData as FundData);
        setHistory(historyData.observations as Observation[]);
      }).catch(error=>{
        if(!controller.signal.aborted)setError(error instanceof Error?error.message:"Unable to load mutual fund details");
      }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    },0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[schemeCode,loadAttempt]);
  const filtered=useMemo(()=>{if(!history.length)return[];const months=range==="1M"?1:range==="3M"?3:range==="6M"?6:range==="1Y"?12:range==="3Y"?36:range==="5Y"?60:range==="10Y"?120:0;if(!months)return history;const cutoff=subtractUtcMonths(new Date(history.at(-1)!.date),months);return history.filter(o=>new Date(o.date)>=cutoff);},[history,range]);
  const simulation=useMemo(()=>{
    if(!history.length)return null;
    const latest=history.at(-1)!;
    const targetStart=subtractUtcMonths(new Date(latest.date),years*12);
    const start=history.reduce((b,o)=>Math.abs(new Date(o.date).getTime()-targetStart.getTime())<Math.abs(new Date(b.date).getTime()-targetStart.getTime())?o:b,history[0]);
    const growth:{date:string;invested:number;value:number}[]=[];

    if(investmentType==="Lumpsum"){
      const units=amount/start.nav;let value=units*latest.nav;
      const elapsed=(new Date(latest.date).getTime()-new Date(start.date).getTime())/86400000/365.25;
      const cagr=elapsed>0?(Math.pow(value/amount,1/elapsed)-1)*100:0;
      history.filter(o=>new Date(o.date)>=new Date(start.date)).forEach(o=>{value=units*o.nav;growth.push({date:o.date,invested:amount,value});});
      if(growth.at(-1)?.date!==latest.date)growth.push({date:latest.date,invested:amount,value:units*latest.nav});
      return{invested:amount,value:units*latest.nav,profit:units*latest.nav-amount,percent:(units*latest.nav/amount-1)*100,cagr,elapsedYears:elapsed,contributionCount:1,growth};
    }

    const startDate=subtractUtcMonths(new Date(latest.date),years*12);
    let units=0,contributions=0;
    const monthly=new Map<string,Observation>();
    history.filter(o=>new Date(o.date)>=startDate).forEach(o=>{monthly.set(`${new Date(o.date).getUTCFullYear()}-${String(new Date(o.date).getUTCMonth()+1).padStart(2,"0")}`,o);});
    const sortedMonthly=[...monthly.entries()].sort(([a],[b])=>a.localeCompare(b)).slice(-years*12);
    sortedMonthly.forEach(([,observation])=>{
      units+=amount/observation.nav;
      contributions+=amount;
      growth.push({date:observation.date,invested:contributions,value:units*observation.nav});
    });
    const value=units*latest.nav;
    const last=sortedMonthly.at(-1)?.[1];
    if(last&&growth.at(-1)?.date!==latest.date)growth.push({date:latest.date,invested:contributions,value:units*latest.nav});
    const firstPurchase=sortedMonthly[0]?.[1];
    const elapsedYears=firstPurchase?(new Date(latest.date).getTime()-new Date(firstPurchase.date).getTime())/86400000/365.25:0;
    return{invested:contributions,value,profit:value-contributions,percent:contributions?(value/contributions-1)*100:0,cagr:null,elapsedYears,contributionCount:sortedMonthly.length,growth};
  },[history,investmentType,amount,years]);
  if(loading)return <main className="shell fund-page"><div className="card loading-card" role="status">Loading fund history…</div></main>;
  if(error)return <main className="shell fund-page"><div className="card error-card" role="alert"><p>{error}</p><button className="btn" onClick={()=>{setLoading(true);setLoadAttempt(attempt=>attempt+1);}}>Try again</button></div></main>;
  if(!fund)return <main className="shell fund-page"><div className="card error-card" role="alert">Fund details are unavailable.</div></main>;
  const f=fund;
  const rupee=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
  const growthData=simulation?.growth??[];
  const navAgeDays=f.navAgeDays;
  const staleNav=navAgeDays!==null&&navAgeDays>7;
  const navAgeUnknown=f.navDate!==null&&navAgeDays===null;
  const projectedBase=typeof f.threeYear==="number"&&Number.isFinite(f.threeYear)?f.threeYear:typeof f.fiveYear==="number"&&Number.isFinite(f.fiveYear)?f.fiveYear:null;
  return <main className="shell fund-page">
    <div className="fund-header"><div><div className="muted" style={{fontSize:13}}>SCHEME {schemeCode}</div><h1 className="fund-title">{f.schemeName}</h1><span className="muted">{f.amc||"AMC unavailable"} · {f.category||"Category unavailable"}</span></div><div className="card latest-nav"><div className="muted" style={{fontSize:12}}>Latest NAV · {f.navDate||"Date unavailable"}</div><strong style={{fontSize:24}}>₹{typeof f.latestNav==="number"?f.latestNav.toFixed(4):"N/A"}</strong>{(staleNav||navAgeUnknown)&&<div className="stale-data" role="status">{staleNav?`Data may be stale · ${navAgeDays} days old`:"NAV date could not be verified"}</div>}</div></div>
    <section className="card chart-card">
      <div className="chart-heading"><h2 style={{margin:0}}>Historical NAV</h2><div className="chart-range-tabs" role="group" aria-label="Historical NAV range">{["1M","3M","6M","1Y","3Y","5Y","10Y","ALL"].map(r=><button key={r} className={range===r?"btn btn-primary":"btn"} aria-pressed={range===r} onClick={()=>setRange(r)}>{r}</button>)}</div></div>
      {filtered.length>0?<div className="chart-frame nav-chart-frame"><ResponsiveContainer width="100%" height="100%"><AreaChart data={filtered} margin={{top:8,right:12,left:8,bottom:0}}><defs><linearGradient id="nav" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#35c28b" stopOpacity={.28}/><stop offset="95%" stopColor="#35c28b" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#293137" strokeDasharray="3 3"/><XAxis dataKey="date" stroke="#69737a" tickFormatter={v=>String(v).slice(0,7)} minTickGap={32}/><YAxis stroke="#69737a" domain={["auto","auto"]} width={64}/><Tooltip labelFormatter={v=>String(v)} formatter={v=>[Number(v).toFixed(4),"NAV"]} contentStyle={{backgroundColor:"#101316",border:"1px solid #293137",borderRadius:8}} itemStyle={{color:"#f4f6f7"}}/><Area type="monotone" dataKey="nav" stroke="#35c28b" fill="url(#nav)" dot={false}/></AreaChart></ResponsiveContainer></div>:<p className="muted empty-state">No NAV observations are available for this range.</p>}
    </section>
    <section className="cagr-grid">{[["1Y",f.oneYear],["3Y",f.threeYear],["5Y",f.fiveYear],["10Y",f.tenYear]].map(([label,value])=><div className="card cagr-card" key={String(label)}><div className="muted" style={{fontSize:12}}>{label} CAGR</div><strong style={{fontSize:20}}>{typeof value==="number"?`${value.toFixed(2)}%`:"N/A"}</strong></div>)}</section>
    <section className="card simulator-card">
      <h2 style={{marginTop:0}}>Historical investment simulator</h2><p className="muted" style={{fontSize:13}}>Uses actual available NAV observations. Historical backtesting is not a future guarantee.</p>
      <div className="sim-controls">
        <div className="sim-type-toggle" role="group" aria-label="Investment type"><button className={investmentType==="SIP"?"btn btn-primary":"btn"} aria-pressed={investmentType==="SIP"} onClick={()=>setInvestmentType("SIP")}>SIP</button><button className={investmentType==="Lumpsum"?"btn btn-primary":"btn"} aria-pressed={investmentType==="Lumpsum"} onClick={()=>setInvestmentType("Lumpsum")}>Lumpsum</button></div>
        <label className="sim-input"><span className="muted" style={{fontSize:12}}>Amount</span><NumericInput id="simulator-amount" label="Simulation amount" value={amount} min={500} max={100000000} onChange={setAmount}/></label>
        <label className="sim-input"><span className="muted" style={{fontSize:12}}>Duration (years)</span><NumericInput id="simulator-years" label="Simulation duration in years" value={years} min={1} max={40} integer onChange={setYears}/></label>
      </div>
      {simulation&&<div className="sim-metrics">{[["Invested",rupee(simulation.invested)],["Historical value",rupee(simulation.value)],["Absolute profit",rupee(simulation.profit)],["Absolute return",`${simulation.percent.toFixed(2)}%`]].map(([l,v])=><div className="sim-metric" key={l}><div className="muted" style={{fontSize:12}}>{l}</div><strong>{v}</strong></div>)}</div>}
      {simulation&&growthData.length>0&&<p className="muted" style={{fontSize:12,margin:"14px 0 0"}}>
        {investmentType==="SIP"?`${simulation.contributionCount} monthly contributions`:`${simulation.elapsedYears.toFixed(1)} years invested`} · NAV window {growthData[0].date} to {growthData.at(-1)!.date}
        {investmentType==="SIP"&&simulation.contributionCount<years*12?` · Limited by available NAV history (requested ${years} years).`:""}
        {investmentType==="Lumpsum"&&simulation.elapsedYears+0.01<years?` · Only ${simulation.elapsedYears.toFixed(1)} years of history were available for the requested ${years} years.`:""}
      </p>}
      {growthData.length>0&&<div style={{marginTop:22}}>
        <div className="chart-heading" style={{marginBottom:8}}>
          <strong>{investmentType==="SIP"?"SIP growth over selected period":"Lumpsum growth over selected period"}</strong>
          <span className="muted" style={{fontSize:12}}>Historical NAV backtest</span>
        </div>
        <div className="chart-frame" style={{height:300}}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={growthData}>
              <CartesianGrid stroke="#293137" strokeDasharray="3 3"/>
              <XAxis dataKey="date" stroke="#69737a" tickFormatter={v=>String(v).slice(0,7)} minTickGap={32}/>
              <YAxis stroke="#69737a" tickFormatter={v=>v>=10000000?`${(v/10000000).toFixed(1)}Cr`:v>=100000?`${(v/100000).toFixed(1)}L`:String(v)} width={72}/>
              <Tooltip labelFormatter={v=>String(v)} formatter={(v,name)=>[rupee(Number(v)),name==="value"? "Fund value":"Invested amount"]} contentStyle={{backgroundColor:"#101316",border:"1px solid #293137",borderRadius:8}} itemStyle={{color:"#f4f6f7"}}/>
              <Legend/>
              <Line type="monotone" dataKey="invested" name="Invested amount" stroke="#76828a" strokeWidth={2} dot={false}/>
              <Line type="monotone" dataKey="value" name="Fund value" stroke="#35c28b" strokeWidth={2.5} dot={false}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>}
    </section>
    <section className="card scenario-card">
      <h2 style={{marginTop:0}}>Future scenarios</h2>
      <p className="muted" style={{fontSize:13}}>Mathematical scenarios derived from available historical CAGR, not forecasts or guaranteed outcomes.</p>
      {(()=>{
        const base=projectedBase;
        if(base===null)return <p className="muted">Scenarios are unavailable because this fund does not have enough NAV history to calculate a 3-year or 5-year CAGR.</p>;
        const scenarioSpread=Math.max(2,Math.abs(base)*0.4);
        const scenarios=[
          ["Conservative",Math.max(-99,Math.min(100,base-scenarioSpread))],
          ["Base",Math.max(-99,Math.min(100,base))],
          ["Optimistic",Math.max(-99,Math.min(100,base+scenarioSpread))]
        ];
        const projectionData=Array.from({length:years+1},(_,year)=>{
          const row:{year:number;conservative:number;base:number;optimistic:number;invested:number}={year,conservative:0,base:0,optimistic:0,invested:investmentType==="SIP"?amount*12*year:amount};
          scenarios.forEach(([label,rate])=>{
            const r=Number(rate)/100;
            const projected=investmentType==="SIP"
              ?(r===0?amount*12*year:amount*((Math.pow(1+r/12,12*year)-1)/(r/12))*(1+r/12))
              :amount*Math.pow(1+r,year);
            row[label==="Conservative"?"conservative":label==="Optimistic"?"optimistic":"base"]=projected;
          });
          return row;
        });
        const scenarioKey=(label:string)=>label==="Conservative"?"conservative":label==="Optimistic"?"optimistic":"base";
        const finalProjection=projectionData.at(-1)!;
        return <>
          {(staleNav||navAgeUnknown)&&<p className="stale-data" role="note">{staleNav?`These scenarios use historical returns, and the latest NAV is ${navAgeDays} days old.`:"The latest NAV date could not be verified, so check the source data before using these scenarios."}</p>}
          <div className="scenario-grid">{scenarios.map(([label,rate])=>{
            const projected=finalProjection[scenarioKey(String(label))];
            const invested=investmentType==="SIP"?amount*years*12:amount;
            return <div className="scenario-result" key={String(label)}><div className="muted" style={{fontSize:12}}>{label}</div><strong className="scenario-result-value">{rupee(projected)}</strong><span className="muted scenario-rate">Assumed rate {Number(rate).toFixed(2)}% · Invested {rupee(invested)}</span></div>;
          })}</div>
          <div className="chart-frame projection-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projectionData}>
                <CartesianGrid stroke="#293137" strokeDasharray="3 3"/>
                <XAxis dataKey="year" stroke="#69737a" tickFormatter={v=>v===0?"Now":`Year ${v}`}/>
                <YAxis stroke="#69737a" domain={[0,"auto"]} tickFormatter={v=>v>=10000000?`₹${(v/10000000).toFixed(1)}Cr`:v>=100000?`₹${(v/100000).toFixed(1)}L`:v>=1000?`₹${(v/1000).toFixed(0)}k`:`₹${v}`} width={76}/>
                <Tooltip formatter={(v,name)=>[rupee(Number(v)),String(name).replace(/^./,c=>c.toUpperCase())]} contentStyle={{backgroundColor:"#101316",border:"1px solid #293137",borderRadius:8}} itemStyle={{color:"#f4f6f7"}}/>
                <Legend/>
                <Line type="monotone" dataKey="invested" name="Invested" stroke="#76828a" strokeWidth={2} dot={false}/>
                <Line type="monotone" dataKey="conservative" name="Conservative" stroke="#8da4b8" strokeWidth={2} dot={false}/>
                <Line type="monotone" dataKey="base" name="Base" stroke="#35c28b" strokeWidth={2.5} dot={false}/>
                <Line type="monotone" dataKey="optimistic" name="Optimistic" stroke="#d8b85a" strokeWidth={2} dot={false}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>;
      })()}
    </section>
  </main>;
}
