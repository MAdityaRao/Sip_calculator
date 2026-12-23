import {calculateLumpsum,calculateSip,calculateTarget} from "./calculators";

export type InvestmentMode="sip"|"lumpsum";
export type CapitalGainLot={gain:number;holdingMonths:number};
export type MutualFundTaxProfile={
  kind:"equity"|"specified-debt"|"other-non-equity"|"review";
  label:string;
  holdingPeriodMonths:number;
  idcw:boolean;
  listed:boolean;
  note?:string;
};

export type MutualFundTaxEstimate={
  shortTermGain:number;
  longTermGain:number;
  taxableShortTermGain:number;
  taxableLongTermGain:number;
  shortTermTax:number;
  longTermTax:number;
  cess:number;
  stampDuty:number;
  stt:number;
  totalTax:number;
  afterTaxValue:number;
  netProfit:number;
};

const LTCG_EXEMPTION=125_000;
const EQUITY_STCG_RATE=.2;
const LTCG_RATE=.125;
const HEALTH_AND_EDUCATION_CESS=.04;
const STAMP_DUTY_RATE=.00005;
const EQUITY_REDEMPTION_STT_RATE=.00001;

const profile=(kind:MutualFundTaxProfile["kind"],label:string,holdingPeriodMonths:number,idcw:boolean,listed=false,note?:string):MutualFundTaxProfile=>({
  kind,label,holdingPeriodMonths,idcw,listed,note
});

