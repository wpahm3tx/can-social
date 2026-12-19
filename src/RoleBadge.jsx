import React, { createContext, useContext, useEffect, useState } from "react";

const BadgeContext = createContext({});

async function readPaged(db, table, fields) {
  const all = [];
  for (let offset = 0; ; offset += 500) {
    const {data,error} = await db.from(table).select(fields).order("user_id").range(offset,offset+499);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < 500) return all;
  }
}

// A status row is authoritative, including an explicit revocation.
// Keep legacy badge-only records visible until their verification is updated.
export async function readBadgeRows(db) {
  const [badges,statuses,roles] = await Promise.all([
    readPaged(db,"social_badges","user_id,founder_badge,admin_badge,blue_tick"),
    readPaged(db,"social_status","user_id,verified"),
    db.rpc("social_public_roles")
  ]);
  if (roles.error) throw roles.error;
  const map = Object.fromEntries(badges.map(b => [b.user_id,{...b}]));
  for (const row of statuses) map[row.user_id] = {...map[row.user_id],user_id:row.user_id,blue_tick:row.verified === true};
  for (const row of roles.data || []) map[row.user_id] = {...map[row.user_id],user_id:row.user_id,role:row.role};
  return map;
}

export function notifyBadgesUpdated() {
  window.dispatchEvent(new Event("social-badges-updated"));
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("cs9-badges");
      channel.postMessage("refresh");
      channel.close();
    }
  } catch {}
}

export function BadgeProvider({db, userId, children}) {
  const [rows, setRows] = useState({});
  useEffect(() => {
    let active = true, loading = false, queued = false;
    setRows({});
    async function refresh() {
      if (!active || document.hidden) return;
      if (loading) { queued = true; return; }
      loading = true;
      try {
        const map = await readBadgeRows(db);
        if (active) setRows(previous => {
          const ids = Object.keys(map);
          if (ids.length !== Object.keys(previous).length) return map;
          return ids.every(id => {
            const a=previous[id], next=map[id];
            return a && a.role===next.role && a.blue_tick===next.blue_tick && a.founder_badge===next.founder_badge && a.admin_badge===next.admin_badge;
          }) ? previous : map;
        });
      } catch (error) { console.warn("Rozetler yüklenemedi:", error.message); }
      finally {
        loading = false;
        if (active && queued) { queued = false; refresh(); }
      }
    }
    refresh();
    const timer = setInterval(refresh, 15000);
    let channel;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("cs9-badges");
        channel.onmessage = refresh;
      }
    } catch {}
    window.addEventListener("social-badges-updated", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; clearInterval(timer); channel?.close(); window.removeEventListener("social-badges-updated", refresh); window.removeEventListener("focus",refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [db,userId]);
  return <BadgeContext.Provider value={rows}>{children}</BadgeContext.Provider>;
}

export function BlueTick() {
  return <svg className="cs9-blue-tick" width="19" height="19" viewBox="0 0 24 24" role="img" aria-label="Doğrulanmış hesap"><title>Doğrulanmış hesap</title><path fill="#269cff" d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z"/><path d="M6 12L10 16L18 8" stroke="white" strokeWidth="2.8" fill="none" strokeLinejoin="round" strokeLinecap="round"/></svg>;
}
export default function RoleBadge({userId}) {
  const badge = useContext(BadgeContext)[userId];
  if (!badge) return null;
  const owner = badge.role === "owner";
  const manager = badge.role === "admin" || owner;
  const founder = owner || (manager && badge.founder_badge === true);
  const admin = !owner && manager && badge.admin_badge === true;
  const blue = owner || badge.blue_tick === true;
  if (!founder && !admin && !blue) return null;
  return <span className="cs9-role-badges">{blue && <BlueTick/>}{founder && <span className="cs9-role cs9-founder" title="Kurucu rozeti">👑 KURUCU</span>}{admin && <span className="cs9-role cs9-admin" title="Yönetici rozeti">🛡 ADMİN</span>}</span>;
}
