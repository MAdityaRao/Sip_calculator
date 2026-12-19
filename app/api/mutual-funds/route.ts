import {NextRequest,NextResponse} from "next/server";
import {getSchemeList,getSchemeHistory,classifyCategory,inferAmc,calculateCagr,calculateNavAgeDays} from "@/lib/mfapi";
import type {MutualFundSummary} from "@/lib/types";

function sampleEvenly<T>(items:T[],limit:number){
  if(items.length<=limit)return items;
  return Array.from({length:limit},(_,index)=>items[Math.floor((index+.5)*items.length/limit)]);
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
    const pool=sampleEvenly(directGrowth.length?directGrowth:eligible,40);
    const ranked:(MutualFundSummary|null)[]=[];
    for(let offset=0;offset<pool.length;offset+=20){
      const batch=await Promise.all(pool.slice(offset,offset+20).map(async f=>{
        try{
          const history=await getSchemeHistory(f.schemeCode);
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
          return summary;
        }catch{return null;}
      }));
      ranked.push(...batch);
    }
    const available=ranked.filter((item):item is MutualFundSummary=>item!==null);
    const unavailableCount=ranked.length-available.length;
    const score=(fund:MutualFundSummary)=>{
      const metrics:[[number|null,number],[number|null,number],[number|null,number]]=[[fund.threeYear,1],[fund.fiveYear,.8],[fund.oneYear,.4]];
      const availableMetrics=metrics.filter((item):item is [number,number]=>typeof item[0]==="number"&&Number.isFinite(item[0]));
      const weight=availableMetrics.reduce((total,[,metricWeight])=>total+metricWeight,0);
      return weight?availableMetrics.reduce((total,[value,metricWeight])=>total+value*metricWeight,0)/weight:-Infinity;
    };
    if(pool.length>0&&available.length===0)throw new Error("Unable to retrieve NAV history for the eligible fund sample");
    const fresh=available.filter(fund=>fund.navAgeDays!==null&&fund.navAgeDays<=7);
    const staleCount=available.filter(fund=>fund.navAgeDays!==null&&fund.navAgeDays>7).length;
    const unknownAgeCount=available.filter(fund=>fund.navAgeDays===null).length;
    const fiveYearReturns=fresh
      .map(fund=>fund.fiveYear)
      .filter((value):value is number=>typeof value==="number"&&Number.isFinite(value));
    const categoryAverage=fiveYearReturns.length>=3?{
      annualizedReturn:fiveYearReturns.reduce((total,value)=>total+value,0)/fiveYearReturns.length,
      lookbackYears:5,
      fundCount:fiveYearReturns.length
    }:null;
    fresh.sort((a,b)=>score(b)-score(a)||a.schemeName.localeCompare(b.schemeName));
    const warnings=[
      unavailableCount?`NAV history could not be loaded for ${unavailableCount} of ${pool.length} sampled schemes.`:"",
      staleCount?`${staleCount} schemes with NAV data older than 7 days were excluded from rankings.`:"",
      unknownAgeCount?`${unknownAgeCount} schemes without a verifiable NAV date were excluded from rankings.`:""
    ].filter(Boolean);
    return NextResponse.json({funds:fresh.slice(0,10),categoryAverage,warning:warnings.join(" ")||undefined,source:"MFAPI (api.mfapi.in)",lastUpdated:new Date().toISOString(),sampleSize:pool.length    },{
      headers:{ "Cache-Control":"public,max-age=60,s-maxage=300,stale-while-revalidate=900"}
    });
  }catch(error){
    return NextResponse.json({funds:[],source:"MFAPI",error:error instanceof Error?error.message:"Unable to retrieve fund data"},{status:502});
  }
}
