import MutualFundExplorer from "@/components/mutual-fund-explorer";
export const metadata={title:"Mutual Fund Research - InvestScope"};
export const instant=false;
export default async function Page({searchParams}:{searchParams:Promise<{category?:string|string[]}>}){
  const params=await searchParams;
  const category=Array.isArray(params.category)?params.category[0]:params.category;
  return <MutualFundExplorer key={category||"default"} initialCategory={category}/>;
}
