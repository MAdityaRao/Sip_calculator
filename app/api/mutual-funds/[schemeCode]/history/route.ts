import {NextRequest,NextResponse} from "next/server";
import {getSchemeHistory} from "@/lib/mfapi";

export async function GET(_request:NextRequest,{params}:{params:Promise<{schemeCode:string}>}){
  const {schemeCode}=await params; const code=Number(schemeCode);
  if(!/^\d+$/.test(schemeCode)||!Number.isSafeInteger(code)||code<=0) return NextResponse.json({error:"Invalid scheme code"},{status:400});
  try{const result=await getSchemeHistory(code);return NextResponse.json({...result,source:"MFAPI (api.mfapi.in)",lastUpdated:new Date().toISOString()},{headers:{ "Cache-Control":"public,max-age=3600,s-maxage=3600,stale-while-revalidate=86400"}});}
  catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Unable to retrieve NAV history"},{status:502});}
}
