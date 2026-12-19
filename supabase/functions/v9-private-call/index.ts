import {createClient} from "npm:@supabase/supabase-js@2.49.0";
import {AccessToken,RoomServiceClient,TrackSource} from "npm:livekit-server-sdk@2.20.1";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return response({error:"Geçersiz istek"},405);
 try{
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer "))return response({error:"Oturum gerekli"},401);
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:userData,error:userError}=await db.auth.getUser(auth.slice(7));
 if(userError||!userData.user)return response({error:"Oturum geçersiz"},401);
 const uid=userData.user.id;
 const {callId,action}=await req.json();
 if(typeof callId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(callId))return response({error:"Geçersiz arama"},400);
 const {data:call,error}=await db.from("social_v9_calls").select("id,caller_id,callee_id,status,mode,accepted_at").eq("id",callId).maybeSingle();
 if(error||!call||![call.caller_id,call.callee_id].includes(uid))return response({error:"Arama bulunamadı"},404);
 const url=Deno.env.get("LIVEKIT_URL"),key=Deno.env.get("LIVEKIT_API_KEY"),secret=Deno.env.get("LIVEKIT_API_SECRET");
 if(!url||!key||!secret)return response({error:"Arama hizmeti yapılandırılmadı"},503);
 const room="can-social-private-"+call.id;
 if(action==="close"){
 if(!["ended","cancelled","declined"].includes(call.status))return response({error:"Arama henüz kapanmadı"},409);
 const server=new RoomServiceClient(url.replace(/^wss:/,"https:"),key,secret);
 const rooms=await server.listRooms([room]);if(rooms.length)await server.deleteRoom(room);
 return response({success:true});
 }
 if(action!=="join"||call.status!=="accepted"||!call.accepted_at||Date.now()-Date.parse(call.accepted_at)>7200000)return response({error:"Arama aktif değil"},409);
 const peer=call.caller_id===uid?call.callee_id:call.caller_id;
 const blocked=await db.rpc("social_block_exists",{p_user:peer});if(blocked.error||blocked.data!==false)return response({error:"Arama erişimi yok"},403);
 const token=new AccessToken(key,secret,{identity:uid,ttl:"90s"});
 token.addGrant({roomJoin:true,room,canPublish:true,canSubscribe:true,canPublishData:false,canPublishSources:call.mode==="video"?[TrackSource.MICROPHONE,TrackSource.CAMERA]:[TrackSource.MICROPHONE]});
 return response({url,token:await token.toJwt(),mode:call.mode});
 }catch(e){console.error("Private call request failed",e);return response({error:"Arama sunucusu hatası"},500)}
});