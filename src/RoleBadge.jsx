
import React, { useState, useEffect } from "react";

export function BlueTick() {
  return (
    <svg
      className="verified"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      aria-label="Doğrulanmış hesap"
    >
      <path
        fill="#3897E9"
        d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z"
      />

      <path
        d="M6 12L10 16L18 8"
        stroke="white"
        strokeWidth="2.8"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function RoleBadge({
  db,
  userId,
  role,
  verified = false
}) {

  const [badge, setBadge] = useState(null);

  useEffect(() => {
    let active = true;

    setBadge(null);

    if (!db || !userId) return;

    async function load() {
      const [badgeResult, statusResult] = await Promise.all([
        db
          .from("social_badges")
          .select("founder_badge,admin_badge,blue_tick")
          .eq("user_id", userId)
          .maybeSingle(),
        db
          .from("social_status")
          .select("verified")
          .eq("user_id", userId)
          .maybeSingle()
      ]);

      if (!active) return;

      setBadge({
        ...(badgeResult.data || {}),
        verified: statusResult.data?.verified === true
      });
    }

    load();

    const timer = setInterval(load, 30000);

    window.addEventListener(
      "social-badges-updated",
      load
    );

    return () => {
      active = false;
      clearInterval(timer);

      window.removeEventListener(
        "social-badges-updated",
        load
      );
    };

  }, [db, userId]);

  const isOwner = role === "owner";
  const isManager = role === "admin" || isOwner;

  const founder =
    isOwner ||
    (isManager && badge?.founder_badge === true);

  const admin =
    !isOwner &&
    isManager &&
    badge?.admin_badge === true;

  const blue =
    isOwner ||
    badge?.blue_tick === true ||
    badge?.verified === true ||
    verified === true;

  return (
    <span className="account-badges">

      {blue && <BlueTick />}

      {founder && (
        <span
          className="role-badge founder-badge"
          title="CAN SOCIAL Kurucu Rozeti"
        >
          👑 KURUCU
        </span>
      )}

      {admin && (
        <span
          className="role-badge admin-badge"
          title="CAN SOCIAL Yönetici Rozeti"
        >
          🛡 ADMİN
        </span>
      )}

    </span>
  );
}
