import {NextRequest,NextResponse} from "next/server";
import {getSchemeList,getSchemeHistory,classifyCategory,inferAmc,calculateCagr,calculateNavAgeDays} from "@/lib/mfapi";
import type {MutualFundSummary} from "@/lib/types";

function sampleEvenly<T>(items:T[],limit:number){
  if(items.length<=limit)return items;
  return Array.from({length:limit},(_,index)=>items[Math.floor((index+.5)*items.length/limit)]);
}

type RankedSample={summary:MutualFundSummary;monthlyReturns:Map<string,number>};
type RankingPayload={
  funds:MutualFundSummary[];
  categoryAverage:ReturnType<typeof averageCategoryHistory>;
  warning?:string;
  source:string;
  lastUpdated:string;
  sampleSize:number;
};

const RANKING_CACHE_TTL=5*60*1000;
const rankingCache=new Map<string,{payload:RankingPayload;expiresAt:number}>();
const rankingHeaders={"Cache-Control":"public,max-age=300,s-maxage=300,stale-while-revalidate=1800"};

function shiftMonth(monthKey:string,offset:number){
  const [year,month]=monthKey.split("-").map(Number);
  const date=new Date(Date.UTC(year,month-1+offset,1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}`;
}

function monthCount(start:string,end:string){
  const [startYear,startMonth]=start.split("-").map(Number);
  const [endYear,endMonth]=end.split("-").map(Number);
  return (endYear-startYear)*12+endMonth-startMonth+1;
}

function averageCategoryHistory(funds:RankedSample[]){
  const cohort=funds.filter(({summary,monthlyReturns})=>typeof summary.fiveYear==="number"&&monthlyReturns.size>=51);
  if(cohort.length<3)return null;

  const starts=cohort.map(({monthlyReturns})=>[...monthlyReturns.keys()].sort()[0]).filter((month):month is string=>Boolean(month));
  const ends=cohort.map(({monthlyReturns})=>[...monthlyReturns.keys()].sort().at(-1)).filter((month):month is string=>Boolean(month));
  if(starts.length!==cohort.length||ends.length!==cohort.length)return null;
  const firstMonth=starts.sort().at(-1);
  const lastMonth=ends.sort()[0];
  if(!firstMonth||!lastMonth)return null;

  const availableMonths=monthCount(firstMonth,lastMonth);
  const historyMonths=Math.min(60,availableMonths);
  if(historyMonths<36)return null;

  const startMonth=shiftMonth(lastMonth,-(historyMonths-1));
  const monthlyReturns:number[]=[];
  for(let offset=0;offset<historyMonths;offset++){
    const month=shiftMonth(startMonth,offset);
    const returns=cohort
      .map(fund=>fund.monthlyReturns.get(month))
      .filter((value):value is number=>typeof value==="number"&&Number.isFinite(value)&&value>0);
    if(returns.length<3)return null;
    monthlyReturns.push(returns.reduce((total,value)=>total+value,0)/returns.length);
  }

  const annualizedReturns=cohort.map(({summary})=>summary.fiveYear).filter((value):value is number=>typeof value==="number");
  return{
    annualizedReturn:annualizedReturns.reduce((total,value)=>total+value,0)/annualizedReturns.length,
    lookbackYears:5,
    fundCount:cohort.length,
    monthlyReturns
  };
}

export async function GET(request:NextRequest){
  const category=request.nextUrl.searchParams.get("category")?.toUpperCase();
  const search=request.nextUrl.searchParams.get("search")?.trim().toLowerCase();
  const requestedPage=Number(request.nextUrl.searchParams.get("page"));
  const requestedPageSize=Number(request.nextUrl.searchParams.get("pageSize"));
  const page=Number.isSafeInteger(requestedPage)&&requestedPage>0?Math.min(requestedPage,1000000):1;
  const pageSize=Number.isSafeInteger(requestedPageSize)&&requestedPageSize>0?Math.min(requestedPageSize,50):20;
  if(search&&search.length>100)return NextResponse.json({error:"Search query is too long"},{status:400});
  const validCategories=["SMALL","MID","LARGE","FLEXI","NIFTY"];
  if(category&&!validCategories.includes(category))return NextResponse.json({error:"Invalid fund category"},{status:400});
  const rankingKey=category||"ALL";
  if(!search){
    const cached=rankingCache.get(rankingKey);
    if(cached&&cached.expiresAt>Date.now())return NextResponse.json(cached.payload,{headers:rankingHeaders});
    if(cached)rankingCache.delete(rankingKey);
  }
  try{
    const list=await getSchemeList();
    if(search){
      if(search.length<2) return NextResponse.json({funds:[],total:0,page,pageSize,source:"MFAPI (api.mfapi.in)"});
      const matches=list
        .filter(f=>`${f.schemeName} ${inferAmc(f.schemeName)||""} ${classifyCategory(f.schemeName)||""}`.toLowerCase().includes(search))
        .sort((a,b)=>{
          const aStarts=a.schemeName.toLowerCase().startsWith(search)?0:1;
          const bStarts=b.schemeName.toLowerCase().startsWith(search)?0:1;
          return aStarts-bStarts||a.schemeName.localeCompare(b.schemeName);
        });
      const start=(page-1)*pageSize;
      return NextResponse.json({
        funds:matches.slice(start,start+pageSize).map(f=>({
          schemeCode:f.schemeCode,
          schemeName:f.schemeName,
          amc:inferAmc(f.schemeName),
          category:classifyCategory(f.schemeName),
          direct:/direct/i.test(f.schemeName),
          growth:/growth/i.test(f.schemeName)
        })),
        total:matches.length,page,pageSize,source:"MFAPI scheme directory (api.mfapi.in)"
      },{headers:{"Cache-Control":"public,max-age=300,s-maxage=3600,stale-while-revalidate=86400"}});
    }
    const eligible=list.filter(f=>!category||classifyCategory(f.schemeName)?.toUpperCase().startsWith(category));
    const directGrowth=eligible.filter(f=>/direct/i.test(f.schemeName)&&/growth/i.test(f.schemeName));
    const pool=sampleEvenly(directGrowth.length?directGrowth:eligible,20);
    const ranked:(RankedSample|null)[]=[];
    for(let offset=0;offset<pool.length;offset+=20){
      const batch=await Promise.all(pool.slice(offset,offset+20).map(async f=>{
        try{
          const history=await getSchemeHistory(f.schemeCode,{retries:0,timeoutMs:8000});
          const latest=history.observations.at(-1)||null;
          const summary:MutualFundSummary={
            schemeCode:f.schemeCode,schemeName:f.schemeName,amc:inferAmc(f.schemeName),
            latestNav:latest?.nav??null,navDate:latest?.date??null,
            navAgeDays:calculateNavAgeDays(latest?.date??null),
            category:classifyCategory(f.schemeName),direct:/direct/i.test(f.schemeName),
            growth:/growth/i.test(f.schemeName),oneYear:calculateCagr(history.observations,1),
            threeYear:calculateCagr(history.observations,3),fiveYear:calculateCagr(history.observations,5),
            tenYear:calculateCagr(history.observations,10),volatility:null
          };
          const monthNavs=new Map<string,number>();
          history.observations.forEach(observation=>monthNavs.set(observation.date.slice(0,7),observation.nav));
          const orderedMonthNavs=[...monthNavs.entries()].sort(([a],[b])=>a.localeCompare(b));
          const monthlyReturns=new Map<string,number>();
          for(let index=1;index<orderedMonthNavs.length;index++){
            const [month,nav]=orderedMonthNavs[index];
            const previousNav=orderedMonthNavs[index-1][1];
            const factor=nav/previousNav;
            if(Number.isFinite(factor)&&factor>0)monthlyReturns.set(month,factor);
          }
          return{summary,monthlyReturns};
        }catch{return null;}
      }));
      ranked.push(...batch);
    }
    const available=ranked.filter((item):item is RankedSample=>item!==null);
    const unavailableCount=ranked.length-available.length;
    const score=(fund:MutualFundSummary)=>{
      const metrics:[[number|null,number],[number|null,number],[number|null,number]]=[[fund.threeYear,1],[fund.fiveYear,.8],[fund.oneYear,.4]];
      const availableMetrics=metrics.filter((item):item is [number,number]=>typeof item[0]==="number"&&Number.isFinite(item[0]));
      const weight=availableMetrics.reduce((total,[,metricWeight])=>total+metricWeight,0);
      return weight?availableMetrics.reduce((total,[value,metricWeight])=>total+value*metricWeight,0)/weight:-Infinity;
    };
    if(pool.length>0&&available.length===0)throw new Error("Unable to retrieve NAV history for the eligible fund sample");
    const fresh=available.filter(({summary})=>summary.navAgeDays!==null&&summary.navAgeDays<=7);
    const staleCount=available.filter(({summary})=>summary.navAgeDays!==null&&summary.navAgeDays>7).length;
    const unknownAgeCount=available.filter(({summary})=>summary.navAgeDays===null).length;
    const categoryAverage=averageCategoryHistory(fresh);
    fresh.sort((a,b)=>score(b.summary)-score(a.summary)||a.summary.schemeName.localeCompare(b.summary.schemeName));
    const warnings=[
      unavailableCount?`NAV history could not be loaded for ${unavailableCount} of ${pool.length} sampled schemes.`:"",
      staleCount?`${staleCount} schemes with NAV data older than 7 days were excluded from rankings.`:"",
      unknownAgeCount?`${unknownAgeCount} schemes without a verifiable NAV date were excluded from rankings.`:""
    ].filter(Boolean);
    const payload:RankingPayload={
      funds:fresh.slice(0,10).map(({summary})=>summary),
      categoryAverage,
      warning:warnings.join(" ")||undefined,
      source:"MFAPI (api.mfapi.in)",
      lastUpdated:new Date().toISOString(),
      sampleSize:pool.length
    };
    rankingCache.set(rankingKey,{payload,expiresAt:Date.now()+RANKING_CACHE_TTL});
    if(rankingCache.size>6){
      const oldestKey=rankingCache.keys().next().value;
      if(oldestKey)rankingCache.delete(oldestKey);
    }
    return NextResponse.json(payload,{headers:rankingHeaders});
  }catch(error){
    return NextResponse.json({funds:[],source:"MFAPI",error:error instanceof Error?error.message:"Unable to retrieve fund data"},{status:502});
  }
}
