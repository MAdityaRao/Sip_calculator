import {calculateLumpsum,calculateSip,calculateTarget} from "./calculators";

export type MutualFundTaxType="equity"|"non-equity";
export type InvestmentMode="sip"|"lumpsum";
export type CapitalGainLot={gain:number;holdingMonths:number};

export type MutualFundTaxEstimate={
  shortTermGain:number;
  longTermGain:number;
  taxableShortTermGain:number;
  taxableLongTermGain:number;
  shortTermTax:number;
  longTermTax:number;
  cess:number;
  totalTax:number;
  afterTaxValue:number;
  netProfit:number;
};

const LTCG_EXEMPTION=125_000;
const EQUITY_STCG_RATE=.2;
const EQUITY_LTCG_RATE=.125;
const HEALTH_AND_EDUCATION_CESS=.04;

export function createInvestmentTaxLots(
  amount:number,
  total:number,
  mode:InvestmentMode,
  durationMonths:number,
  annualReturnRate:number
):CapitalGainLot[]{
  const safeAmount=Math.max(0,Number.isFinite(amount)?amount:0);
  const months=Math.max(0,Math.floor(Number.isFinite(durationMonths)?durationMonths:0));
  if(mode==="lumpsum"||months===0){
    return [{gain:total-safeAmount,holdingMonths:months}];
  }

  const monthlyRate=Math.max(-100,Math.min(100,Number.isFinite(annualReturnRate)?annualReturnRate:0))/1200;
  return Array.from({length:months},(_,index)=>{
    const holdingMonths=months-index;
    const value=safeAmount*Math.pow(1+monthlyRate,holdingMonths);
    return {gain:value-safeAmount,holdingMonths};
  });
}

export function estimateMutualFundTax(
  invested:number,
  total:number,
  lots:CapitalGainLot[],
  taxType:MutualFundTaxType,
  marginalTaxRate=30
):MutualFundTaxEstimate{
  const shortTermGain=lots.filter(lot=>lot.holdingMonths<=12).reduce((sum,lot)=>sum+lot.gain,0);
  const longTermGain=lots.filter(lot=>lot.holdingMonths>12).reduce((sum,lot)=>sum+lot.gain,0);
  let taxableShortTermGain=0;
  let taxableLongTermGain=0;
  let shortTermTax=0;
  let longTermTax=0;

  if(taxType==="equity"){
    taxableShortTermGain=Math.max(0,shortTermGain);
    const shortTermLoss=Math.max(0,-shortTermGain);
    taxableLongTermGain=Math.max(0,longTermGain-shortTermLoss-LTCG_EXEMPTION);
    shortTermTax=taxableShortTermGain*EQUITY_STCG_RATE;
    longTermTax=taxableLongTermGain*EQUITY_LTCG_RATE;
  }else{
    taxableShortTermGain=Math.max(0,shortTermGain+longTermGain);
    shortTermTax=taxableShortTermGain*Math.max(0,Math.min(100,marginalTaxRate))/100;
  }

  const cess=(shortTermTax+longTermTax)*HEALTH_AND_EDUCATION_CESS;
  const totalTax=shortTermTax+longTermTax+cess;
  const afterTaxValue=total-totalTax;
  return {
    shortTermGain,
    longTermGain,
    taxableShortTermGain,
    taxableLongTermGain,
    shortTermTax,
    longTermTax,
    cess,
    totalTax,
    afterTaxValue,
    netProfit:afterTaxValue-invested
  };
}

export function estimateInvestmentTax(
  amount:number,
  total:number,
  mode:InvestmentMode,
  durationMonths:number,
  annualReturnRate:number,
  taxType:MutualFundTaxType,
  marginalTaxRate:number
):MutualFundTaxEstimate{
  const duration=Math.max(0,Math.floor(Number.isFinite(durationMonths)?durationMonths:0));
  const invested=mode==="sip"?Math.max(0,Number.isFinite(amount)?amount:0)*duration:amount;
  return estimateMutualFundTax(
    invested,
    total,
    createInvestmentTaxLots(amount,total,mode,duration,annualReturnRate),
    taxType,
    marginalTaxRate
  );
}

export function calculateTaxAdjustedTarget(
  target:number,
  annualReturnRate:number,
  years:number,
  mode:InvestmentMode,
  taxType:MutualFundTaxType,
  marginalTaxRate:number
){
  const safeTarget=Math.max(0,Number.isFinite(target)?target:0);
  const baseline=calculateTarget(safeTarget,annualReturnRate,years,mode);
  const evaluate=(amount:number)=>{
    const gross=mode==="sip"
      ?calculateSip(amount,annualReturnRate,years)
      :calculateLumpsum(amount,annualReturnRate,years);
    const tax=estimateInvestmentTax(
      amount,
      gross.total,
      mode,
      years*12,
      annualReturnRate,
      taxType,
      marginalTaxRate
    );
    return {gross,tax};
  };

  if(safeTarget===0){
    const {gross,tax}=evaluate(0);
    return {...gross,required:0,tax};
  }

  let lower=0;
  let upper=Number.isFinite(baseline.required)&&baseline.required>0?baseline.required:1;
  for(let attempt=0;attempt<64&&evaluate(upper).tax.afterTaxValue<safeTarget;attempt++){
    upper*=2;
  }
  for(let attempt=0;attempt<64;attempt++){
    const midpoint=(lower+upper)/2;
    if(evaluate(midpoint).tax.afterTaxValue>=safeTarget)upper=midpoint;
    else lower=midpoint;
  }

  const {gross,tax}=evaluate(upper);
  return {...gross,required:upper,tax};
}
