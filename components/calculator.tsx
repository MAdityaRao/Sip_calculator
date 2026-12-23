"use client";

import {useEffect,useMemo,useState} from "react";
import {CartesianGrid,Cell,Legend,Line,LineChart,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {calculateLumpsum,calculateNav,calculateSip,calculateTarget} from "@/lib/calculators";
import {NumericInput} from "@/components/numeric-input";
import {formatCompactINR,formatINR} from "@/lib/format";
import {calculateTaxAdjustedTarget,estimateInvestmentTax,resolveMutualFundTaxProfile} from "@/lib/tax";
import type {InvestmentMode,MutualFundTaxEstimate} from "@/lib/tax";
import {projectFromHistoricalNav} from "@/lib/projections";
import type {InvestmentType} from "@/lib/projections";
import type {CategoryAverage,NavObservation} from "@/lib/types";

type Kind="sip"|"lumpsum"|"target"|"nav";
type SchemeOption={schemeCode:number;schemeName:string;amc:string|null;category:string|null};
const categoryPaths:Record<string,string>={SMALL:"small",MID:"mid",LARGE:"large",FLEXI:"flexi","NIFTY 50":"nifty"};
type CalculatorResult={
  invested:number;
  total:number;
  profit:number;
  yearly:{year:number;invested:number;value:number}[];
  required?:number;
  units?:number;
  tax?:MutualFundTaxEstimate|null;
};

function isSchemeOption(value:unknown):value is SchemeOption{
  return typeof value==="object"&&value!==null&&
    "schemeCode" in value&&typeof value.schemeCode==="number"&&
    "schemeName" in value&&typeof value.schemeName==="string"&&
    "amc" in value&&(typeof value.amc==="string"||value.amc===null)&&
    "category" in value&&(typeof value.category==="string"||value.category===null);
}

function isNavObservation(value:unknown):value is NavObservation{
  return typeof value==="object"&&value!==null&&
    "date" in value&&typeof value.date==="string"&&
    "nav" in value&&typeof value.nav==="number"&&Number.isFinite(value.nav)&&value.nav>0;
}

function isCategoryAverage(value:unknown):value is CategoryAverage{
  return typeof value==="object"&&value!==null&&
    "annualizedReturn" in value&&typeof value.annualizedReturn==="number"&&Number.isFinite(value.annualizedReturn)&&
    "lookbackYears" in value&&typeof value.lookbackYears==="number"&&Number.isInteger(value.lookbackYears)&&value.lookbackYears>0&&
    "fundCount" in value&&typeof value.fundCount==="number"&&Number.isInteger(value.fundCount)&&value.fundCount>=3&&
    "monthlyReturns" in value&&Array.isArray(value.monthlyReturns)&&value.monthlyReturns.length>=36&&
    value.monthlyReturns.every((item:unknown)=>typeof item==="number"&&Number.isFinite(item)&&item>0);
}

function Field({label,value,setValue,min,max,step,suffix="₹"}:{
  label:string;
  value:number;
  setValue:(value:number)=>void;
  min:number;
  max:number;
  step:number;
  suffix?:string;
}){
  const inputId=`calculator-${label.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return (
    <div className="calculator-field">
      <div className="calculator-field-heading">
        <label htmlFor={inputId} className="calculator-field-label">{label}</label>
        <div className="calculator-number-wrap">
          {suffix==="₹"&&<span className="calculator-prefix" aria-hidden="true">₹</span>}
          <NumericInput id={inputId} label={label} value={value} min={min} max={max} integer={step>=1} onChange={setValue}/>
          {suffix!=="₹"&&<span className="calculator-suffix" aria-hidden="true">{suffix}</span>}
        </div>
      </div>
      <input className="range" aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={value} onChange={event=>setValue(Number(event.target.value))}/>
    </div>
  );
}

export function Calculator(){
  const [kind,setKind]=useState<Kind>("sip");
  const [targetMode,setTargetMode]=useState<InvestmentMode>("sip");
  const [amount,setAmount]=useState(5000);
  const [rate,setRate]=useState(12);
  const [years,setYears]=useState(10);
  const [target,setTarget]=useState(1_000_000);
  const [currentNav,setCurrentNav]=useState(100);
  const [expectedNav,setExpectedNav]=useState(120);
  const [marginalTaxRate,setMarginalTaxRate]=useState(30);
  const [schemeSearch,setSchemeSearch]=useState("");
  const [selectedScheme,setSelectedScheme]=useState<SchemeOption|null>(null);
  const [schemeOptions,setSchemeOptions]=useState<SchemeOption[]>([]);
  const [searchLoading,setSearchLoading]=useState(false);
  const [searchError,setSearchError]=useState("");
  const [fundHistory,setFundHistory]=useState<NavObservation[]>([]);
  const [categoryAverage,setCategoryAverage]=useState<CategoryAverage|null>(null);
  const [projectionLoading,setProjectionLoading]=useState(false);
  const [projectionError,setProjectionError]=useState("");
  const taxProfile=useMemo(
    ()=>selectedScheme?resolveMutualFundTaxProfile(selectedScheme.schemeName):null,
    [selectedScheme]
  );

  useEffect(()=>{
    const query=schemeSearch.trim();
    if(query.length<2||selectedScheme?.schemeName===query)return;

    const controller=new AbortController();
    const timer=setTimeout(()=>{
      setSearchLoading(true);
      setSearchError("");
      fetch(`/api/mutual-funds?search=${encodeURIComponent(query)}&page=1&pageSize=10`,{signal:controller.signal})
        .then(async response=>{
          const data=await response.json();
          if(!response.ok)throw new Error(data.error||"Unable to search fund schemes");
          if(!Array.isArray(data.funds))throw new Error("The fund directory returned an invalid response");
          setSchemeOptions(data.funds.filter(isSchemeOption));
        })
        .catch(error=>{
          if(!controller.signal.aborted){
            setSchemeOptions([]);
            setSearchError(error instanceof Error?error.message:"Unable to search fund schemes");
          }
        })
        .finally(()=>{if(!controller.signal.aborted)setSearchLoading(false);});
    },250);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[schemeSearch,selectedScheme]);

  useEffect(()=>{
    if(!selectedScheme)return;
    const controller=new AbortController();
    fetch(`/api/mutual-funds/${selectedScheme.schemeCode}`,{signal:controller.signal})
      .then(async response=>{
        const data=await response.json();
        if(controller.signal.aborted)return;
        if(!response.ok)throw new Error(data.error||"Unable to load fund NAV history");
        if(!Array.isArray(data.observations)||!data.observations.every(isNavObservation)){
          throw new Error("The fund provider returned incomplete NAV history");
        }
        setFundHistory(data.observations);
        const category=typeof data.category==="string"?categoryPaths[data.category]:undefined;
        if(!category){
          setCategoryAverage(null);
          return;
        }
        const categoryResponse=await fetch(`/api/mutual-funds?category=${category}`,{signal:controller.signal});
        const categoryData=await categoryResponse.json();
        if(controller.signal.aborted)return;
        if(!categoryResponse.ok)throw new Error(categoryData.error||"Unable to load category NAV history");
        setCategoryAverage(isCategoryAverage(categoryData.categoryAverage)?categoryData.categoryAverage:null);
      })
      .catch(error=>{
        if(!controller.signal.aborted){
          setProjectionError(error instanceof Error?error.message:"Unable to load fund NAV history");
        }
      })
      .finally(()=>{if(!controller.signal.aborted)setProjectionLoading(false);});
    return ()=>controller.abort();
  },[selectedScheme]);

  const result=useMemo<CalculatorResult>(()=>{
    if(kind==="sip")return calculateSip(amount,rate,years);
    if(kind==="lumpsum")return calculateLumpsum(amount,rate,years);
    if(kind==="target"){
      if(taxProfile&&taxProfile.kind!=="review"){
        return calculateTaxAdjustedTarget(target,rate,years,targetMode,taxProfile,marginalTaxRate);
      }
      const grossTarget=calculateTarget(target,rate,years,targetMode);
      const gross=targetMode==="sip"
        ?calculateSip(grossTarget.required,rate,years)
        :calculateLumpsum(grossTarget.required,rate,years);
      return {...gross,required:grossTarget.required};
    }
    return {...calculateNav(amount,currentNav,expectedNav),yearly:[]};
  },[kind,amount,rate,years,target,targetMode,currentNav,expectedNav,taxProfile,marginalTaxRate]);

  const invested=result.invested;
  const grossTotal=result.total;
  const investmentMode:InvestmentMode=kind==="sip"||(kind==="target"&&targetMode==="sip")?"sip":"lumpsum";
  const periodicAmount=kind==="target"?result.required??0:amount;
  const tax=taxProfile&&taxProfile.kind!=="review"
    ?result.tax??estimateInvestmentTax(
      periodicAmount,
      grossTotal,
      investmentMode,
      years*12,
      kind==="nav"?0:rate,
      taxProfile,
      marginalTaxRate
    )
    :null;
  const projectionMode:InvestmentType=kind==="sip"||(kind==="target"&&targetMode==="sip")?"SIP":"Lumpsum";
  const projectionAmount=kind==="target"?result.required??0:amount;
  const projection=useMemo(
    ()=>selectedScheme?projectFromHistoricalNav(fundHistory,projectionAmount,years,projectionMode,categoryAverage):null,
    [selectedScheme,fundHistory,projectionAmount,years,projectionMode,categoryAverage]
  );
  const pieData=tax
    ?tax.netProfit>=0
      ?[{name:"Invested",value:invested},{name:"Tax & charges",value:tax.totalTax+tax.stampDuty+tax.stt},{name:"Net returns",value:tax.netProfit}].filter(item=>item.value>0)
      :[{name:"Value after tax",value:Math.max(0,tax.afterTaxValue)},{name:"Loss",value:Math.max(0,-tax.netProfit)}].filter(item=>item.value>0)
    :result.profit>=0
      ?[{name:"Invested",value:invested},{name:"Gross returns",value:result.profit}].filter(item=>item.value>0)
      :[{name:"Value",value:Math.max(0,grossTotal)},{name:"Loss",value:Math.max(0,-result.profit)}].filter(item=>item.value>0);

  const reset=()=>{
    setAmount(kind==="sip"?5000:100000);
    setRate(12);
    setYears(10);
    setTarget(1_000_000);
    setCurrentNav(100);
    setExpectedNav(120);
    setMarginalTaxRate(30);
  };
  const selectScheme=(scheme:SchemeOption)=>{
    setSelectedScheme(scheme);
    setSchemeSearch(scheme.schemeName);
    setSchemeOptions([]);
    setSearchLoading(false);
    setSearchError("");
    setFundHistory([]);
    setCategoryAverage(null);
    setProjectionLoading(true);
    setProjectionError("");
  };
  const changeSchemeSearch=(value:string)=>{
    setSchemeSearch(value);
    setSelectedScheme(null);
    setSchemeOptions([]);
    setSearchLoading(false);
    setSearchError("");
    setFundHistory([]);
    setCategoryAverage(null);
    setProjectionLoading(false);
    setProjectionError("");
  };

  return (
    <main className="shell calculator-page">
      <header className="page-intro">
        <div className="eyebrow">Plan with a few clear assumptions</div>
        <h1>Investment calculators</h1>
        <p className="muted">Try different amounts, time periods and return assumptions. These are mathematical illustrations—not forecasts or promises.</p>
      </header>
      <div className="calculator-tabs" role="group" aria-label="Calculator type">
        {(["sip","lumpsum","target","nav"] as Kind[]).map(item=><button key={item} className={kind===item?"btn btn-primary":"btn"} aria-pressed={kind===item} onClick={()=>setKind(item)}>{item==="nav"?"NAV":item[0].toUpperCase()+item.slice(1)}</button>)}
      </div>
      {kind==="target"&&<div className="target-tabs" role="group" aria-label="Target contribution type"><button className={targetMode==="sip"?"btn btn-primary":"btn"} aria-pressed={targetMode==="sip"} onClick={()=>setTargetMode("sip")}>SIP</button><button className={targetMode==="lumpsum"?"btn btn-primary":"btn"} aria-pressed={targetMode==="lumpsum"} onClick={()=>setTargetMode("lumpsum")}>Lumpsum</button></div>}
      <div className="calculator-layout">
        <section className="card calculator-panel">
          {kind==="target"
            ?<><Field label={taxProfile&&taxProfile.kind!=="review"?"Target amount after tax":"Gross target amount"} value={target} setValue={setTarget} min={1000} max={100_000_000} step={1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>
            :kind==="nav"
            ?<><Field label="Investment amount" value={amount} setValue={setAmount} min={1000} max={10_000_000} step={1000}/><Field label="Current NAV" value={currentNav} setValue={setCurrentNav} min={.01} max={100_000} step={.01}/><Field label="Expected NAV" value={expectedNav} setValue={setExpectedNav} min={.01} max={100_000} step={.01}/><Field label="Holding period" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>
            :<><Field label={kind==="sip"?"Monthly investment":"Initial investment"} value={amount} setValue={setAmount} min={kind==="sip"?500:1000} max={kind==="sip"?100_000:10_000_000} step={kind==="sip"?500:1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>}
          <div className="tax-settings">
            <label className="tax-select-field" htmlFor="tax-fund-search">
              <span>Choose a mutual fund to estimate tax automatically</span>
              <input id="tax-fund-search" className="input" type="search" autoComplete="off" value={schemeSearch} onChange={event=>changeSchemeSearch(event.target.value)} placeholder="Search fund or AMC name"/>
            </label>
            {schemeSearch.trim().length<2&&!selectedScheme&&<p className="tax-note">Search at least two characters. Tax treatment is inferred from the selected scheme; no tax category is manually chosen.</p>}
            {searchLoading&&<p className="tax-note" role="status">Searching fund schemes…</p>}
            {searchError&&<p className="tax-search-error" role="alert">{searchError}</p>}
            {schemeOptions.length>0&&<div className="scheme-option-list" role="listbox" aria-label="Matching fund schemes">
              {schemeOptions.map(scheme=><button key={scheme.schemeCode} type="button" role="option" aria-selected="false" className="scheme-option" onClick={()=>selectScheme(scheme)}>
                <strong>{scheme.schemeName}</strong><span>{scheme.amc||"AMC unavailable"} · {scheme.category||"Category unavailable"}</span>
              </button>)}
            </div>}
            {schemeSearch.trim().length>=2&&!searchLoading&&!searchError&&schemeOptions.length===0&&!selectedScheme&&<p className="tax-note">No matching schemes found. Try a shorter search.</p>}
            {selectedScheme&&taxProfile&&<div className="tax-profile">
              <strong>{taxProfile.label}</strong>
              <span className="tax-note">{selectedScheme.schemeName}</span>
              {taxProfile.note&&<span className="tax-note">{taxProfile.note}</span>}
              {taxProfile.kind==="review"&&<span className="tax-review" role="status">A tax-adjusted return is withheld until this scheme’s factsheet confirms its statutory classification.</span>}
              {taxProfile.kind!=="review"&&(taxProfile.kind==="specified-debt"||taxProfile.kind==="other-non-equity")&&<Field label="Assumed marginal tax rate" value={marginalTaxRate} setValue={setMarginalTaxRate} min={0} max={42} step={.1} suffix="%"/>}
              {taxProfile.idcw&&<span className="tax-note">IDCW payouts are taxed at your slab rate. Payouts are not included in NAV-only return estimates because the directory does not provide your distribution amounts.</span>}
            </div>}
            <p className="tax-note">Estimates include 4% cess, 0.005% purchase stamp duty and, for equity funds, 0.001% redemption STT. They apply tax to realized gains—not to the invested principal.</p>
          </div>
          <button className="btn reset-button" onClick={reset}>Reset to defaults</button>
        </section>
        <section className="card calculator-panel chart-panel">
          {kind==="target"&&<div className="calculator-highlight"><span className="muted">{targetMode==="sip"?(tax?"Required monthly SIP to reach target after tax":"Required monthly SIP for gross target"):(tax?"Required lumpsum to reach target after tax":"Required lumpsum for gross target")}</span><strong>{formatINR(result.required??0)}</strong></div>}
          {kind==="nav"&&<div className="calculator-highlight"><span className="muted">Units purchased</span><strong>{(result.units??0).toLocaleString("en-IN",{maximumFractionDigits:3})}</strong></div>}
          <div className="chart-frame calculator-pie-frame">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius="54%" outerRadius="76%" paddingAngle={2}>
                  {pieData.map((item,index)=><Cell key={item.name} fill={item.name==="Loss"?"#b44438":item.name==="Tax & charges"?"#d4a852":index===0?"#92998e":"var(--accent)"}/>)}
                </Pie>
                <Tooltip
                  formatter={value=>formatINR(Number(value))}
                  position={{x:8,y:8}}
                  allowEscapeViewBox={{x:false,y:false}}
                  wrapperStyle={{maxWidth:"min(220px, calc(100vw - 32px))",pointerEvents:"none"}}
                  contentStyle={{maxWidth:"min(220px, calc(100vw - 32px))",backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:10,whiteSpace:"normal",overflowWrap:"anywhere"}}
                  itemStyle={{color:"var(--text)",whiteSpace:"normal",overflowWrap:"anywhere"}}
                />
                <Legend verticalAlign="bottom" height={32} iconType="circle" wrapperStyle={{fontSize:12}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <dl className="calculator-results">
            <div className="calculator-result-row"><dt className="muted">Invested amount</dt><dd>{formatINR(invested)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Gross value before tax</dt><dd>{formatINR(grossTotal)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Gross profit / (loss)</dt><dd className={result.profit>=0?"positive":"negative"}>{formatINR(result.profit)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Estimated capital-gains tax incl. cess</dt><dd>{tax?formatINR(tax.totalTax):taxProfile?.kind==="review"?"Needs classification review":"Select a fund"}</dd></div>
            {tax&&<><div className="calculator-result-row"><dt className="muted">Stamp duty / redemption STT</dt><dd>{formatINR(tax.stampDuty+tax.stt)}</dd></div>
              <div className="calculator-result-row calculator-result-final"><dt>Final value after estimated tax &amp; charges</dt><dd>{formatINR(tax.afterTaxValue)}</dd></div>
              <div className="calculator-result-row calculator-result-final"><dt>Net profit / (loss) after charges</dt><dd className={tax.netProfit>=0?"positive":"negative"}>{formatINR(tax.netProfit)}</dd></div></>}
            {!tax&&<div className="calculator-result-row"><dt className="muted">After-tax value / net return</dt><dd>{taxProfile?.kind==="review"?"Classification needs review":"—"}</dd></div>}
          </dl>
          {tax&&<details className="tax-breakdown">
            <summary>View tax estimate details</summary>
            <dl className="calculator-results">
              {taxProfile?.kind==="equity"
                ?<><div className="calculator-result-row"><dt className="muted">Short-term gain taxed at 20%</dt><dd>{formatINR(tax.taxableShortTermGain)}</dd></div><div className="calculator-result-row"><dt className="muted">Short-term tax</dt><dd>{formatINR(tax.shortTermTax)}</dd></div><div className="calculator-result-row"><dt className="muted">Long-term gain above annual exemption</dt><dd>{formatINR(tax.taxableLongTermGain)}</dd></div><div className="calculator-result-row"><dt className="muted">Long-term tax at 12.5%</dt><dd>{formatINR(tax.longTermTax)}</dd></div></>
                :<><div className="calculator-result-row"><dt className="muted">Short-term gain taxed at assumed slab ({marginalTaxRate}%)</dt><dd>{formatINR(tax.taxableShortTermGain)}</dd></div><div className="calculator-result-row"><dt className="muted">Qualifying long-term gain taxed at 12.5%</dt><dd>{formatINR(tax.taxableLongTermGain)}</dd></div></>}
              <div className="calculator-result-row"><dt className="muted">Health &amp; education cess</dt><dd>{formatINR(tax.cess)}</dd></div>
              <div className="calculator-result-row"><dt className="muted">Purchase stamp duty (0.005%)</dt><dd>{formatINR(tax.stampDuty)}</dd></div>
              <div className="calculator-result-row"><dt className="muted">Redemption STT (0.001%, equity only)</dt><dd>{formatINR(tax.stt)}</dd></div>
            </dl>
          </details>}
          <p className="tax-disclaimer">Illustration using FY 2026–27 assumptions: assumes a single redemption in one financial year, no other capital gains or loss set-offs, no surcharge, and new investments under current rules. Verify the fund classification, purchase dates and current law before relying on an estimate.</p>
        </section>
      </div>
      <section className="card scenario-card">
        <h2 style={{marginTop:0}}>Gross projected value (before tax)</h2>
        {!selectedScheme
          ?<p className="muted">Select a fund above to graph projections from its actual NAV history.</p>
          :projectionLoading
          ?<p className="muted" role="status">Loading fund NAV history…</p>
          :projectionError&&<p className="error-card" role="alert">{projectionError}</p>}
        {selectedScheme&&projection&&<>
          <p className="muted" style={{fontSize:13}}>{projection.coversRequestedHistory
            ?"The base case replays this fund’s monthly NAV movements. Minimum reduces the annualized return by 40% (at least 2 percentage points)."
            :"Fund history does not cover the full duration; the available category average is used for the category-based scenarios."} These are illustrations, not forecasts.</p>
          {categoryAverage&&<p className="muted" style={{fontSize:12}}>{selectedScheme.category} category average: {categoryAverage.annualizedReturn.toFixed(2)}% annualized across {categoryAverage.fundCount} sampled funds.</p>}
          <p className="muted" style={{fontSize:12}}>{categoryAverage?"Category line replays the sampled category’s average monthly NAV pattern.":"Fund-based cases replay monthly NAV movements."}</p>
          <div className="chart-frame" style={{height:300}}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projection.points}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3"/>
                <XAxis dataKey="year" type="number" domain={[0,years]} tickCount={Math.min(6,years+1)} stroke="#737a70" tickFormatter={value=>value===0?"Now":`Year ${Math.round(Number(value))}`}/>
                <YAxis stroke="#737a70" domain={[0,"auto"]} tickFormatter={formatCompactINR} width={82}/>
                <Tooltip
                  labelFormatter={value=>`Year ${Number(value).toFixed(1)}`}
                  formatter={(value,name)=>[formatINR(Number(value)),String(name)]}
                  position={{x:8,y:8}}
                  allowEscapeViewBox={{x:false,y:false}}
                  wrapperStyle={{maxWidth:"min(220px, calc(100vw - 32px))",pointerEvents:"none"}}
                  contentStyle={{maxWidth:"min(220px, calc(100vw - 32px))",backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:6,whiteSpace:"normal",overflowWrap:"anywhere",fontSize:12}}
                  itemStyle={{color:"var(--text)",fontSize:12,whiteSpace:"normal",overflowWrap:"anywhere"}}
                />
                <Legend wrapperStyle={{fontSize:12}}/>
                <Line type="linear" dataKey="invested" name="Total invested" stroke="#92998e" strokeWidth={2} dot={false}/>
                {projection.scenarios.map(scenario=><Line key={scenario.key} type="linear" dataKey={scenario.key} name={scenario.label} stroke={scenario.key==="minimum"?"#728073":scenario.key==="base"?"var(--accent)":"#b58b3d"} strokeWidth={scenario.key==="base"?2.5:2} dot={false}/>)}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>}
        {selectedScheme&&!projectionLoading&&!projection&&!projectionError&&<p className="muted" role="status">There is not enough NAV history or category data to project this fund for the selected duration.</p>}
      </section>
    </main>
  );
}
