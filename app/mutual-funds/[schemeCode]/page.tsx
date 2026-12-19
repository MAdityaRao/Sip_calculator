import FundDetail from "@/components/fund-detail";
export const metadata={title:"Mutual Fund Details - InvestScope"};
export const instant=false;
export default async function Page({params}:{params:Promise<{schemeCode:string}>}){const {schemeCode}=await params;return <FundDetail schemeCode={schemeCode}/>;}
