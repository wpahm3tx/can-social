
import React, {
  useEffect,
  useState,
} from "react";

// =====================================
// CAN MEDYA RESMI AJANS LOGOSU
// =====================================

export const CAN_MEDYA_LOGO =
  (import.meta.env.BASE_URL || "/") +
  encodeURIComponent(
    "CAN Medya Ajansı_ Kurt Tacı.png"
  );

// =====================================
// AJANS ROZETI
// =====================================

export default function AgencyBadge({
  db,
  userId,
  viewerId,
  compact = false,
  showLogo = true,
  refreshKey = 0,
}) {
  if (!db || !userId) {
    return null;
  }

  return (
    <AgencyBadgeContent
      key={
        String(viewerId || "") +
        ":" +
        String(userId)
      }
      db={db}
      userId={userId}
      compact={compact}
      showLogo={showLogo}
      refreshKey={refreshKey}
    />
  );
}

function AgencyBadgeContent({
  db,
  userId,
  compact,
  showLogo,
  refreshKey,
}) {
  const [agency, setAgency] =
    useState(null);

  const [logoFailed, setLogoFailed] =
    useState(false);

  // =====================================
  // SUPABASE AJANS KONTROLU
  // =====================================

  useEffect(() => {
    let cancelled = false;

    setAgency(null);
    setLogoFailed(false);

    async function loadAgencyBadge() {
      try {
        const { data, error } = await db.rpc(
          "social_v8_agency_badge",
          {
            p_user: userId,
          }
        );

        if (cancelled) return;

        if (error || !data) {
          setAgency(null);
          return;
        }

        const result = Array.isArray(data)
          ? data[0]
          : data;

        if (!result) {
          setAgency(null);
          return;
        }

        // YALNIZCA SUNUCU TARAFINDAN
        // DOGRULANAN AJANS UYELIKLERI

        if (
          !result.agency_id ||
          typeof result.agency_name !== "string" ||
          !result.agency_name.trim() ||
          !["owner", "manager", "creator"].includes(
            result.role
          )
        ) {
          setAgency(null);
          return;
        }

        setAgency(result);

      } catch (err) {
        if (!cancelled) {
          setAgency(null);
        }
      }
    }

    loadAgencyBadge();

    return () => {
      cancelled = true;
    };

  }, [db, userId, refreshKey]);

  // =====================================
  // AJANSI OLMAYAN KULLANICI
  // =====================================

  if (!agency) {
    return null;
  }

  // =====================================
  // AJANS VE ROL KONTROLU
  // =====================================

  const agencyName =
    agency.agency_name;

  const isOwner =
    agency.role === "owner";

  const isManager =
    agency.role === "manager";

  const isOfficial =
    agency.official === true;

  const isCanMedya =
    agencyName.trim().toUpperCase() ===
      "CAN MEDYA" &&
    isOfficial;

  const roleName = isOwner
    ? "AJANS SAHİBİ"
    : isManager
      ? "AJANS YÖNETİCİSİ"
      : "AJANS YAYINCISI";

  const fullLabel =
    agencyName + " • " + roleName;

  const displayLabel = compact
    ? agencyName
    : fullLabel;

  const tooltip =
    fullLabel +
    (isOfficial
      ? " — Resmî CAN SOCIAL ajansı"
      : "");

  // =====================================
  // RENK VE ROZET TASARIMI
  // =====================================

  const badgeStyle = {
    ...styles.badge,

    background: isOwner
      ? "linear-gradient(135deg, #49340d, #1e1709)"
      : isManager
        ? "linear-gradient(135deg, #3a183d, #1b1020)"
        : "linear-gradient(135deg, #30250e, #141108)",

    border: isOwner
      ? "1px solid #e4bd48"
      : isManager
        ? "1px solid #b86bc5"
        : "1px solid #98782b",

    color: isOwner
      ? "#ffe078"
      : isManager
        ? "#e8b5f0"
        : "#e5c365",

    boxShadow: isOwner
      ? "0 0 10px rgba(212, 175, 55, 0.24)"
      : "none",

    fontSize: compact ? "9px" : "10px",

    padding: compact
      ? "2px 5px"
      : "4px 7px",

    gap: compact ? "3px" : "5px",
  };

  const logoStyle = {
    ...styles.logo,

    width: compact ? "17px" : "22px",

    height: compact ? "17px" : "22px",
  };

  // =====================================
  // ROZET ARAYUZU
  // =====================================

  return (
    <span
      className={
        "cs-agency-badge " +
        (isOwner
          ? "cs-agency-owner"
          : isManager
            ? "cs-agency-manager"
            : "cs-agency-creator")
      }
      style={badgeStyle}
      title={tooltip}
      aria-label={tooltip}
    >

      {/* CAN MEDYA LOGOSU */}

      {showLogo && (
        <>

          {isCanMedya && !logoFailed ? (
            <img
              src={CAN_MEDYA_LOGO}
              style={logoStyle}
              alt=""
              loading="lazy"
              draggable={false}
              onError={() =>
                setLogoFailed(true)
              }
            />
          ) : (
            <span
              style={styles.icon}
              aria-hidden="true"
            >
              {isOwner ? "👑" : isManager ? "🛡️" : "◆"}
            </span>
          )}

        </>
      )}

      {/* AJANS ADI VE ROL */}

      <span style={styles.label}>
        {displayLabel}
      </span>

      {/* RESMI AJANS ONAYI */}

      {isOfficial && (
        <span
          style={styles.verified}
          title="Resmî ajans"
          aria-hidden="true"
        >
          ✓
        </span>
      )}

    </span>
  );
}

// =====================================
// CAN MEDYA PREMIUM ROZET TASARIMI
// =====================================

const styles = {

  badge: {
    display: "inline-flex",

    alignItems: "center",

    justifyContent: "center",

    verticalAlign: "middle",

    boxSizing: "border-box",

    maxWidth: "100%",

    minWidth: "0",

    borderRadius: "6px",

    fontFamily: "Arial, sans-serif",

    fontWeight: 800,

    lineHeight: "1.3",

    letterSpacing: "0.2px",

    marginLeft: "5px",

    marginTop: "2px",

    marginBottom: "2px",
  },

  logo: {
    display: "block",

    flexShrink: 0,

    objectFit: "contain",

    borderRadius: "50%",

    border: "1px solid #d4af37",

    background: "#090909",

    boxSizing: "border-box",
  },

  label: {
    minWidth: 0,

    overflowWrap: "anywhere",

    textAlign: "left",
  },

  icon: {
    display: "inline-flex",

    alignItems: "center",

    justifyContent: "center",

    fontSize: "13px",

    flexShrink: 0,

    color: "#ffd54a",
  },

  verified: {
    display: "inline-flex",

    alignItems: "center",

    justifyContent: "center",

    width: "13px",

    height: "13px",

    borderRadius: "50%",

    flexShrink: 0,

    background: "#d4af37",

    color: "#151005",

    fontSize: "10px",

    fontWeight: 900,
  },

};
