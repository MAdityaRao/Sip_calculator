"use client";

import {useMemo,useState} from "react";
import {PieChart,Pie,Cell,ResponsiveContainer,AreaChart,Area,XAxis,YAxis,Tooltip,CartesianGrid,Legend} from "recharts";
import {calculateSip,calculateLumpsum,calculateTarget,calculateNav} from "@/lib/calculators";
import {NumericInput} from "@/components/numeric-input";

const rupee=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
type Kind="sip"|"lumpsum"|"target"|"nav";

function Field({label,value,setValue,min,max,step,suffix="₹"}:{label:string;value:number;setValue:(v:number)=>void;min:number;max:number;step:number;suffix?:string}){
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
      <input className="range" aria-label={`${label} slider`} type="range" min={min} max={max} step={step} value={value} onChange={e=>setValue(Number(e.target.value))}/>
    </div>
  );
}

export function Calculator(){
  const [kind,setKind]=useState<Kind>("sip");
  const [targetMode,setTargetMode]=useState<"sip"|"lumpsum">("sip");
  const [amount,setAmount]=useState(5000); const [rate,setRate]=useState(12); const [years,setYears]=useState(10);
  const [target,setTarget]=useState(1000000); const [currentNav,setCurrentNav]=useState(100); const [expectedNav,setExpectedNav]=useState(120);

  const result=useMemo(()=>{
    if(kind==="sip")return calculateSip(amount,rate,years);
    if(kind==="lumpsum")return calculateLumpsum(amount,rate,years);
    if(kind==="target")return calculateTarget(target,rate,years,targetMode);
    return calculateNav(amount,currentNav,expectedNav);
  },[kind,amount,rate,years,target,targetMode,currentNav,expectedNav]);

  const invested=(result as {invested:number}).invested;
  const profit=(result as {profit:number}).profit;
  const pieKind=profit>=0
    ? [{name:"Invested",value:invested},{name:"Returns",value:profit}]
    : [{name:"Value after loss",value:Math.max(0,invested+profit)},{name:"Loss",value:-profit}];
  const yearData="yearly" in result?result.yearly:[];

  const reset=()=>{setAmount(kind==="sip"?5000:kind==="lumpsum"?100000:100000);setRate(12);setYears(10);setTarget(1000000);setCurrentNav(100);setExpectedNav(120);};

  return (
    <main className="shell calculator-page">
      <header className="page-intro">
        <div className="eyebrow">Plan with a few clear assumptions</div>
        <h1>Investment calculators</h1>
        <p className="muted">Try different amounts, time periods and return assumptions. These are mathematical illustrations—not forecasts or promises.</p>
      </header>
      <div className="calculator-tabs" role="group" aria-label="Calculator type">
        {(["sip","lumpsum","target","nav"] as Kind[]).map(k=><button key={k} className={kind===k?"btn btn-primary":"btn"} aria-pressed={kind===k} onClick={()=>setKind(k)}>{k==="nav"? "NAV":k[0].toUpperCase()+k.slice(1)}</button>)}
      </div>
      {kind==="target"&&<div className="target-tabs" aria-label="Target contribution type"><button className={targetMode==="sip"?"btn btn-primary":"btn"} aria-pressed={targetMode==="sip"} onClick={()=>setTargetMode("sip")}>SIP</button><button className={targetMode==="lumpsum"?"btn btn-primary":"btn"} aria-pressed={targetMode==="lumpsum"} onClick={()=>setTargetMode("lumpsum")}>Lumpsum</button></div>}
      <div className="calculator-layout">
        <section className="card calculator-panel">
          {kind==="target"?<><Field label="Target amount" value={target} setValue={setTarget} min={1000} max={100000000} step={1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>
          :kind==="nav"?<><Field label="Investment amount" value={amount} setValue={setAmount} min={1000} max={10000000} step={1000}/><Field label="Current NAV" value={currentNav} setValue={setCurrentNav} min={.01} max={100000} step={.01}/><Field label="Expected NAV" value={expectedNav} setValue={setExpectedNav} min={.01} max={100000} step={.01}/></>
          :<><Field label={kind==="sip"?"Monthly investment":"Initial investment"} value={amount} setValue={setAmount} min={kind==="sip"?500:1000} max={kind==="sip"?100000:10000000} step={kind==="sip"?500:1000}/><Field label="Expected annual return" value={rate} setValue={setRate} min={0} max={30} step={.1} suffix="%"/><Field label="Investment duration" value={years} setValue={setYears} min={1} max={40} step={1} suffix="yr"/></>}
          <button className="btn" onClick={reset}>Reset to defaults</button>
        </section>
        <section className="card calculator-panel chart-panel">
          {kind==="target"&&<div style={{marginBottom:14}}><div className="muted" style={{fontSize:13}}>{targetMode==="sip"?"Required monthly SIP":"Required lumpsum"}</div><strong style={{fontSize:28,color:"#35c28b"}}>{rupee((result as ReturnType<typeof calculateTarget>).required)}</strong></div>}
          {kind==="nav"&&<div style={{marginBottom:14}}><div className="muted" style={{fontSize:13}}>Units purchased</div><strong style={{fontSize:28,color:"#35c28b"}}>{(result as ReturnType<typeof calculateNav>).units.toLocaleString("en-IN",{maximumFractionDigits:3})}</strong></div>}
          <div className="chart-frame" style={{height:220}}>
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pieKind} dataKey="value" innerRadius={58} outerRadius={82} paddingAngle={2}>{pieKind.map((item,i)=><Cell key={item.name} fill={item.name==="Loss"?"#ef6a6a":i===0?"#76828a":"#35c28b"}/>)}</Pie><Tooltip formatter={(v)=>rupee(Number(v))} contentStyle={{backgroundColor:"#101316",border:"1px solid #293137",borderRadius:8}} itemStyle={{color:"#f4f6f7"}}/><Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{fontSize:12}}/></PieChart></ResponsiveContainer>
          </div>
          <dl className="calculator-results">
            <div className="calculator-result-row"><dt className="muted">{kind==="nav"?"Investment amount":"Invested amount"}</dt><dd>{rupee((result as {invested:number}).invested)}</dd></div>
            <div className="calculator-result-row"><dt className="muted">Estimated profit</dt><dd className={(result as {profit:number}).profit>=0?"positive":"negative"}>{rupee((result as {profit:number}).profit)}</dd></div>
            {"total" in result&&<div className="calculator-result-row"><dt className="muted">Total value</dt><dd style={{fontWeight:800}}>{rupee(result.total)}</dd></div>}
          </dl>
        </section>
      </div>
      {yearData.length>0&&<section className="card year-chart">
        <h3 style={{margin:"0 0 14px"}}>Year-wise growth</h3>
        <div className="chart-frame" style={{height:"calc(100% - 34px)"}}><ResponsiveContainer width="100%" height="100%"><AreaChart data={yearData} margin={{top:8,right:12,left:8,bottom:0}}><defs><linearGradient id="growth" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#35c28b" stopOpacity={.35}/><stop offset="95%" stopColor="#35c28b" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#293137" strokeDasharray="3 3"/><XAxis dataKey="year" stroke="#69737a"/><YAxis stroke="#69737a" width={72} tickFormatter={v=>v>=10000000?`${(v/10000000).toFixed(1)}Cr`:v>=100000?`${(v/100000).toFixed(1)}L`:String(v)}/><Tooltip formatter={(v)=>rupee(Number(v))} contentStyle={{backgroundColor:"#101316",border:"1px solid #293137",borderRadius:8}} itemStyle={{color:"#f4f6f7"}}/><Area type="monotone" dataKey="value" stroke="#35c28b" fill="url(#growth)"/></AreaChart></ResponsiveContainer></div>
      </section>}
    </main>
  );
}
