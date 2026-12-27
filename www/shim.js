"use strict";
// Stands in for the Claude runtime: storage on this device, AI through /api/ai.
(()=>{
 const open=new Promise((ok,no)=>{const r=indexedDB.open("nvm",1);r.onupgradeneeded=()=>r.result.createObjectStore("docs");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
 const run=async(mode,fn)=>{const db=await open;return new Promise((ok,no)=>{const t=db.transaction("docs",mode),out=fn(t.objectStore("docs"));t.oncomplete=()=>ok(out);t.onerror=t.onabort=()=>no(t.error);});};
 const col={
  doc:id=>({set:d=>run("readwrite",s=>{s.put(d,id);}),delete:()=>run("readwrite",s=>{s.delete(id);})}),
  get:async()=>{const out=await run("readonly",s=>({k:s.getAllKeys(),v:s.getAll()}));return {docs:out.k.result.map((id,i)=>({id,data:()=>out.v.result[i]}))};}
 };
 const fail=(code,message)=>{throw {code,message};};
 async function call(input,json,o){
  let pass="";try{pass=localStorage.nvmPass||"";}catch{}
  if(!pass){pass=(prompt("Enter your Nvm passcode")||"").trim();if(!pass)fail("not_granted","A passcode is needed to use the AI.");}
  let r;try{r=await fetch("api/ai",{method:"POST",signal:o.signal,headers:{"content-type":"application/json","x-pass":pass},body:JSON.stringify({input,json})});}
  catch(e){fail(e.name==="AbortError"?"cancelled":"upstream_error",e.name==="AbortError"?"Stopped.":"No connection. Check your internet.");}
  const d=await r.json().catch(()=>({}));
  if(r.status===401){try{delete localStorage.nvmPass;}catch{}fail("upstream_error","Wrong passcode. Try again.");}
  if(!r.ok||!d.text)fail("upstream_error",d.error||"The AI did not reply. Try again.");
  try{localStorage.nvmPass=pass;}catch{}
  return d.text;
 }
 const sample=async(input,o={})=>{const text=await call(input,false,o);o.onText&&o.onText({text,delta:text});return {text};};
 sample.json=async(input,o={})=>{const t=await call(input,true,o);try{return JSON.parse(t.slice(t.indexOf("{"),t.lastIndexOf("}")+1));}catch{fail("invalid_json","Bad analysis reply.");}};
 window.claude={use:async n=>({db:{collection:()=>col},user:{id:async()=>"me"},sample})[n]||null};
 addEventListener("beforeinstallprompt",e=>{e.preventDefault();window.installApp=async()=>{e.prompt();await e.userChoice;window.installApp=null;};});
 if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
 navigator.storage?.persist?.();
})();
