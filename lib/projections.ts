import {subtractUtcMonths} from "./dates";
import type {CategoryAverage} from "./types";
import type {CapitalGainLot} from "./tax";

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
  taxLots:Partial<Record<ProjectionKey,CapitalGainLot[]>>;
};

const clampRate=(rate:number)=>Math.max(-99,Math.min(100,rate));

function hasCategoryPattern(value:CategoryAverage|null):value is CategoryAverage{
  return value!==null&&Number.isFinite(value.annualizedReturn)&&Array.isArray(value.monthlyReturns)
    &&value.monthlyReturns.length>=12&&value.monthlyReturns.every(factor=>Number.isFinite(factor)&&factor>0);
}

export function projectFromHistoricalNav(
  observations:NavObservation[],
  amount:number,
  years:number,
  investmentType:InvestmentType,
  categoryAverage:CategoryAverage|null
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
  const coversRequestedHistory=new Date(monthlyHistory[0].date)<=requestedStart;
  const requiredObservations=years*12+1;
  const startIndex=Math.max(0,monthlyHistory.length-requiredObservations);
  const historyWindow=monthlyHistory.slice(startIndex);
  if(historyWindow.length<2)return null;

  const start=historyWindow[0];
  const monthlyReturns=historyWindow.slice(1).map((observation,index)=>observation.nav/historyWindow[index].nav);
  const historyYears=(new Date(latest.date).getTime()-new Date(start.date).getTime())/86400000/365.25;
  if(historyYears<=0||monthlyReturns.some(value=>!Number.isFinite(value)||value<=0))return null;

  const referenceRate=(Math.pow(latest.nav/start.nav,1/historyYears)-1)*100;
  if(!Number.isFinite(referenceRate))return null;
  const usableCategoryAverage=hasCategoryPattern(categoryAverage)?categoryAverage:null;
  const usableCategoryRate=usableCategoryAverage?clampRate(usableCategoryAverage.annualizedReturn):null;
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

  const scenarioReturns:Partial<Record<ProjectionKey,number[]>>={};
  for(const scenario of scenarios){
    if(scenario.key==="base"){
      scenarioReturns.base=monthlyReturns;
      continue;
    }
    const sourceReturns=scenario.key==="categoryAverage"||!coversRequestedHistory
      ?usableCategoryAverage?.monthlyReturns
      :monthlyReturns;
    if(!sourceReturns)return null;
    scenarioReturns[scenario.key]=normalizeReturnsToRate(sourceReturns,scenario.rate);
  }

  const states:Record<ProjectionKey,{nav:number;units:number}>={
    minimum:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0},
    base:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0},
    categoryAverage:{nav:latest.nav,units:investmentType==="Lumpsum"?amount/latest.nav:0}
  };
  const investmentLots:Record<ProjectionKey,{amount:number;units:number;holdingMonths:number}[]>={
    minimum:[],
    base:[],
    categoryAverage:[]
  };
  if(investmentType==="Lumpsum"){
    for(const scenario of scenarios){
      investmentLots[scenario.key].push({amount,units:amount/latest.nav,holdingMonths:years*12});
    }
  }
  const points:ProjectionPoint[]=[{
    year:0,
    invested:investmentType==="SIP"?0:amount,
    minimum:investmentType==="SIP"?0:amount,
    base:investmentType==="SIP"?0:amount,
    categoryAverage:investmentType==="SIP"?0:amount
  }];

  for(let month=1;month<=years*12;month++){
    const point:ProjectionPoint={
      year:month/12,
      invested:investmentType==="SIP"?amount*month:amount,
      minimum:0,
      base:0,
      categoryAverage:0
    };

    for(const scenario of scenarios){
      const state=states[scenario.key];
      if(investmentType==="SIP"){
        const units=amount/state.nav;
        investmentLots[scenario.key].push({amount,units,holdingMonths:years*12-month+1});
        state.units+=units;
      }
      const returns=scenarioReturns[scenario.key];
      if(!returns?.length)return null;
      state.nav*=returns[(month-1)%returns.length];
      point[scenario.key]=state.units*state.nav;
    }

    points.push(point);
  }

  const taxLots:Partial<Record<ProjectionKey,CapitalGainLot[]>>={};
  for(const scenario of scenarios){
    const finalNav=states[scenario.key].nav;
    taxLots[scenario.key]=investmentLots[scenario.key].map(lot=>({
      gain:lot.units*finalNav-lot.amount,
      holdingMonths:lot.holdingMonths
    }));
  }

  return{
    referenceRate,
    historyYears,
    historyStart:start.date,
    historyEnd:latest.date,
    coversRequestedHistory,
    invested:investmentType==="SIP"?amount*years*12:amount,
    scenarios,
    points,
    taxLots
  };
}

function normalizeReturnsToRate(monthlyReturns:number[],annualRate:number){
  const averageMonthlyLog=monthlyReturns.reduce((total,factor)=>total+Math.log(factor),0)/monthlyReturns.length;
  const targetMonthlyLog=Math.log1p(annualRate/100)/12;
  const adjustment=Math.exp(targetMonthlyLog-averageMonthlyLog);
  return monthlyReturns.map(factor=>factor*adjustment);
}
