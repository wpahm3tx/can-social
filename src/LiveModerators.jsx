import React,{useEffect,useState} from "react";
export default function LiveModerators({db,user,live,people=[]}){
const [rows,setRows]=useState([]),[target,setTarget]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
const host=live.user_id===user.id;
async function load(){const {data,error}=await db.from("social_v8_live_moderators").select("user_id").eq("live_id",live.id);if(error)setNotice(error.message);else setRows(data||[]);}
useEffect(()=>{load();},[db,live.id,user.id]);
async function change(id,enabled){setBusy(true);try{const {error}=await db.rpc("social_v8_set_moderator",{p_live:live.id,p_user:id,p_enabled:enabled});if(error)throw error;await load();setNotice("Moderatör ayarı kaydedildi.");}catch(e){setNotice(e.message)}finally{setBusy(false)}}
if(!host)return rows.some(r=>r.user_id===user.id)?<p>Yayın moderatörüsün.</p>:null;
return <section className="cs-v8-live-card"><h3>Yayın moderatörleri</h3><select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Kullanıcı seç</option>{people.filter(p=>p.id!==user.id).map(p=><option key={p.id} value={p.id}>{p.username}</option>)}</select><button disabled={!target||busy} onClick={()=>change(target,true)}>Moderatör ekle</button>{rows.map(r=><div key={r.user_id}>{people.find(p=>p.id===r.user_id)?.username||r.user_id} <button disabled={busy} onClick={()=>change(r.user_id,false)}>Kaldır</button></div>)}{notice&&<p role="status">{notice}</p>}</section>;
}
