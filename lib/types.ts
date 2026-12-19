export type NavObservation={date:string;nav:number};
export type CategoryAverage={annualizedReturn:number;lookbackYears:number;fundCount:number;monthlyReturns:number[]};
export type MutualFundSummary={
  schemeCode:number;schemeName:string;amc:string|null;latestNav:number|null;navDate:string|null;
  navAgeDays:number|null;
  category:string|null;direct:boolean|null;growth:boolean|null;oneYear:number|null;
  threeYear:number|null;fiveYear:number|null;tenYear:number|null;volatility:number|null;
};
