"use client";

import {useMemo,useState} from "react";
import {Area,AreaChart,CartesianGrid,Cell,Legend,Line,Pie,PieChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from "recharts";
import {calculateLumpsum,calculateNav,calculateSip} from "@/lib/calculators";
import {NumericInput} from "@/components/numeric-input";
import {formatCompactINR,formatINR} from "@/lib/format";
import {calculateTaxAdjustedTarget,estimateInvestmentTax} from "@/lib/tax";
import type {InvestmentMode,MutualFundTaxEstimate,MutualFundTaxType} from "@/lib/tax";

type Kind="sip"|"lumpsum"|"target"|"nav";
type CalculatorResult={
  invested:number;
  total:number;
  profit:number;
  yearly:{year:number;invested:number;value:number}[];
  required?:number;
  units?:number;
  tax?:MutualFundTaxEstimate;
};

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
  const [taxType,setTaxType]=useState<MutualFundTaxType>("equity");
  const [marginalTaxRate,setMarginalTaxRate]=useState(30);

  const result=useMemo<CalculatorResult>(()=>{
    if(kind==="sip")return calculateSip(amount,rate,years);
    if(kind==="lumpsum")return calculateLumpsum(amount,rate,years);
    if(kind==="target")return calculateTaxAdjustedTarget(target,rate,years,targetMode,taxType,marginalTaxRate);
    return {...calculateNav(amount,currentNav,expectedNav),yearly:[]};
  },[kind,amount,rate,years,target,targetMode,currentNav,expectedNav,taxType,marginalTaxRate]);

  const invested=result.invested;
  const grossTotal=result.total;
  const investmentMode:InvestmentMode=kind==="sip"||(kind==="target"&&targetMode==="sip")?"sip":"lumpsum";
  const periodicAmount=kind==="target"?result.required??0:amount;
  const tax=result.tax??estimateInvestmentTax(
      periodicAmount,
      grossTotal,
      investmentMode,
      years*12,
      kind==="nav"?0:rate,
      taxType,
      marginalTaxRate
    );
  const yearly=result.yearly;
  const yearlyData=yearly.map(point=>{
    const annualTax=estimateInvestmentTax(
      kind==="target"?result.required??0:amount,
      point.value,
      investmentMode,
      point.year*12,
      kind==="nav"?0:rate,
      taxType,
      marginalTaxRate
    );
    return {...point,afterTax:annualTax.afterTaxValue};
  });
  const pieData=tax.netProfit>=0
    ?[
      {name:"Invested",value:invested},
      {name:"Tax",value:tax.totalTax},
      {name:"Net returns",value:tax.netProfit}
    ].filter(item=>item.value>0)
    :[
      {name:"Value after loss",value:Math.max(0,tax.afterTaxValue)},
      {name:"Loss",value:Math.max(0,-tax.netProfit)}
    ].filter(item=>item.value>0);

  const reset=()=>{
    setAmount(kind==="sip"?5000:100000);
    setRate(12);
    setYears(10);
    setTarget(1_000_000);
    setCurrentNav(100);
    setExpectedNav(120);
    setTaxType("equity");
    setMarginalTaxRate(30);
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
            ?<><Field label="Target amount after tax" value={target} setValue={setTarget} min={1000} max={100_000_000} step={1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>
            :kind==="nav"
            ?<><Field label="Investment amount" value={amount} setValue={setAmount} min={1000} max={10_000_000} step={1000}/><Field label="Current NAV" value={currentNav} setValue={setCurrentNav} min={.01} max={100_000} step={.01}/><Field label="Expected NAV" value={expectedNav} setValue={setExpectedNav} min={.01} max={100_000} step={.01}/><Field label="Holding period" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>
            :<><Field label={kind==="sip"?"Monthly investment":"Initial investment"} value={amount} setValue={setAmount} min={kind==="sip"?500:1000} max={kind==="sip"?100_000:10_000_000} step={kind==="sip"?500:1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>}
          <div className="tax-settings">
            <label className="tax-select-field" htmlFor="mutual-fund-tax-type">
              <span>Mutual fund tax category</span>
              <select id="mutual-fund-tax-type" className="input" value={taxType} onChange={event=>setTaxType(event.target.value as MutualFundTaxType)}>
                <option value="equity">Equity-oriented fund</option>
                <option value="non-equity">Debt / other non-equity fund</option>
              </select>
            </label>
            {taxType==="non-equity"&&<Field label="Your assumed marginal tax rate" value={marginalTaxRate} setValue={setMarginalTaxRate} min={0} max={42} step={.1} suffix="%"/>}
            <p className="tax-note">{taxType==="equity"
              ?"Equity-oriented means at least 65% in domestic equity. STCG: 20%; LTCG: 12.5% above ₹1.25 lakh in the financial year. 4% cess is added."
              :"A slab-rate estimate is used for all gains. Specified debt-fund gains may be taxed at your slab rate regardless of holding period; other non-equity fund rules can differ."}</p>
          </div>
          <button className="btn reset-button" onClick={reset}>Reset to defaults</button>
        </section>
        <section className="card calculator-panel chart-panel">
          {kind==="target"&&<div className="calculator-highlight"><span className="muted">{targetMode==="sip"?"Required monthly SIP to reach target after tax":"Required lumpsum to reach target after tax"}</span><strong>{formatINR(result.required??0)}</strong></div>}
          {kind==="nav"&&<div className="calculator-highlight"><span className="muted">Units purchased</span><strong>{(result.units??0).toLocaleString("en-IN",{maximumFractionDigits:3})}</strong></div>}
          <div className="chart-frame calculator-pie-frame">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius="54%" outerRadius="76%" paddingAngle={2}>
                  {pieData.map((item,index)=><Cell key={item.name} fill={item.name==="Loss"?"#b44438":item.name==="Tax"?"#d4a852":index===0?"#92998e":"var(--accent)"}/>)}
                </Pie>
                <Tooltip formatter={value=>formatINR(Number(value))} contentStyle={{backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:10}} itemStyle={{color:"var(--text)"}}/>
                <Legend verticalAlign="bottom" height={32} iconType="circle" wrapperStyle={{fontSize:12}}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <dl className="calculator-results">
            <div className="calculator-result-row"><dt className="muted">Invested amount</dt><dd>{formatINR(invested)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Gross value before tax</dt><dd>{formatINR(grossTotal)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Gross profit / (loss)</dt><dd className={result.profit>=0?"positive":"negative"}>{formatINR(result.profit)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Estimated tax including 4% cess</dt><dd>{formatINR(tax.totalTax)}</dd></div>
            <div className="calculator-result-row calculator-result-final"><dt>Final value after estimated tax</dt><dd>{formatINR(tax.afterTaxValue)}</dd></div>
            <div className="calculator-result-row calculator-result-final"><dt>Net profit / (loss)</dt><dd className={tax.netProfit>=0?"positive":"negative"}>{formatINR(tax.netProfit)}</dd></div>
          </dl>
          <details className="tax-breakdown">
            <summary>View tax estimate details</summary>
            <dl className="calculator-results">
              {taxType==="equity"
                ?<><div className="calculator-result-row"><dt className="muted">Short-term gain taxed at 20%</dt><dd>{formatINR(tax.taxableShortTermGain)}</dd></div><div className="calculator-result-row"><dt className="muted">Short-term tax</dt><dd>{formatINR(tax.shortTermTax)}</dd></div><div className="calculator-result-row"><dt className="muted">Long-term gain above annual exemption</dt><dd>{formatINR(tax.taxableLongTermGain)}</dd></div><div className="calculator-result-row"><dt className="muted">Long-term tax at 12.5%</dt><dd>{formatINR(tax.longTermTax)}</dd></div></>
                :<div className="calculator-result-row"><dt className="muted">Gains taxed at assumed slab rate ({marginalTaxRate}%)</dt><dd>{formatINR(tax.taxableShortTermGain)}</dd></div>}
              <div className="calculator-result-row"><dt className="muted">Health &amp; education cess</dt><dd>{formatINR(tax.cess)}</dd></div>
            </dl>
          </details>
          <p className="tax-disclaimer">Illustration only: assumes a single redemption in one financial year, no other capital gains or loss set-offs, and excludes surcharge. Verify the fund classification, purchase dates and current rules before relying on an estimate.</p>
        </section>
      </div>
      {yearlyData.length>0&&<section className="card year-chart">
        <div className="year-chart-heading"><h2>Year-wise growth</h2><p className="muted">Estimated values at each year-end; the tax line assumes redemption then.</p></div>
        <div className="chart-frame year-chart-frame">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={yearlyData} margin={{top:8,right:10,left:0,bottom:0}}>
              <defs><linearGradient id="growth" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--accent)" stopOpacity={.2}/><stop offset="95%" stopColor="var(--accent)" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3"/>
              <XAxis dataKey="year" stroke="#737a70" tickMargin={8}/>
              <YAxis stroke="#737a70" width={60} tickFormatter={formatCompactINR}/>
              <Tooltip formatter={value=>formatINR(Number(value))} contentStyle={{backgroundColor:"var(--surface)",border:"1px solid var(--line)",borderRadius:10}} itemStyle={{color:"var(--text)"}}/>
              <Legend verticalAlign="top" height={30}/>
              <Area type="monotone" dataKey="value" name="Before tax" stroke="var(--accent)" fill="url(#growth)"/>
              <Line type="monotone" dataKey="afterTax" name="After estimated tax" stroke="#c18a2d" strokeWidth={2} dot={false}/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>}
    </main>
  );
}
