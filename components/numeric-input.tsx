"use client";

import {useState} from "react";

type NumericInputProps={
  id:string;
  label:string;
  value:number;
  min:number;
  max:number;
  integer?:boolean;
  onChange:(value:number)=>void;
};

const formatNumber=(value:number)=>new Intl.NumberFormat("en-IN",{maximumFractionDigits:8}).format(value);

export function NumericInput({id,label,value,min,max,integer=false,onChange}:NumericInputProps){
  const [draft,setDraft]=useState(formatNumber(value));

  const commit=()=>{
    const parsed=Number(draft.replaceAll(",",""));
    if(!Number.isFinite(parsed)){
      setDraft(formatNumber(value));
      return;
    }
    const bounded=Math.min(max,Math.max(min,parsed));
    const next=integer?Math.trunc(bounded):bounded;
    onChange(next);
    setDraft(formatNumber(next));
  };

  return <input
    id={id}
    aria-label={label}
    className="input"
    type="text"
    inputMode={integer?"numeric":"decimal"}
    value={draft}
    onChange={event=>setDraft(event.target.value)}
    onBlur={commit}
    onKeyDown={event=>{if(event.key==="Enter")event.currentTarget.blur();}}
  />;
}
