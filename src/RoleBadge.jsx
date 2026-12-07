
import React from "react";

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
      />
    </svg>
  );
}

export default function RoleBadge({
  role,
  verified = false
}) {
  return (
    <span className="account-badges">

      {(verified || role === "owner") && (
        <BlueTick />
      )}

      {role === "owner" && (
        <span
          className="role-badge founder-badge"
          title="CAN SOCIAL Kurucusu"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M2 5L7 10L12 3L17 10L22 5L19 19H5Z"/>
          </svg>

          KURUCU
        </span>
      )}

      {role === "admin" && (
        <span
          className="role-badge admin-badge"
          title="CAN SOCIAL Yöneticisi"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 2L22 6V12C22 18 12 23 12 23S2 18 2 12V6Z"/>
          </svg>

          ADMİN
        </span>
      )}

    </span>
  );
}

