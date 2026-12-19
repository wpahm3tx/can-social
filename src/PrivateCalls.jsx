import React,{createContext,useContext,useEffect,useRef,useState,useCallback,useMemo} from "react";
import {createPortal} from "react-dom";
const CallRoom=React.lazy(()=>import("./PrivateCallRoom.jsx"));
const Context=createContext({startCall:async()=>{},active:false});
export const usePrivateCall=()=>useContext(Context);
const check=r=>{if(r.error)throw r.error;return r.data};
export function PrivateCallProvider({db,user,children}){
 const uid=user.id,[call,setCall]=useState(null),[peerName,setPeerName]=useState(""),[connection,setConnection]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const ref=useRef(null),working=useRef(false),polling=useRef(false),mounted=useRef(true),revision=useRef(0);
 const replace=useCallback(next=>{const old=ref.current;if(old?.id===next?.id&&old?.status===next?.status&&old?.accepted_at===next?.accepted_at)return;ref.current=next;setCall(next)},[]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 async function poll(){if(polling.current||working.current||!mounted.current)return;polling.current=true;try{
 const prior=ref.current,version=revision.current;let data;
 if(prior){data=check(await db.from("social_v9_calls").select("*").eq("id",prior.id).maybeSingle())}
 else{if(document.hidden)return;const rows=check(await db.from("social_v9_calls").select("*").or("caller_id.eq."+uid+",callee_id.eq."+uid).in("status",["pending","accepted"]).gte("created_at",new Date(Date.now()-7200000).toISOString()).order("created_at",{ascending:false}).limit(10));data=rows.find(c=>c.status==="pending"?Date.now()-Date.parse(c.created_at)<60000:Date.now()-Date.parse(c.accepted_at)<7200000)}
 if(!mounted.current||working.current||version!==revision.current)return;
 if(data&&((data.status==="pending"&&Date.now()-Date.parse(data.created_at)>=60000)||(data.status==="accepted"&&Date.now()-Date.parse(data.accepted_at)>=7200000)||!["pending","accepted"].includes(data.status)))data=null;
 if(!data&&prior){setConnection(null);replace(null);setNotice("Arama sona erdi.");return}
 if(data)replace(data);
 }catch(e){if(mounted.current)setNotice(e.message)}finally{polling.current=false}}
 useEffect(()=>{poll();const timer=setInterval(poll,3000);document.addEventListener("visibilitychange",poll);return()=>{revision.current++;clearInterval(timer);document.removeEventListener("visibilitychange",poll)}},[db,uid]);
 const peer=call?(call.caller_id===uid?call.callee_id:call.caller_id):null;
 useEffect(()=>{let active=true;setPeerName("");if(peer)db.from("profiles").select("username").eq("id",peer).maybeSingle().then(r=>{if(active&&!r.error)setPeerName(r.data?.username||"kullanici")});return()=>{active=false}},[db,peer]);
 const transaction=useCallback(async fn=>{if(working.current)return;working.current=true;revision.current++;setBusy(true);setNotice("");try{await fn()}catch(e){if(mounted.current)setNotice(e.message||"Arama işlemi başarısız")}finally{working.current=false;if(mounted.current)setBusy(false)}},[]);
 const startCall=useCallback(async(target,mode)=>{if(ref.current||!target||target===uid)return;return transaction(async()=>{const row=check(await db.from("social_v9_calls").insert({caller_id:uid,callee_id:target,mode}).select("*").single());if(mounted.current)replace(row)})},[db,uid,replace,transaction]);
 async function status(next){return transaction(async()=>{const current=ref.current;if(!current)return;const row=check(await db.from("social_v9_calls").update({status:next}).eq("id",current.id).select("*").single());if(next==="accepted"){replace(row);return}setConnection(null);replace(null);if(next==="ended")await db.functions.invoke("v9-private-call",{body:{callId:current.id,action:"close"}}).catch(()=>{});})}
 async function join(){return transaction(async()=>{const current=ref.current;if(current?.status!=="accepted")return;const r=await db.functions.invoke("v9-private-call",{body:{callId:current.id,action:"join"}});if(r.error){let detail=r.error.message;try{detail=(await r.error.context.json()).error||detail}catch{}throw Error(detail)}if(!r.data?.token||!r.data?.url)throw Error(r.data?.error||"Arama hizmeti bağlantı vermedi");setConnection(r.data)})}
 const contextValue=useMemo(()=>({startCall,active:!!call,busy}),[startCall,!!call,busy]);
 return <Context.Provider value={contextValue}>{children}{(call||notice)&&createPortal(<div className={call?"cs9-call-overlay":"cs9-call-toast"} role={call?"dialog":"status"} aria-label={call?"Özel arama":undefined} aria-modal={call?true:undefined}><section className="cs9-call-card">{call&&<><h2>{call.mode==="video"?"📹 Görüntülü":"📞 Sesli"} arama</h2><p>@{peerName||"kullanici"}</p>{call.status==="pending"?(call.callee_id===uid?<div className="actions"><button disabled={busy} onClick={()=>status("accepted")}>Kabul et</button><button className="ghost" disabled={busy} onClick={()=>status("declined")}>Reddet</button></div>:<><p>Karşı taraf bekleniyor…</p><button className="ghost" disabled={busy} onClick={()=>status("cancelled")}>İptal et</button></>):connection?<React.Suspense fallback={<p>Arama hazırlanıyor…</p>}><CallRoom connection={connection} video={call.mode==="video"} onError={setNotice}/></React.Suspense>:<button disabled={busy} onClick={join}>Aramaya katıl (mikrofonu aç)</button>}{call.status==="accepted"&&<button className="cs9-call-end" disabled={busy} onClick={()=>status("ended")}>Aramayı bitir</button>}</>}{notice&&<p role="alert">{notice} <button className="plain" onClick={()=>setNotice("")}>✕</button></p>}</section></div>,document.body)}</Context.Provider>
}