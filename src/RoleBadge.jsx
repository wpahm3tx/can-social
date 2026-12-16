import React, { createContext, useContext, useEffect, useState } from "react";

const BadgeContext = createContext({});
export function BadgeProvider({db, userId, children}) {
  const [rows, setRows] = useState({});
  useEffect(() => {
    let active = true, loading = false;
    setRows({});
    async function refresh() {
      if (!active || loading || document.hidden) return;
      loading = true;
      try {
        const [badges, roles] = await Promise.all([
          db.from("social_badges").select("user_id,founder_badge,admin_badge,blue_tick"),
          db.rpc("social_public_roles")
        ]);
        if (!active) return;
        if (badges.error || roles.error) throw badges.error || roles.error;
        const map = Object.fromEntries((badges.data || []).map(b => [b.user_id, {...b}]));
        for (const row of roles.data || []) map[row.user_id] = {...map[row.user_id], role: row.role};
        setRows(map);
      } catch (error) { console.warn("Rozetler yüklenemedi:", error.message); }
      finally { loading = false; }
    }
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("social-badges-updated", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener("social-badges-updated", refresh); document.removeEventListener("visibilitychange", refresh); };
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
