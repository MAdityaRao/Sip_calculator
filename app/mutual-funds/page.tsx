import MutualFundExplorer from "@/components/mutual-fund-explorer";
export const metadata={title:"Mutual Fund Research - InvestScope"};
export const instant=false;
export default async function Page({searchParams}:{searchParams:Promise<{category?:string|string[];mode?:string|string[]}>}){
  const params=await searchParams;
  const category=Array.isArray(params.category)?params.category[0]:params.category;
  const mode=Array.isArray(params.mode)?params.mode[0]:params.mode;
  const initialSearchMode=mode==="nav";
  return <MutualFundExplorer key={`${category||"default"}:${initialSearchMode?"nav":"browse"}`} initialCategory={category} initialSearchMode={initialSearchMode}/>;
}
