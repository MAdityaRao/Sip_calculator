"use client";

import {useEffect,useRef,useState} from "react";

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
  const isEditing=useRef(false);

  useEffect(()=>{
    if(!isEditing.current)setDraft(formatNumber(value));
  },[value]);

  const parseDraft=(input:string)=>{
    const parsed=Number(input.replaceAll(",",""));
    if(!Number.isFinite(parsed))return null;
    const bounded=Math.min(max,Math.max(min,parsed));
    return integer?Math.trunc(bounded):bounded;
  };

  const commit=()=>{
    isEditing.current=false;
    const next=parseDraft(draft);
    if(next===null){
      setDraft(formatNumber(value));
      return;
    }
    onChange(next);
    setDraft(formatNumber(next));
  };

  const handleChange=(input:string)=>{
    setDraft(input);
    const next=parseDraft(input);
    if(next!==null)onChange(next);
  };

  return <input
    id={id}
    aria-label={label}
    className="input"
    type="text"
    inputMode={integer?"numeric":"decimal"}
    value={draft}
    onFocus={()=>{isEditing.current=true;}}
    onChange={event=>handleChange(event.target.value)}
    onBlur={commit}
    onKeyDown={event=>{if(event.key==="Enter")event.currentTarget.blur();}}
  />;
}
