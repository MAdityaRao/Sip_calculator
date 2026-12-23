export type SipResult = { invested:number; total:number; profit:number; yearly:{year:number; invested:number; value:number}[] };

export function calculateSip(amount:number, rate:number, years:number):SipResult {
  const safeAmount=Math.max(0,Number.isFinite(amount)?amount:0);
  const safeRate=Math.max(0,Math.min(100,Number.isFinite(rate)?rate:0));
  const safeYears=Math.max(0,Math.min(100,Math.floor(Number.isFinite(years)?years:0)));
  const monthlyRate=safeRate/1200; const months=safeYears*12;
  const total=monthlyRate===0 ? safeAmount*months : safeAmount*((Math.pow(1+monthlyRate,months)-1)/monthlyRate)*(1+monthlyRate);
  const invested=safeAmount*months;
  const yearly=Array.from({length:safeYears},(_,i)=>{
    const n=(i+1)*12;
    const value=monthlyRate===0?safeAmount*n:safeAmount*((Math.pow(1+monthlyRate,n)-1)/monthlyRate)*(1+monthlyRate);
    return {year:i+1,invested:safeAmount*n,value};
  });
  return {invested,total,profit:total-invested,yearly};
}

export function calculateLumpsum(amount:number, rate:number, years:number) {
  const safeAmount=Math.max(0,Number.isFinite(amount)?amount:0);
  const safeRate=Math.max(-100,Math.min(100,Number.isFinite(rate)?rate:0));
  const safeYears=Math.max(0,Math.min(100,Math.floor(Number.isFinite(years)?years:0)));
  const total=safeAmount*Math.pow(1+safeRate/100,safeYears);
  const yearly=Array.from({length:safeYears},(_,i)=>({year:i+1,invested:safeAmount,value:safeAmount*Math.pow(1+safeRate/100,i+1)}));
  return {invested:safeAmount,total,profit:total-safeAmount,yearly};
}

export function calculateTarget(target:number,rate:number,years:number,mode:"sip"|"lumpsum") {
  const safeTarget=Math.max(0,Number.isFinite(target)?target:0);
  const safeRate=Math.max(-100,Math.min(100,Number.isFinite(rate)?rate:0));
  const safeYears=Math.max(0,Math.min(100,Math.floor(Number.isFinite(years)?years:0)));
  if(mode==="lumpsum"){
    const growthFactor=Math.pow(1+safeRate/100,safeYears);
    const required=growthFactor>0?safeTarget/growthFactor:safeTarget===0?0:Infinity;
    return {required,invested:required,total:safeTarget,profit:safeTarget-required};
  }
  const months=safeYears*12, r=safeRate/1200;
  const factor=r===0?months:((Math.pow(1+r,months)-1)/r)*(1+r);
  const required=factor>0?safeTarget/factor:0;
  const invested=required*months;
  return {required,invested,total:safeTarget,profit:safeTarget-invested};
}

export function calculateNav(amount:number,currentNav:number,expectedNav:number) {
  const safeAmount=Math.max(0,Number.isFinite(amount)?amount:0);
  const safeCurrentNav=Math.max(.0001,Number.isFinite(currentNav)?currentNav:.0001);
  const safeExpectedNav=Math.max(0,Number.isFinite(expectedNav)?expectedNav:0);
  const units=safeCurrentNav>0?safeAmount/safeCurrentNav:0;
  const total=units*safeExpectedNav;
  return {units,total,invested:safeAmount,profit:total-safeAmount,navChange:(safeExpectedNav/safeCurrentNav-1)*100};
}
