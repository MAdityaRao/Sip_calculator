import {subtractUtcMonths} from "./dates";

export type NavObservation={date:string;nav:number};
export type InvestmentType="SIP"|"Lumpsum";
export type ProjectionKey="minimum"|"base"|"categoryAverage";
export type ProjectionScenario={key:ProjectionKey;label:string;rate:number};
export type ProjectionPoint={
  year:number;
  invested:number;
  minimum:number;
  base:number;
  categoryAverage:number;
};
export type HistoricalProjection={
  referenceRate:number;
  historyYears:number;
  historyStart:string;
  historyEnd:string;
  coversRequestedHistory:boolean;
  invested:number;
  scenarios:ProjectionScenario[];
  points:ProjectionPoint[];
};

const clampRate=(rate:number)=>Math.max(-99,Math.min(100,rate));

export function projectFromHistoricalNav(
  observations:NavObservation[],
  amount:number,
  years:number,
  investmentType:InvestmentType,
  categoryAverageRate:number|null
):HistoricalProjection|null {
  if(!Number.isFinite(amount)||amount<=0||!Number.isInteger(years)||years<=0)return null;

  const validObservations=observations
    .filter(observation=>Number.isFinite(Date.parse(observation.date))&&Number.isFinite(observation.nav)&&observation.nav>0)
    .sort((a,b)=>a.date.localeCompare(b.date));
  if(validObservations.length<2)return null;

  const monthlyMap=new Map<string,NavObservation>();
  validObservations.forEach(observation=>{
    const date=new Date(observation.date);
    monthlyMap.set(`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,"0")}`,observation);
  });
  const monthlyHistory=[...monthlyMap.values()].sort((a,b)=>a.date.localeCompare(b.date));
  if(monthlyHistory.length<2)return null;

  const latest=monthlyHistory.at(-1)!;
  const requestedStart=subtractUtcMonths(new Date(latest.date),years*12);
  const firstInRange=monthlyHistory.findIndex(observation=>new Date(observation.date)>=requestedStart);
  const startIndex=firstInRange<0?0:Math.max(0,firstInRange-1);
  const historyWindow=monthlyHistory.slice(startIndex);
  if(historyWindow.length<2)return null;

  const start=historyWindow[0];
  const monthlyReturns=historyWindow.slice(1).map((observation,index)=>observation.nav/historyWindow[index].nav);
  const historyYears=(new Date(latest.date).getTime()-new Date(start.date).getTime())/86400000/365.25;
  if(historyYears<=0||monthlyReturns.some(value=>!Number.isFinite(value)||value<=0))return null;

  const referenceRate=(Math.pow(latest.nav/start.nav,1/historyYears)-1)*100;
  if(!Number.isFinite(referenceRate))return null;
  const coversRequestedHistory=new Date(monthlyHistory[0].date)<=requestedStart;
  const usableCategoryRate=typeof categoryAverageRate==="number"&&Number.isFinite(categoryAverageRate)
    ?clampRate(categoryAverageRate)
    :null;
  if(!coversRequestedHistory&&usableCategoryRate===null)return null;

  const scenarios:ProjectionScenario[]=[];
  if(coversRequestedHistory){
    const spread=Math.max(2,Math.abs(referenceRate)*0.4);
    scenarios.push(
      {key:"minimum",label:"Minimum",rate:clampRate(referenceRate-spread)},
      {key:"base",label:"Base case",rate:clampRate(referenceRate)}
    );
    if(usableCategoryRate!==null){
      scenarios.push({key:"categoryAverage",label:"Category average",rate:usableCategoryRate});
    }
  }else if(usableCategoryRate!==null){
    const categorySpread=Math.max(2,Math.abs(usableCategoryRate)*0.4);
    scenarios.push(
      {key:"minimum",label:"Minimum (category-based)",rate:clampRate(usableCategoryRate-categorySpread)},
      {key:"categoryAverage",label:"Category average",rate:usableCategoryRate}
    );
  }

  const states:Record<ProjectionKey,{nav:number;units:number}>={
    minimum:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0},
    base:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0},
    categoryAverage:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0}
  };
  const points:ProjectionPoint[]=[{
    year:0,
    invested:investmentType==="SIP"?0:amount,
    minimum:investmentType==="SIP"?0:amount,
    base:investmentType==="SIP"?0:amount,
    categoryAverage:investmentType==="SIP"?0:amount
  }];

  for(let month=1;month<=years*12;month++){
    const historicalReturn=monthlyReturns[(month-1)%monthlyReturns.length];
    const point:ProjectionPoint={
      year:month/12,
      invested:investmentType==="SIP"?amount*month:amount,
      minimum:0,
      base:0,
      categoryAverage:0
    };

    scenarios.forEach(scenario=>{
      const state=states[scenario.key];
      if(investmentType==="SIP")state.units+=amount/state.nav;
      if(scenario.key==="categoryAverage"||!coversRequestedHistory){
        state.nav*=Math.pow(1+scenario.rate/100,1/12);
      }else{
        const monthlyAdjustment=Math.exp((scenario.rate-referenceRate)/1200);
        state.nav*=historicalReturn*monthlyAdjustment;
      }
      point[scenario.key]=state.units*state.nav;
    });

    points.push(point);
  }

  return{
    referenceRate,
    historyYears,
    historyStart:start.date,
    historyEnd:latest.date,
    coversRequestedHistory,
    invested:investmentType==="SIP"?amount*years*12:amount,
    scenarios,
    points
  };
}
