import React from "react";
export default function LiveBackground({value="default",onChange}){
return <label className="cs-v8-live-card">Yayın sahnesi arka planı<select value={value} onChange={e=>onChange(e.target.value)}><option value="default">Varsayılan</option><option value="galaxy">Galaksi</option><option value="neon">Kırmızı neon</option><option value="dark">Siyah</option></select><small>Bu ayar yalnızca yerel yayın sahnesini değiştirir; kamera görüntüsündeki arka planı kaldırmaz.</small></label>;
}
