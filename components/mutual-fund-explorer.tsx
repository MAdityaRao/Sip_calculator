"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import type {MutualFundSummary} from "@/lib/types";

const categories=[["small","Small Cap"],["mid","Mid Cap"],["large","Large Cap"],["flexi","Flexi Cap"],["nifty","Nifty 50"]];
const normalizeCategory=(value?:string)=>value&&categories.some(([key])=>key===value)?value:"small";
type DirectoryFund={schemeCode:number;schemeName:string;amc:string|null;category:string|null;direct:boolean;growth:boolean};
type RankingCacheEntry={funds:MutualFundSummary[];warning:string;expiresAt:number};

export default function MutualFundExplorer({initialCategory,initialSearchMode=false}:{initialCategory?:string;initialSearchMode?:boolean}){
  const [category,setCategory]=useState(normalizeCategory(initialCategory)); const [funds,setFunds]=useState<MutualFundSummary[]>([]);
  const rankingCache=useRef(new Map<string,RankingCacheEntry>());
  const [loading,setLoading]=useState(true); const [error,setError]=useState("");
  const [warning,setWarning]=useState("");
  const [rankingAttempt,setRankingAttempt]=useState(0);
  const [searchMode,setSearchMode]=useState(initialSearchMode);
  const [search,setSearch]=useState(""); const [sort,setSort]=useState("three");
  const [directoryFunds,setDirectoryFunds]=useState<DirectoryFund[]>([]);
  const [searchLoading,setSearchLoading]=useState(false);const [searchError,setSearchError]=useState("");const [searchAttempt,setSearchAttempt]=useState(0);
  const [searchTotal,setSearchTotal]=useState(0);const [searchPage,setSearchPage]=useState(1);
  useEffect(()=>{
    if(searchMode||search.trim())return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      const cached=rankingCache.current.get(category);
      if(cached&&cached.expiresAt>Date.now()){
        setFunds(cached.funds);setWarning(cached.warning);setError("");setLoading(false);
        return;
      }
      setLoading(true);setError("");setWarning("");
      fetch(`/api/mutual-funds?category=${category}`,{signal:controller.signal}).then(async response=>{
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Unable to load fund rankings");
        if(!Array.isArray(data.funds))throw new Error("The fund provider returned an invalid response");
        if(controller.signal.aborted)return;
        const warning=typeof data.warning==="string"?data.warning:"";
        rankingCache.current.set(category,{funds:data.funds,warning,expiresAt:Date.now()+5*60_000});
        setFunds(data.funds);
        setWarning(warning);
      }).catch(error=>{
        if(!controller.signal.aborted)setError(error instanceof Error?error.message:"Unable to load fund rankings");
      }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    },0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[category,rankingAttempt,search,searchMode]);
  useEffect(()=>{
    const query=search.trim();
    if(query.length<2)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      setSearchLoading(true);setSearchError("");
      fetch(`/api/mutual-funds?search=${encodeURIComponent(query)}&page=${searchPage}&pageSize=20`,{signal:controller.signal})
        .then(async response=>{
          const data=await response.json();
          if(!response.ok)throw new Error(data.error||"Unable to search the mutual fund directory");
          if(controller.signal.aborted)return;
          if(!Array.isArray(data.funds)||typeof data.total!=="number")throw new Error("The fund directory returned an invalid response");
          setDirectoryFunds(data.funds);setSearchTotal(data.total);
        })
        .catch(error=>{if(error.name!=="AbortError")setSearchError(error.message||"Unable to search the mutual fund directory");})
        .finally(()=>{if(!controller.signal.aborted)setSearchLoading(false);});
    },250);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[search,searchPage,searchAttempt]);
  const searchTerm=search.trim();
  const isSearching=searchMode||searchTerm.length>0;
  const visible=useMemo(()=>funds.slice().sort((a,b)=>{
    if(sort==="one")return (b.oneYear??-Infinity)-(a.oneYear??-Infinity);
    if(sort==="three")return (b.threeYear??-Infinity)-(a.threeYear??-Infinity);
    if(sort==="five")return (b.fiveYear??-Infinity)-(a.fiveYear??-Infinity);
    return a.schemeName.localeCompare(b.schemeName);
  }),[funds,sort]);
  const browseCategories=()=>{setSearch("");setSearchMode(false);setSearchPage(1);};

  return <main className="shell mf-page">
    <div className="mf-header">
      <div className="mf-page-intro"><div className="eyebrow">Take a closer look</div><h1>Explore mutual funds</h1><p className="muted">Compare available return history, check the latest NAV date, and open a scheme to see how its value has moved.</p></div>
      <label className="mf-search" htmlFor="fund-search">
        <span className="muted" style={{fontSize:12}}>Looking for a particular scheme?</span>
        <input id="fund-search" className="input" type="search" placeholder="Search by fund name or fund house" value={search} onChange={e=>{setSearch(e.target.value);setSearchMode(true);setSearchPage(1);}} />
      </label>
    </div>
    {isSearching&&searchTerm.length<2?<div className="card search-prompt"><p>{searchTerm.length===0?"Search for a fund name or fund house to open its NAV history.":"Enter at least 2 characters to search the scheme directory."}</p><button className="btn" onClick={browseCategories}>Browse fund categories</button></div>:isSearching?<section>
      <div className="search-results-heading">
        <span className="muted" style={{fontSize:13}}>{searchLoading?"Searching MFAPI scheme directory…":`${searchTotal.toLocaleString("en-IN")} matching schemes · page ${searchPage}`}</span>
        <button className="btn" onClick={browseCategories}>Browse categories</button>
      </div>
      {searchError?<div className="card error-card" role="alert"><p>{searchError}</p><button className="btn" onClick={()=>setSearchAttempt(attempt=>attempt+1)}>Try again</button></div>:searchLoading?<div className="card loading-card" role="status">Searching all schemes…</div>:<div className="fund-list">
        {directoryFunds.map((fund,index)=><Link key={fund.schemeCode} className="card directory-result" href={`/mutual-funds/${fund.schemeCode}`}>
          <span className="muted">{(searchPage-1)*20+index+1}</span>
          <span><strong style={{display:"block"}}>{fund.schemeName}</strong><span className="muted" style={{fontSize:12}}>{fund.amc||"AMC not identified"} · {fund.category||"Category not identified"} · {fund.direct?"Direct":"Regular/unspecified"} · {fund.growth?"Growth":"IDCW/unspecified"}</span></span>
          <span className="muted" style={{fontSize:12}}>View NAV & details →</span>
        </Link>)}
        {!directoryFunds.length&&<div className="card empty-state">No schemes match “{search}”. Try a broader fund or AMC name.</div>}
        {searchTotal>20&&<div className="mf-pagination">
          <button className="btn" disabled={searchPage<=1} onClick={()=>setSearchPage(p=>Math.max(1,p-1))}>Previous</button>
          <span className="muted" style={{fontSize:13}}>Page {searchPage} of {Math.ceil(searchTotal/20)}</span>
          <button className="btn" disabled={searchPage>=Math.ceil(searchTotal/20)} onClick={()=>setSearchPage(p=>p+1)}>Next</button>
        </div>}
      </div>}
      <p className="muted" style={{fontSize:12,marginTop:12}}>Search runs across MFAPI’s full Indian mutual fund scheme directory, not just the category top 10. Results are paginated; open a scheme to load its historical NAV.</p>
    </section>:<>
    <div className="category-tabs" role="group" aria-label="Fund category">{categories.map(([key,label])=><button key={key} className={category===key?"btn btn-primary":"btn"} aria-pressed={category===key} onClick={()=>setCategory(key)}>{label}</button>)}</div>
    <div className="mf-filter-row"><span className="muted" style={{fontSize:13}}>This is a sample of available schemes, not a complete market ranking. Past returns don’t show how much risk a fund took.</span><label htmlFor="fund-sort" className="sr-only">Sort funds</label><select id="fund-sort" className="input" value={sort} onChange={e=>setSort(e.target.value)}><option value="three">Highest 3Y CAGR</option><option value="one">Highest 1Y return</option><option value="five">Highest 5Y CAGR</option><option value="name">Scheme name</option></select></div>
    {loading?<div className="card loading-card" role="status">Loading NAV-backed fund rankings…</div>:error?<div className="card error-card" role="alert"><p>{error}</p><button className="btn" onClick={()=>setRankingAttempt(attempt=>attempt+1)}>Try again</button></div>:<div className="fund-list">
      {warning&&<div className="data-warning" role="status">{warning}</div>}
      {visible.map((fund,index)=>{
        const stale=typeof fund.navAgeDays==="number"&&fund.navAgeDays>7;
        return <Link key={fund.schemeCode} className="card fund-result" href={`/mutual-funds/${fund.schemeCode}`}>
        <span className="muted">{index+1}</span><div className="fund-name"><strong>{fund.schemeName}</strong><span className="muted" style={{fontSize:12}}>{fund.amc||"AMC unavailable"} · NAV {fund.latestNav?.toFixed(4)||"Unavailable"} · {fund.navDate||"Date unavailable"}{stale&&<span className="stale-inline"> · Stale data</span>}</span></div>
        <div className="fund-metrics">{[["1Y",fund.oneYear],["3Y",fund.threeYear],["5Y",fund.fiveYear],["10Y",fund.tenYear]].map(([label,value])=><div className="fund-metric" key={String(label)}><div className="muted" style={{fontSize:11}}>{label}</div><strong className={typeof value==="number"&&value>=0?"positive":typeof value==="number"?"negative":""}>{typeof value==="number"?`${value.toFixed(2)}%`:"N/A"}</strong></div>)}</div>
      </Link>;
      })}
      {!visible.length&&<div className="card empty-state">No recently updated NAV history was available in this sample. Search the full scheme directory to find a specific fund.</div>}
    </div>}</>}
  </main>;
}
