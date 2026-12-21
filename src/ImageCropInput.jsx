import React, {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";

export default function ImageCropInput({onCrop, disabled, label="Fotoğraf seç", width=512, height=512, round=false}) {
  const input=useRef(null), canvas=useRef(null), drag=useRef(null);
  const [image,setImage]=useState(null), [zoom,setZoom]=useState(1), [angle,setAngle]=useState(0);
  const [pos,setPos]=useState({x:0,y:0}), [notice,setNotice]=useState(""), [saving,setSaving]=useState(false);
  const alive=useRef(true), selection=useRef(0);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;selection.current++;};},[]);
  function choose(e) {
    const file=e.target.files?.[0]; e.target.value="";
    if(!file)return;
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||!file.size||file.size>5242880){setNotice("JPG, PNG veya WEBP seçin (en fazla 5 MB).");return;}
    const ticket=++selection.current;
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);if(!alive.current||ticket!==selection.current)return;if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000){setNotice("Fotoğraf boyutları çok büyük.");return;}setNotice("");setZoom(1);setAngle(0);setPos({x:0,y:0});setImage(img);};
    img.onerror=()=>{URL.revokeObjectURL(url);if(alive.current&&ticket===selection.current)setNotice("Fotoğraf açılamadı.");};
    img.src=url;
  }
  useEffect(()=>{
    if(!image||!canvas.current)return;
    const ctx=canvas.current.getContext("2d"), swapped=angle%180!==0;
    const iw=swapped?image.naturalHeight:image.naturalWidth, ih=swapped?image.naturalWidth:image.naturalHeight;
    const scale=Math.max(width/iw,height/ih)*zoom;
    const dx=(iw*scale-width)/2*pos.x, dy=(ih*scale-height)/2*pos.y;
    ctx.clearRect(0,0,width,height);ctx.fillStyle="#111";ctx.fillRect(0,0,width,height);
    ctx.save();ctx.translate(width/2+dx,height/2+dy);ctx.rotate(angle*Math.PI/180);ctx.drawImage(image,-image.naturalWidth*scale/2,-image.naturalHeight*scale/2,image.naturalWidth*scale,image.naturalHeight*scale);ctx.restore();
  },[image,zoom,angle,pos,width,height]);
  useEffect(()=>{if(!image)return;const close=e=>{if(e.key==="Escape"&&!saving)setImage(null);};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close);},[image,saving]);
  function move(e){if(!drag.current)return;const rect=e.currentTarget.getBoundingClientRect();const clamp=n=>Math.max(-1,Math.min(1,n));setPos({x:clamp(drag.current.p.x+(e.clientX-drag.current.x)/rect.width*2),y:clamp(drag.current.p.y+(e.clientY-drag.current.y)/rect.height*2)});}
  async function save(){if(saving||!canvas.current)return;setSaving(true);try{const blob=await new Promise(resolve=>canvas.current.toBlob(resolve,"image/jpeg",0.9));if(!blob)throw Error("Fotoğraf kaydedilemedi.");await onCrop(new File([blob],"crop.jpg",{type:"image/jpeg"}));setImage(null);}catch(e){setNotice(e.message);}finally{setSaving(false);}}
  return <><input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} hidden style={{display:"none"}}/><button type="button" className="ghost" disabled={disabled||saving} onClick={()=>input.current?.click()}>{label}</button>{notice&&!image&&<small role="alert">{notice}</small>}{image&&createPortal(<div className="cs9-crop-overlay" role="presentation"><section className="cs9-crop-dialog" role="dialog" aria-modal="true" aria-label="Fotoğrafı kırp"><h2>Fotoğrafı kırp</h2><canvas ref={canvas} width={width} height={height} className={round?"cs9-crop-round":""} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,p:pos};}} onPointerMove={move} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/><label>Yakınlaştır <input type="range" min="1" max="4" step=".01" value={zoom} onChange={e=>setZoom(Number(e.target.value))}/></label><label>Yatay konum <input type="range" min="-1" max="1" step=".01" value={pos.x} onChange={e=>setPos(p=>({...p,x:Number(e.target.value)}))}/></label><label>Dikey konum <input type="range" min="-1" max="1" step=".01" value={pos.y} onChange={e=>setPos(p=>({...p,y:Number(e.target.value)}))}/></label><div className="actions"><button type="button" className="ghost" disabled={saving} onClick={()=>{setAngle(a=>(a+90)%360);setPos({x:0,y:0});}}>90° döndür</button><button type="button" className="ghost" disabled={saving} onClick={()=>{setZoom(1);setAngle(0);setPos({x:0,y:0});}}>Sıfırla</button></div>{notice&&<p role="alert">{notice}</p>}<div className="actions"><button type="button" className="ghost" disabled={saving} onClick={()=>setImage(null)}>Vazgeç</button><button type="button" disabled={saving} onClick={save}>{saving?"Kaydediliyor…":"Kırp ve kaydet"}</button></div></section></div>,document.body)}</>;
}