export function resolveMutualFundTaxProfile(schemeName:string):MutualFundTaxProfile{
  const name=schemeName.toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
  const idcw=/\b(idcw|dividend payout|dividend reinvestment|dividend option|payout option)\b/.test(name);
  const listed=/\b(etf|exchange traded)\b/.test(name);
  const international=/\b(international|global|overseas|foreign|nasdaq|s and p 500|us equity|us fund)\b/.test(name);
  const commodity=/\b(gold|silver|commodity|commodities)\b/.test(name);

  if(international||commodity){
    return profile(
      "other-non-equity",
      international?"International / global fund":"Gold / commodity fund",
      listed?12:24,
      idcw,
      listed,
      "Classification is inferred from the scheme name; verify the scheme’s listing and tax status."
    );
  }
  if(/\b(conservative hybrid|debt|liquid|money market|gilt|bond|credit risk|banking and psu|overnight|ultra short|low duration|short duration|medium duration|long duration|floater|fixed maturity|dynamic bond|corporate bond|medium to long duration)\b/.test(name)){
    return profile("specified-debt","Specified debt / money-market fund",0,idcw,false,"Assumes new purchases made on or after 1 April 2023.");
  }
  if(/\b(aggressive hybrid|equity savings|arbitrage|small cap|mid cap|large cap|flexi cap|multi cap|large and mid cap|elss|tax saver|focused|sectoral|thematic|dividend yield|value fund|contra|nifty|sensex|equity index|equity fund|equity)\b/.test(name)){
    return profile("equity","Equity-oriented fund",12,idcw,false,"Equity-oriented status is inferred from the scheme name; confirm domestic-equity exposure in the latest factsheet.");
  }
  if(/\b(balanced hybrid)\b/.test(name)){
    return profile("other-non-equity","Balanced hybrid fund",24,idcw,false,"Assumes the scheme is not classified as equity-oriented or a specified debt fund.");
  }
  if(/\b(dynamic asset allocation|balanced advantage|multi asset|hybrid|asset allocation)\b/.test(name)){
    return profile("review","Hybrid / multi-asset: holdings need verification",0,idcw,false,"Equity exposure and statutory classification cannot be reliably determined from the scheme name alone.");
  }

  return profile("review","Tax classification needs verification",0,idcw,false,"This scheme name does not provide enough information to determine its tax classification.");
}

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
  taxProfile:MutualFundTaxProfile,
  marginalTaxRate=30
):MutualFundTaxEstimate|null{
  if(taxProfile.kind==="review")return null;

  const holdingPeriodMonths=taxProfile.kind==="equity"?12:taxProfile.kind==="other-non-equity"?taxProfile.holdingPeriodMonths:0;
  const shortTermGain=taxProfile.kind==="specified-debt"
    ?lots.reduce((sum,lot)=>sum+lot.gain,0)
    :lots.filter(lot=>lot.holdingMonths<=holdingPeriodMonths).reduce((sum,lot)=>sum+lot.gain,0);
  const longTermGain=taxProfile.kind==="specified-debt"
    ?0
    :lots.filter(lot=>lot.holdingMonths>holdingPeriodMonths).reduce((sum,lot)=>sum+lot.gain,0);
  let taxableShortTermGain=0;
  let taxableLongTermGain=0;
  let shortTermTax=0;
  let longTermTax=0;

  if(taxProfile.kind==="equity"){
    const shortTermLoss=Math.max(0,-shortTermGain);
    taxableShortTermGain=Math.max(0,shortTermGain);
    taxableLongTermGain=Math.max(0,longTermGain-shortTermLoss-LTCG_EXEMPTION);
    shortTermTax=taxableShortTermGain*EQUITY_STCG_RATE;
    longTermTax=taxableLongTermGain*LTCG_RATE;
  }else if(taxProfile.kind==="specified-debt"){
    taxableShortTermGain=Math.max(0,shortTermGain);
    shortTermTax=taxableShortTermGain*Math.max(0,Math.min(100,marginalTaxRate))/100;
  }else{
    const shortTermLoss=Math.max(0,-shortTermGain);
    taxableShortTermGain=Math.max(0,shortTermGain);
    taxableLongTermGain=Math.max(0,longTermGain-shortTermLoss);
    shortTermTax=taxableShortTermGain*Math.max(0,Math.min(100,marginalTaxRate))/100;
    longTermTax=taxableLongTermGain*LTCG_RATE;
  }

  const cess=(shortTermTax+longTermTax)*HEALTH_AND_EDUCATION_CESS;
  const totalTax=shortTermTax+longTermTax+cess;
  const stampDuty=Math.max(0,invested)*STAMP_DUTY_RATE;
  const stt=taxProfile.kind==="equity"?Math.max(0,total)*EQUITY_REDEMPTION_STT_RATE:0;
  const afterTaxValue=total-totalTax-stt-stampDuty;
  return {
    shortTermGain,
    longTermGain,
    taxableShortTermGain,
    taxableLongTermGain,
    shortTermTax,
    longTermTax,
    cess,
    stampDuty,
    stt,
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
  taxProfile:MutualFundTaxProfile,
  marginalTaxRate:number
):MutualFundTaxEstimate|null{
  const duration=Math.max(0,Math.floor(Number.isFinite(durationMonths)?durationMonths:0));
  const invested=mode==="sip"?Math.max(0,Number.isFinite(amount)?amount:0)*duration:amount;
  return estimateMutualFundTax(
    invested,
    total,
    createInvestmentTaxLots(amount,total,mode,duration,annualReturnRate),
    taxProfile,
    marginalTaxRate
  );
}

export function calculateTaxAdjustedTarget(
  target:number,
  annualReturnRate:number,
  years:number,
  mode:InvestmentMode,
  taxProfile:MutualFundTaxProfile,
  marginalTaxRate:number
){
  const safeTarget=Math.max(0,Number.isFinite(target)?target:0);
  const baseline=calculateTarget(safeTarget,annualReturnRate,years,mode);
  if(taxProfile.kind==="review"){
    const gross=mode==="sip"
      ?calculateSip(baseline.required,annualReturnRate,years)
      :calculateLumpsum(baseline.required,annualReturnRate,years);
    return {...gross,required:baseline.required,tax:null};
  }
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
      taxProfile,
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
  for(let attempt=0;attempt<64&&((evaluate(upper).tax?.afterTaxValue??0)<safeTarget);attempt++){
    upper*=2;
  }
  for(let attempt=0;attempt<64;attempt++){
    const midpoint=(lower+upper)/2;
    if((evaluate(midpoint).tax?.afterTaxValue??0)>=safeTarget)upper=midpoint;
    else lower=midpoint;
  }

  const {gross,tax}=evaluate(upper);
  return {...gross,required:upper,tax};
}
