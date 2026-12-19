import type {NavObservation} from "./types";

const BASE="https://api.mfapi.in";

class MfApiResponseError extends Error{
  constructor(readonly status:number){
    super(`MFAPI returned ${status}`);
  }
}

async function fetchJson(url:string,retries=2):Promise<unknown>{
  let lastError:unknown;
  for(let attempt=0;attempt<=retries;attempt++){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await fetch(url,{signal:controller.signal,cache:"no-store"});
      if(!response.ok) throw new MfApiResponseError(response.status);
      return await response.json();
    }catch(error){
      lastError=error;
      const nonRetryable=error instanceof MfApiResponseError&&error.status<500&&error.status!==429;
      if(attempt<retries&&!nonRetryable)await new Promise(r=>setTimeout(r,500*(attempt+1)));
      else if(nonRetryable)break;
    }
    finally{clearTimeout(timer);}
  }
  throw lastError instanceof Error?lastError:new Error("MFAPI request failed");
}

export async function getSchemeList(){
  const cached=schemeListCache;
  if(cached&&cached.expiresAt>Date.now()) return cached.value;
  if(schemeListRequest) return schemeListRequest;
  schemeListRequest=fetchJson(`${BASE}/mf`)
    .then(payload=>{
      if(!Array.isArray(payload))throw new Error("MFAPI returned an invalid scheme directory");
      const value=payload.filter((row):row is {schemeCode:number;schemeName:string}=>{
        if(!row||typeof row!=="object")return false;
        const item=row as Record<string,unknown>;
        return Number.isSafeInteger(item.schemeCode)&&typeof item.schemeName==="string";
      });
      if(!value.length)throw new Error("MFAPI returned an empty scheme directory");
      schemeListCache={value,expiresAt:Date.now()+24*60*60*1000};
      return value;
    })
    .finally(()=>{schemeListRequest=null;});
  return schemeListRequest;
}

let schemeListCache:{value:{schemeCode:number;schemeName:string}[];expiresAt:number}|null=null;
let schemeListRequest:Promise<{schemeCode:number;schemeName:string}[]>|null=null;

export type MfApiHistory={meta:{scheme_code:number;scheme_name:string};data:{date:string;nav:string}[]};

type SchemeHistory={name:string;observations:NavObservation[]};
const HISTORY_TTL=60*60*1000;
const HISTORY_CACHE_LIMIT=100;
const historyCache=new Map<number,{value:SchemeHistory;expiresAt:number}>();
const historyRequests=new Map<number,Promise<SchemeHistory>>();

export async function getSchemeHistory(code:number){
  const cached=historyCache.get(code);
  if(cached&&cached.expiresAt>Date.now())return cached.value;
  if(cached)historyCache.delete(code);
  const inFlight=historyRequests.get(code);
  if(inFlight)return inFlight;
  const request=fetchJson(`${BASE}/mf/${code}`).then(payload=>{
    if(!payload||typeof payload!=="object")throw new Error("MFAPI returned invalid NAV history");
    const response=payload as Record<string,unknown>;
    if(!Array.isArray(response.data))throw new Error("MFAPI returned invalid NAV observations");
    const meta=response.meta&&typeof response.meta==="object"?response.meta as Record<string,unknown>:{};
    const seenDates=new Set<string>();
    const observations:NavObservation[]=response.data.flatMap((row)=>{
      if(!row||typeof row!=="object")return[];
      const item=row as Record<string,unknown>;
      if(typeof item.date!=="string"||(typeof item.nav!=="string"&&typeof item.nav!=="number"))return[];
      const date=normalizeDate(item.date),nav=Number(item.nav);
      if(!date||!Number.isFinite(nav)||nav<=0||seenDates.has(date))return[];
      seenDates.add(date);
      return[{date,nav}];
    }).sort((a,b)=>a.date.localeCompare(b.date));
    const value={name:typeof meta.scheme_name==="string"?meta.scheme_name:`Scheme ${code}`,observations};
    historyCache.set(code,{value,expiresAt:Date.now()+HISTORY_TTL});
    if(historyCache.size>HISTORY_CACHE_LIMIT)historyCache.delete(historyCache.keys().next().value!);
    return value;
  }).finally(()=>{historyRequests.delete(code);});
  historyRequests.set(code,request);
  return request;
}

export function normalizeDate(value:string){
  const parts=value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const normalized=!parts&&/^\d{4}-\d{2}-\d{2}/.test(value)?value.slice(0,10):!parts?"":`${parts[3]}-${parts[2].padStart(2,"0")}-${parts[1].padStart(2,"0")}`;
  if(!normalized) return "";
  const parsed=new Date(`${normalized}T00:00:00Z`);
  return Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==normalized?"":normalized;
}

export function calculateNavAgeDays(date:string|null){
  if(!date)return null;
  const timestamp=new Date(`${date}T00:00:00Z`).getTime();
  return Number.isFinite(timestamp)?Math.max(0,Math.floor((Date.now()-timestamp)/86400000)):null;
}

export function calculateCagr(observations:NavObservation[],years:number){
  if(observations.length<2||!Number.isFinite(years)||years<=0) return null;
  const latest=observations[observations.length-1];
  const target=new Date(latest.date); target.setUTCFullYear(target.getUTCFullYear()-years);
  const start=observations.reduce((best,row)=>Math.abs(new Date(row.date).getTime()-target.getTime())<Math.abs(new Date(best.date).getTime()-target.getTime())?row:best,observations[0]);
  const actualYears=(new Date(latest.date).getTime()-new Date(start.date).getTime())/86400000/365.25;
  if(actualYears<years*0.85||start.nav<=0) return null;
  return (Math.pow(latest.nav/start.nav,1/actualYears)-1)*100;
}

export function classifyCategory(name:string){
  const s=name.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
  if(s.includes("nifty 50")||s.includes("nifty50")) return "NIFTY 50";
  if(s.includes("flexi")) return "FLEXI";
  if(s.includes("small cap")||s.includes("smallcap")) return "SMALL";
  if(s.includes("large and mid")) return null;
  if(s.includes("mid cap")||s.includes("midcap")) return "MID";
  if(s.includes("large cap")||s.includes("largecap")) return "LARGE";
  return null;
}

export function inferAmc(name:string){
  const known=["SBI","HDFC","ICICI","Nippon","Kotak","Axis","Aditya Birla","Mirae","UTI","DSP","Franklin","Tata","Canara","Motilal","Invesco","Edelweiss","Quant","PGIM","Bandhan","HSBC","Sundaram","LIC","Mahindra","Navi","Baroda","Union","JM","Parag Parikh","TRUSTMF","Samco","Helios","Bajaj Finserv","ITI","Bank of India","Taurus","WhiteOak","Shriram","Groww","Old Bridge","Abakkus","360 ONE","NJ"];
  return known.find(amc=>name.toLowerCase().includes(amc.toLowerCase()))||null;
}
