"use client";

import {useEffect,useMemo,useState} from "react";
import {XAxis,YAxis,Tooltip,ResponsiveContainer,AreaChart,Area,LineChart,Line,Legend,CartesianGrid} from "recharts";
import {NumericInput} from "@/components/numeric-input";
import {subtractUtcMonths} from "@/lib/dates";
import {formatCompactINR,formatINR} from "@/lib/format";
import {projectFromHistoricalNav} from "@/lib/projections";
import type {ProjectionKey} from "@/lib/projections";
import type {CategoryAverage} from "@/lib/types";
import {estimateMutualFundTax,resolveMutualFundTaxProfile} from "@/lib/tax";
import type {MutualFundTaxEstimate} from "@/lib/tax";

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
  const [categoryAverage,setCategoryAverage]=useState<CategoryAverage|null>(null);
  const [categoryAverageStatus,setCategoryAverageStatus]=useState<"loading"|"ready"|"unavailable"|"error">("loading");
  const [categoryAverageMessage,setCategoryAverageMessage]=useState("");
  const [marginalTaxRate,setMarginalTaxRate]=useState(30);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      setLoading(true);setError("");setCategoryAverage(null);setCategoryAverageStatus("loading");setCategoryAverageMessage("");
      fetch(`/api/mutual-funds/${schemeCode}`,{signal:controller.signal}).then(async response=>{
        const fundData=await response.json();
        if(controller.signal.aborted)return;
        if(!response.ok)throw new Error(fundData.error||"Unable to load mutual fund details");
        if(typeof fundData.schemeName!=="string"||!Array.isArray(fundData.observations))throw new Error("The fund provider returned incomplete data");
        setFund(fundData as FundData);
        setHistory(fundData.observations as Observation[]);
        const categoryPath:Record<string,string>={SMALL:"small",MID:"mid",LARGE:"large",FLEXI:"flexi","NIFTY 50":"nifty"};
        const category=typeof fundData.category==="string"?categoryPath[fundData.category]:undefined;
        if(!category){
          setCategoryAverageStatus("unavailable");
          setCategoryAverageMessage("A category average is unavailable for this scheme classification.");
          return;
        }
        void fetch(`/api/mutual-funds?category=${category}`,{signal:controller.signal}).then(async categoryResponse=>{
          const categoryData=await categoryResponse.json();
          if(controller.signal.aborted)return;
          if(!categoryResponse.ok)throw new Error(categoryData.error||"Unable to load the category average");
          const average=categoryData.categoryAverage;
          if(average&&typeof average.annualizedReturn==="number"&&Number.isFinite(average.annualizedReturn)&&Number.isInteger(average.lookbackYears)&&average.lookbackYears>0&&Number.isInteger(average.fundCount)&&average.fundCount>=3&&Array.isArray(average.monthlyReturns)&&average.monthlyReturns.length>=36&&average.monthlyReturns.every((value:unknown)=>typeof value==="number"&&Number.isFinite(value)&&value>0)){
            setCategoryAverage(average as CategoryAverage);
            setCategoryAverageStatus("ready");
          }else{
            setCategoryAverageStatus("unavailable");
            setCategoryAverageMessage("The category sample does not contain enough shared NAV history to build an average graph.");
          }
        }).catch(categoryError=>{
          if(!controller.signal.aborted){
            setCategoryAverageStatus("error");
            setCategoryAverageMessage(categoryError instanceof Error?categoryError.message:"Unable to load the category average");
          }
        });
      }).catch(error=>{
        if(!controller.signal.aborted)setError(error instanceof Error?error.message:"Unable to load mutual fund details");
      }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    },0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[schemeCode,loadAttempt]);
  const filtered=useMemo(()=>{if(!history.length)return[];const months=range==="1M"?1:range==="3M"?3:range==="6M"?6:range==="1Y"?12:range==="3Y"?36:range==="5Y"?60:range==="10Y"?120:0;if(!months)return history;const cutoff=subtractUtcMonths(new Date(history.at(-1)!.date),months);return history.filter(o=>new Date(o.date)>=cutoff);},[history,range]);
  const historyChartData=useMemo(()=>{
    const maxPoints=600;
    if(filtered.length<=maxPoints)return filtered;
    return Array.from({length:maxPoints},(_,index)=>filtered[Math.round(index*(filtered.length-1)/(maxPoints-1))]);
  },[filtered]);
  const projection=useMemo(()=>projectFromHistoricalNav(history,amount,years,investmentType,categoryAverage),[history,amount,years,investmentType,categoryAverage]);
  const taxProfile=useMemo(()=>fund?resolveMutualFundTaxProfile(fund.schemeName):null,[fund]);
  const scenarioTaxes=useMemo(()=>{
    if(!projection||!taxProfile||taxProfile.kind==="review")return new Map<ProjectionKey,MutualFundTaxEstimate>();
    const finalProjection=projection.points.at(-1);
    const taxes=new Map<ProjectionKey,MutualFundTaxEstimate>();
    projection.scenarios.forEach(scenario=>{
      const estimate=estimateMutualFundTax(
        projection.invested,
        finalProjection?.[scenario.key]??0,
        projection.taxLots[scenario.key]??[],
        taxProfile,
        marginalTaxRate
      );
      if(estimate)taxes.set(scenario.key,estimate);
    });
    return taxes;
  },[projection,taxProfile,marginalTaxRate]);
  if(loading)return <main className="shell fund-page"><div className="card loading-card" role="status">Loading fund history…</div></main>;
  if(error)return <main className="shell fund-page"><div className="card error-card" role="alert"><p>{error}</p><button className="btn" onClick={()=>{setLoading(true);setLoadAttempt(attempt=>attempt+1);}}>Try again</button></div></main>;
  if(!fund)return <main className="shell fund-page"><div className="card error-card" role="alert">Fund details are unavailable.</div></main>;
  const f=fund;
  const navAgeDays=f.navAgeDays;
  const staleNav=navAgeDays!==null&&navAgeDays>7;
  const navAgeUnknown=f.navDate!==null&&navAgeDays===null;
  const scenarios=projection?.scenarios??[];
  const invested=projection?.invested??0;
  const finalProjection=projection?.points.at(-1);
  return <main className="shell fund-page">
    <div className="fund-header"><div><div className="muted" style={{fontSize:13}}>SCHEME {schemeCode}</div><h1 className="fund-title">{f.schemeName}</h1><span className="muted">{f.amc||"AMC unavailable"} · {f.category||"Category unavailable"}</span></div><div className="card latest-nav"><div className="muted" style={{fontSize:12}}>Latest NAV · {f.navDate||"Date unavailable"}</div><strong style={{fontSize:24}}>₹{typeof f.latestNav==="number"?f.latestNav.toFixed(4):"N/A"}</strong>{(staleNav||navAgeUnknown)&&<div className="stale-data" role="status">{staleNav?`Data may be stale · ${navAgeDays} days old`:"NAV date could not be verified"}</div>}</div></div>
    <section className="card chart-card">
      <div className="chart-heading"><h2 style={{margin:0}}>Historical NAV</h2><div className="chart-range-tabs" role="group" aria-label="Historical NAV range">{["1M","3M","6M","1Y","3Y","5Y","10Y","ALL"].map(r=><button key={r} className={range===r?"btn btn-primary":"btn"} aria-pressed={range===r} onClick={()=>setRange(r)}>{r}</button>)}</div></div>
      {historyChartData.length>0?<div className="chart-frame nav-chart-frame"><ResponsiveContainer width="100%" height="100%"><AreaChart data={historyChartData} margin={{top:8,right:12,left:8,bottom:0}}><defs><linearGradient id="nav" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--accent)" stopOpacity={.22}/><stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3"/><XAxis dataKey="date" stroke="#737a70" tickFormatter={v=>String(v).slice(0,7)} minTickGap={32}/><YAxis stroke="#737a70" domain={["auto","auto"]} width={64}/><Tooltip labelFormatter={v=>String(v)} formatter={v=>[Number(v).toFixed(4),"NAV"]} position={{x:8,y:8}} allowEscapeViewBox={{x:false,y:false}} wrapperStyle={{maxWidth:"min(220px, calc(100vw - 32px))",pointerEvents:"none"}} contentStyle={{maxWidth:"min(220px, calc(100vw - 32px))",backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:6,whiteSpace:"normal",overflowWrap:"anywhere"}} itemStyle={{color:"var(--text)",whiteSpace:"normal",overflowWrap:"anywhere"}}/><Area type="monotone" dataKey="nav" stroke="var(--accent)" fill="url(#nav)" dot={false}/></AreaChart></ResponsiveContainer></div>:<p className="muted empty-state">No NAV observations are available for this range.</p>}
    </section>
    <section className="cagr-grid">{[["1Y",f.oneYear],["3Y",f.threeYear],["5Y",f.fiveYear],["10Y",f.tenYear]].map(([label,value])=><div className="card cagr-card" key={String(label)}><div className="muted" style={{fontSize:12}}>{label} CAGR</div><strong style={{fontSize:20}}>{typeof value==="number"?`${value.toFixed(2)}%`:"N/A"}</strong></div>)}</section>
    <section className="card scenario-card">
      <h2 style={{marginTop:0}}>Estimated future value</h2>
      <p className="muted" style={{fontSize:13}}>{projection?.coversRequestedHistory?"Minimum reduces this fund’s annualized return by 40% (at least 2 percentage points), while base replays its monthly NAV pattern. The category case replays the sampled category’s average monthly NAV changes, scaled to its mean 5-year CAGR.":projection?"When the fund’s NAV history is shorter than the selected period, fund-specific returns are not extrapolated. Minimum and category cases replay the sampled category’s average monthly NAV changes, with minimum scaled 40% below its mean 5-year CAGR.":history.length<2?"At least two valid NAV observations are needed for a fund projection.":categoryAverageStatus==="loading"?"This fund’s NAV history does not cover the selected period; the category average is loading.":"This fund’s NAV history does not cover the selected period and a category average is unavailable, so no projection is shown."} These are illustrations, not forecasts.</p>
      {categoryAverage&&<p className="muted" style={{fontSize:12}}>{f.category} category average: {categoryAverage.annualizedReturn.toFixed(2)}% annualized across {categoryAverage.fundCount} sampled funds; its graph uses {categoryAverage.monthlyReturns.length} months of shared NAV history, repeating that pattern only when needed to fill the projection period.</p>}
      {categoryAverageStatus==="loading"&&<p className="muted" role="status" style={{fontSize:12}}>Loading the category’s 5-year average…</p>}
      {(categoryAverageStatus==="unavailable"||categoryAverageStatus==="error")&&<p className="muted" role="status" style={{fontSize:12}}>{categoryAverageMessage} {projection?.coversRequestedHistory?"Fund-based cases remain available.":"Projections are withheld because the fund history does not cover this period."}</p>}
      <div className="projection-tax-settings">
        <div className="tax-profile">
          <strong>{taxProfile?.label||"Tax profile unavailable"}</strong>
          <span className="muted">{taxProfile?.note||"The scheme name is not available for automatic classification."}</span>
          {taxProfile?.kind==="review"&&<span className="tax-review" role="status">No after-tax projection is shown until holdings and statutory classification are verified.</span>}
          {taxProfile?.idcw&&<span className="muted">IDCW payouts are taxed at your slab rate and are excluded from NAV-only projections.</span>}
        </div>
        {taxProfile&&taxProfile.kind!=="review"&&(taxProfile.kind==="specified-debt"||taxProfile.kind==="other-non-equity")&&<label className="sim-input" htmlFor="projection-tax-rate"><span className="muted" style={{fontSize:12}}>Assumed marginal tax rate (%)</span><NumericInput id="projection-tax-rate" label="Assumed marginal tax rate" value={marginalTaxRate} min={0} max={42} onChange={setMarginalTaxRate}/></label>}
        <p className="muted">Tax is inferred from this scheme name, not selected manually. Equity estimates apply 20% short-term tax and 12.5% long-term tax above the ₹1.25 lakh annual exemption. Qualifying other-fund long-term gains use 12.5%; specified debt-fund gains use your assumed slab rate. Estimates include 4% cess and transaction charges.</p>
      </div>
      <div className="sim-controls">
        <div className="sim-type-toggle" role="group" aria-label="Investment type"><button className={investmentType==="SIP"?"btn btn-primary":"btn"} aria-pressed={investmentType==="SIP"} onClick={()=>setInvestmentType("SIP")}>SIP</button><button className={investmentType==="Lumpsum"?"btn btn-primary":"btn"} aria-pressed={investmentType==="Lumpsum"} onClick={()=>setInvestmentType("Lumpsum")}>Lumpsum</button></div>
        <label className="sim-input"><span className="muted" style={{fontSize:12}}>Amount</span><NumericInput id="projection-amount" label="Projection amount" value={amount} min={500} max={100000000} onChange={setAmount}/></label>
        <label className="sim-input"><span className="muted" style={{fontSize:12}}>Duration (years)</span><NumericInput id="projection-years" label="Projection duration in years" value={years} min={1} max={40} integer onChange={setYears}/></label>
      </div>
      {(staleNav||navAgeUnknown)&&<p className="stale-data" role="note">{staleNav?`The latest NAV is ${navAgeDays} days old; verify current fund data before using these scenarios.`:"The latest NAV date could not be verified; check the source data before using these scenarios."}</p>}
      {projection&&<p className="muted" style={{fontSize:12}}>{projection.coversRequestedHistory?`Fund history covers the selected ${years}-year period (${projection.historyStart} to ${projection.historyEnd}); the base case follows its monthly NAV movements. Fund reference return: ${projection.referenceRate.toFixed(2)}% annualized.`:`Only ${projection.historyYears.toFixed(1)} years of fund history are available (${projection.historyStart} to ${projection.historyEnd}), shorter than the selected ${years}-year period. Fund returns are not extrapolated; category projections replay the sampled monthly NAV pattern, repeating it to fill the period.`}</p>}
      {!projection
        ?<p className="muted">{history.length<2?"Scenarios are unavailable because this fund needs at least two valid NAV observations.":categoryAverageStatus==="loading"?"Category-based scenarios will appear when the category average finishes loading.":"The fund history does not cover this period and no usable category average is available, so projections are withheld."}</p>
        :scenarios.length===0
        ?<p className="muted">Scenarios are unavailable because this fund needs at least two valid NAV observations.</p>
        :<>
          <div className="scenario-grid">{scenarios.map(({key,label,rate})=>{
            const tax=scenarioTaxes.get(key);
            return <div className="scenario-result" key={key}><div className="muted" style={{fontSize:12}}>{label}</div><strong className="scenario-result-value">{formatINR(tax?.afterTaxValue??finalProjection?.[key]??0)}</strong><span className="muted scenario-rate">{tax?"After estimated tax & charges":"Gross value · tax classification needs review"} · gross {formatINR(finalProjection?.[key]??0)}</span><span className="muted scenario-rate">{tax?`Tax & charges ${formatINR(tax.totalTax+tax.stampDuty+tax.stt)} · `:""}Assumed rate {rate.toFixed(2)}% · Invested {formatINR(invested)}</span></div>;
          })}</div>
          <div style={{marginTop:24}}>
            <div className="chart-heading" style={{marginBottom:8}}>
              <strong>Gross projected value (before tax)</strong>
              <span className="muted" style={{fontSize:12}}>{categoryAverage?"Category line replays the sampled category’s average monthly NAV pattern.":"Fund-based cases replay monthly NAV movements."}</span>
            </div>
            <div className="chart-frame" style={{height:300}}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={projection?.points??[]}>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3"/>
                  <XAxis dataKey="year" type="number" domain={[0,years]} tickCount={Math.min(6,years+1)} stroke="#737a70" tickFormatter={value=>value===0?"Now":`Year ${Math.round(Number(value))}`}/>
                  <YAxis stroke="#737a70" domain={[0,"auto"]} tickFormatter={formatCompactINR} width={82}/>
                  <Tooltip labelFormatter={value=>`Year ${Number(value).toFixed(1)}`} formatter={(value,name)=>[formatINR(Number(value)),String(name)]} position={{x:8,y:32}} allowEscapeViewBox={{x:false,y:false}} wrapperStyle={{maxWidth:"min(220px, calc(100vw - 32px))",pointerEvents:"none"}} contentStyle={{maxWidth:"min(220px, calc(100vw - 32px))",backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:6,whiteSpace:"normal",overflowWrap:"anywhere",fontSize:13}} itemStyle={{color:"var(--text)",fontSize:12,whiteSpace:"normal",overflowWrap:"anywhere"}}/>
                  <Legend/>
                  <Line type="linear" dataKey="invested" name="Total invested" stroke="#92998e" strokeWidth={2} dot={false}/>
                  {scenarios.map(scenario=><Line key={scenario.key} type="linear" dataKey={scenario.key} name={scenario.label} stroke={scenario.key==="minimum"?"#728073":scenario.key==="base"?"var(--accent)":"#b58b3d"} strokeWidth={scenario.key==="base"?2.5:2} dot={false}/>)}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>}
    </section>
  </main>;
}
