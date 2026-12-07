
import React from "react";

export default function RoleBadge({ role }) {

  if (role === "owner") {

    return (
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
    );

  }

  if (role === "admin") {

    return (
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
    );

  }

  return null;

}
