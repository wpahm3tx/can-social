import React from "react";

export default function Badge({ verified = false }) {
  if (!verified) return null;

  return (
    <svg
      viewBox="0 0 100 100"
      width="20"
      height="20"
      className="verified-badge"
      role="img"
      aria-label="Doğrulanmış hesap"
      style={{
        verticalAlign: "middle",
        marginLeft: "5px",
        display: "inline-block"
      }}
    >
      <title>Doğrulanmış hesap</title>
      <path
        fill="#3897E9"
        d="M38 0 L51 8 L63 1 L71 14
        L87 14 L87 30 L100 38 L92 51
        L100 63 L87 71 L87 87 L71 87
        L63 100 L50 92 L38 100 L30 87
        L14 87 L14 71 L0 62 L8 50
        L0 38 L14 30 L14 14 L30 14 Z"
      />
      <path
        d="M33 51 L45 63 L70 39"
        stroke="#ffffff"
        strokeWidth="10"
        fill="none"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
