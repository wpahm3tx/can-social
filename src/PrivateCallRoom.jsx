import React,{useState} from "react";
import {LiveKitRoom,RoomAudioRenderer,StartAudio,useLocalParticipant,useTracks,VideoTrack,useConnectionState} from "@livekit/components-react";
import {Track} from "livekit-client";
import "@livekit/components-styles";
function Controls({video,onError}){
 const {localParticipant,isMicrophoneEnabled,isCameraEnabled}=useLocalParticipant();
 const tracks=useTracks([Track.Source.Camera]);const state=useConnectionState();const [busy,setBusy]=useState(false);
 async function toggle(type){setBusy(true);try{if(type==="mic")await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);else await localParticipant.setCameraEnabled(!isCameraEnabled)}catch(e){onError(e.message)}finally{setBusy(false)}}
 return <><small>Bağlantı: {state}</small>{video&&<div className="cs9-call-videos">{tracks.map(t=><div key={t.participant.identity+":"+t.source}><VideoTrack trackRef={t}/><small>{t.participant.isLocal?"Sen":"Konuk"}</small></div>)}</div>}<div className="actions"><button className="ghost" disabled={busy} onClick={()=>toggle("mic")}>{isMicrophoneEnabled?"Mikrofonu kapat":"Mikrofonu aç"}</button>{video&&<button className="ghost" disabled={busy} onClick={()=>toggle("camera")}>{isCameraEnabled?"Kamerayı kapat":"Kamerayı aç"}</button>}</div><StartAudio label="Sesi etkinleştir"/><RoomAudioRenderer/></>
}
export default function PrivateCallRoom({connection,video,onError}){return <LiveKitRoom token={connection.token} serverUrl={connection.url} connect audio video={false} onError={e=>onError(e.message)}><Controls video={video} onError={onError}/></LiveKitRoom>}
