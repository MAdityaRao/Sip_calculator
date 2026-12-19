import {NextRequest,NextResponse} from "next/server";
import {getSchemeHistory,classifyCategory,inferAmc,calculateCagr,calculateNavAgeDays} from "@/lib/mfapi";

export async function GET(_request:NextRequest,{params}:{params:Promise<{schemeCode:string}>}){
  const {schemeCode}=await params; const code=Number(schemeCode);
  if(!/^\d+$/.test(schemeCode)||!Number.isSafeInteger(code)||code<=0) return NextResponse.json({error:"Invalid scheme code"},{status:400});
  try{
    const history=await getSchemeHistory(code); const latest=history.observations.at(-1)||null;
    return NextResponse.json({
      schemeCode:code,schemeName:history.name,amc:inferAmc(history.name),category:classifyCategory(history.name),
      direct:/direct/i.test(history.name),growth:/growth/i.test(history.name),latestNav:latest?.nav||null,
      navDate:latest?.date||null,navAgeDays:calculateNavAgeDays(latest?.date??null),oneYear:calculateCagr(history.observations,1),
      threeYear:calculateCagr(history.observations,3),fiveYear:calculateCagr(history.observations,5),
      tenYear:calculateCagr(history.observations,10),
      dataAvailability:{inceptionDate:history.observations[0]?.date||null,observations:history.observations.length},
      observations:history.observations,
      source:"MFAPI (api.mfapi.in)",lastUpdated:new Date().toISOString()
    },{headers:{"Cache-Control":"public,max-age=3600,s-maxage=3600,stale-while-revalidate=86400"}});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Unable to retrieve fund"},{status:502});}
}
