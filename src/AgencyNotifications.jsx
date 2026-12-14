
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { CAN_MEDYA_LOGO } from "./AgencyBadge";

const REFRESH_INTERVAL = 60000;

function dateTR(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
  });
}

// =====================================
// CAN MEDYA LOGOSU
// =====================================

function AgencyLogo({
  name,
  official,
  size = 70,
}) {
  const [failed, setFailed] = useState(false);

  const isCanMedya =
    String(name || "").trim().toUpperCase() ===
      "CAN MEDYA" &&
    official === true;

  const imageStyle = {
    width: size,
    height: size,
  };

  if (isCanMedya && !failed) {
    return (
      <img
        src={CAN_MEDYA_LOGO}
        className="an-agency-logo"
        style={imageStyle}
        alt="CAN MEDYA"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className="an-agency-logo an-logo-fallback"
      style={imageStyle}
      aria-hidden="true"
    >
      👑
    </div>
  );
}

// =====================================
// ANA BILDIRIM BILESENI
// =====================================

export default function AgencyNotifications({
  db,
  user,
  logo,
  onClose,
  onUnreadChange,
  onMembershipChange,
}) {
  if (!db || !user?.id) {
    return (
      <div>Giriş yapmanız gerekiyor.</div>
    );
  }

  return (
    <NotificationContent
      key={user.id}
      db={db}
      user={user}
      logo={logo}
      onClose={onClose}
      onUnreadChange={onUnreadChange}
      onMembershipChange={onMembershipChange}
    />
  );
}

function NotificationContent({
  db,
  user,
  logo,
  onClose,
  onUnreadChange,
  onMembershipChange,
}) {
  const [snapshot, setSnapshot] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [tab, setTab] =
    useState("notifications");

  const mounted = useRef(false);

  const operationLock = useRef(false);

  const loadVersion = useRef(0);

  const notifications =
    snapshot?.notifications || [];

  const membership =
    snapshot?.membership || null;

  const agency =
    snapshot?.agency || null;

  const unreadCount = notifications.filter(
    (item) => item.unread === true
  ).length;

  // =====================================
  // AJANS BILDIRIMLERINI YUKLE
  // =====================================

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!mounted.current) {
        return false;
      }

      const version = ++loadVersion.current;

      if (!silent) {
        setLoading(true);
      }

      setError("");

      try {

        const [
          notificationResult,
          membershipResult,
        ] = await Promise.all([

          db.rpc(
            "social_v8_agency_notifications"
          ),

          db
            .from("social_v8_agency_members")
            .select(`
              id,
              agency_id,
              user_id,
              status,
              joined_at
            `)
            .eq("user_id", user.id)
            .eq("status", "active")
            .maybeSingle(),

        ]);

        if (
          !mounted.current ||
          version !== loadVersion.current
        ) {
          return false;
        }

        if (notificationResult.error) {
          throw notificationResult.error;
        }

        if (membershipResult.error) {
          throw membershipResult.error;
        }

        if (!Array.isArray(
          notificationResult.data
        )) {
          throw new Error(
            "Bildirim verileri doğrulanamadı."
          );
        }

        const activeMembership =
          membershipResult.data || null;

        let currentAgency = null;

        // AKTIF AJANSIN ADINI VE ROZETINI AL

        if (activeMembership) {
          const badgeResult = await db.rpc(
            "social_v8_agency_badge",
            {
              p_user: user.id,
            }
          );

          if (
            !mounted.current ||
            version !== loadVersion.current
          ) {
            return false;
          }

          if (!badgeResult.error) {
            const badge = Array.isArray(
              badgeResult.data
            )
              ? badgeResult.data[0]
              : badgeResult.data;

            if (
              badge &&
              badge.agency_id ===
                activeMembership.agency_id &&
              badge.role === "creator"
            ) {
              currentAgency = badge;
            }
          }
        }

        setSnapshot({
          notifications:
            notificationResult.data.filter(
              (item) => item.membership_id
            ),

          membership: activeMembership,

          agency: currentAgency,
        });

        return true;

      } catch (err) {
        if (
          !mounted.current ||
          version !== loadVersion.current
        ) {
          return false;
        }

        console.error(
          "AgencyNotifications:",
          err
        );

        setSnapshot(null);

        setError(
          "Ajans bildirimleri alınamadı. " +
          "Lütfen tekrar deneyin."
        );

        return false;

      } finally {
        if (
          mounted.current &&
          version === loadVersion.current
        ) {
          setLoading(false);
        }
      }
    },
    [db, user.id]
  );

  // =====================================
  // OTOMATIK BILDIRIM YENILEME
  // =====================================

  useEffect(() => {
    mounted.current = true;

    loadNotifications();

    const timer = window.setInterval(() => {
      if (
        !operationLock.current &&
        document.visibilityState === "visible"
      ) {
        loadNotifications(true);
      }
    }, REFRESH_INTERVAL);

    return () => {
      mounted.current = false;

      loadVersion.current++;

      window.clearInterval(timer);
    };

  }, [loadNotifications]);

  // =====================================
  // OKUNMAMIS BILDIRIM SAYISI
  // =====================================

  useEffect(() => {
    if (
      snapshot &&
      typeof onUnreadChange === "function"
    ) {
      onUnreadChange(unreadCount);
    }

  }, [
    snapshot,
    unreadCount,
    onUnreadChange,
  ]);

  // =====================================
  // BILDIRIMI OKUNDU OLARAK ISARETLE
  // =====================================

  async function markAsRead(item) {
    if (
      operationLock.current ||
      loading ||
      !item.membership_id ||
      item.unread !== true
    ) {
      return;
    }

    operationLock.current = true;

    loadVersion.current++;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { error } = await db.rpc(
        "social_v8_read_agency_notification",
        {
          p_membership: item.membership_id,
        }
      );

      if (error) throw error;

      await loadNotifications();

    } catch (err) {
      console.error("Agency read:", err);

      if (mounted.current) {
        setError(
          "Bildirim güncellenemedi."
        );
      }

    } finally {
      operationLock.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  // =====================================
  // DAVET KABUL ET
  // DAVET REDDET
  // AJANSTAN AYRIL
  // =====================================

  async function membershipAction(
    membershipId,
    action,
    agencyName
  ) {
    if (
      operationLock.current ||
      loading ||
      !snapshot ||
      !membershipId ||
      !["accept", "decline", "leave"]
        .includes(action)
    ) {
      return;
    }

    const invitation = notifications.find(
      (item) =>
        item.membership_id === membershipId
    );

    if (
      action === "leave" &&
      membership?.id !== membershipId
    ) {
      return;
    }

    if (
      action !== "leave" &&
      !invitation
    ) {
      return;
    }

    if (
      action === "accept" &&
      membership
    ) {
      setError(
        "Zaten bir ajansa bağlısınız. " +
        "Önce mevcut ajansınızdan ayrılmanız gerekiyor."
      );

      return;
    }

    const messages = {
      accept:
        agencyName +
        " ajansına katılmak istiyor musunuz?",

      decline:
        agencyName +
        " ajansının davetini reddetmek istiyor musunuz?",

      leave:
        agencyName +
        " ajansından ayrılmak istiyor musunuz?\n\n" +
        "Ajans üyeliğiniz ve ajans rozetiniz kaldırılacaktır. " +
        "Kişisel jeton ve kazanç bakiyeniz korunur.",
    };

    if (!window.confirm(messages[action])) {
      return;
    }

    operationLock.current = true;

    loadVersion.current++;

    setBusy(true);
    setError("");
    setSuccess("");

    try {

      const { data, error } = await db.rpc(
        "social_v8_agency_member_action",
        {
          p_membership: membershipId,
          p_action: action,
        }
      );

      if (error) throw error;

      const expectedStatus = {
        accept: "active",
        decline: "declined",
        leave: "left",
      }[action];

      // SUNUCU SONUCUNU DOGRULA
      // Gerekirse uyelik kaydini yeniden oku.

      if (data !== expectedStatus) {
        const verification = await db
          .from("social_v8_agency_members")
          .select("id, status")
          .eq("id", membershipId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (
          verification.error ||
          verification.data?.status !==
            expectedStatus
        ) {
          throw new Error(
            "Üyelik durumu doğrulanamadı."
          );
        }
      }

      if (!mounted.current) return;

      const refreshed =
        await loadNotifications();

      if (!mounted.current) return;

      const successMessages = {

        accept:
          agencyName +
          " ajansına başarıyla katıldınız.",

        decline:
          "Ajans daveti reddedildi.",

        leave:
          "Ajans üyeliğiniz sona erdi.",
      };

      setSuccess(
        successMessages[action] +
        (refreshed
          ? ""
          : " Güncel liste alınamadı.")
      );

      if (action === "accept") {
        setTab("membership");
      }

      if (action === "leave") {
        setTab("notifications");
      }

      // ANA ARAYUZE UYELIK DEGISIMINI BILDIR

      if (
        typeof onMembershipChange === "function"
      ) {
        try {
          onMembershipChange({
            action,
            membershipId,
            status: expectedStatus,
          });

        } catch (callbackError) {
          console.error(
            "Agency refresh:",
            callbackError
          );
        }
      }

    } catch (err) {
      console.error("Agency action:", err);

      if (!mounted.current) return;

      await loadNotifications();

      if (mounted.current) {
        setError(
          err.code === "P0001"
            ? err.message
            : "İşlem sonucu doğrulanamadı. " +
              "Güncel üyelik durumunuzu kontrol edin."
        );
      }

    } finally {
      operationLock.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  // =====================================
  // AJANS ADI
  // =====================================

  const agencyName =
    agency?.agency_name ||
    "Mevcut ajansınız";

  // =====================================
  // BILDIRIM ARAYUZU
  // =====================================

  return (
    <div className="an-root">

      <style>{notificationCSS}</style>

      <header className="an-header">

        {logo ? (
          <img
            className="an-site-logo"
            src={logo}
            alt="CAN SOCIAL"
          />
        ) : (
          <div className="an-header-icon">
            🔔
          </div>
        )}

        <div className="an-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>AJANS BİLDİRİMLERİ</h1>

          <p>
            Ajans davetleri ve üyelik merkezi
          </p>

        </div>

        {typeof onClose === "function" && (
          <button
            type="button"
            className="an-close"
            disabled={busy}
            onClick={onClose}
            aria-label="Bildirimleri kapat"
          >
            ×
          </button>
        )}

      </header>

      {/* BILDIRIM OZETI */}

      <section className="an-summary">

        <div className="an-summary-icon">
          🔔
        </div>

        <div>

          <span>OKUNMAMIŞ AJANS BİLDİRİMİ</span>

          <h2>
            {snapshot ? unreadCount : "—"}
          </h2>

          <small>
            Bekleyen davet:{" "}
            {snapshot
              ? notifications.length
              : "—"}
          </small>

        </div>

      </section>

      {/* MENU */}

      <nav
        className="an-tabs"
        aria-label="Ajans bildirim menüsü"
      >

        <button
          type="button"
          className={
            "an-tab" +
            (
              tab === "notifications"
                ? " active"
                : ""
            )
          }
          disabled={busy}
          aria-pressed={tab === "notifications"}
          onClick={() =>
            setTab("notifications")
          }
        >

          🔔 Davet Bildirimleri

          {unreadCount > 0 && (
            <span className="an-count">
              {unreadCount}
            </span>
          )}

        </button>

        <button
          type="button"
          className={
            "an-tab" +
            (
              tab === "membership"
                ? " active"
                : ""
            )
          }
          disabled={busy}
          aria-pressed={tab === "membership"}
          onClick={() =>
            setTab("membership")
          }
        >
          👑 Ajansım
        </button>

      </nav>

      <div className="an-toolbar">

        <span>
          {loading
            ? "Bildirimler yükleniyor..."
            : "Ajans bildirim merkezi"}
        </span>

        <button
          type="button"
          className="an-secondary"
          disabled={busy || loading}
          onClick={() =>
            loadNotifications()
          }
        >
          ↻ YENİLE
        </button>

      </div>

      {error && (
        <div className="an-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="an-success" role="status">
          ✓ {success}
        </div>
      )}

      {loading && !snapshot && (
        <div className="an-empty">

          <div className="an-spinner" />

          <p>Ajans bilgileri yükleniyor...</p>

        </div>
      )}

      {!loading && !snapshot && (
        <section className="an-card">

          <p>
            Ajans bilgileri şu anda kullanılamıyor.
          </p>

          <button
            type="button"
            className="an-secondary"
            onClick={() =>
              loadNotifications()
            }
          >
            TEKRAR DENE
          </button>

        </section>
      )}

      {/* AJANS DAVET BILDIRIMLERI */}

      {snapshot &&
        tab === "notifications" && (
          <section className="an-card">

            <h2>📩 AJANS DAVETLERİ</h2>

            {notifications.length === 0 ? (
              <div className="an-empty">

                <div>📭</div>

                <h3>YENİ AJANS DAVETİ YOK</h3>

                <p>
                  Bir ajans sizi davet ettiğinde
                  burada görünecektir.
                </p>

              </div>
            ) : (
              <div className="an-list">

                {notifications.map((item) => (

                  <article
                    key={item.membership_id}
                    className={
                      "an-invitation" +
                      (
                        item.unread === true
                          ? " unread"
                          : ""
                      )
                    }
                  >

                    {/* DAVET UST BOLUMU */}

                    <div className="an-invite-top">

                      <AgencyLogo
                        key={item.agency_id}
                        name={item.agency_name}
                        official={item.official}
                        size={70}
                      />

                      <div className="an-invite-info">

                        <h3>
                          {item.agency_name}
                        </h3>

                        {item.official === true && (
                          <span className="an-official">
                            ◆ RESMÎ CAN SOCIAL AJANSI
                          </span>
                        )}

                        {item.invited_by && (
                          <p>
                            @{item.invited_by}
                          </p>
                        )}

                      </div>

                      {item.unread === true && (
                        <span className="an-new">
                          YENİ
                        </span>
                      )}

                    </div>

                    {/* DAVET MESAJI */}

                    <div className="an-message">

                      <strong>
                        {item.agency_name}
                        {" "}ajans daveti
                      </strong>

                      <p>
                        Sizi ajansına yayıncı
                        olarak davet etti.
                      </p>

                      <small>
                        {dateTR(item.invited_at)}
                      </small>

                    </div>

                    {/* AKTIF UYELIK KONTROLU */}

                    {membership && (
                      <div className="an-warning">

                        Zaten bir ajansa bağlısınız.
                        Yeni daveti kabul etmek için
                        önce mevcut ajansınızdan
                        ayrılmalısınız.

                      </div>
                    )}

                    {/* KABUL VE RET */}

                    <div className="an-actions">

                      <button
                        type="button"
                        className="an-accept"
                        disabled={
                          busy ||
                          loading ||
                          Boolean(membership)
                        }
                        onClick={() =>
                          membershipAction(
                            item.membership_id,
                            "accept",
                            item.agency_name
                          )
                        }
                      >
                        ✓ KABUL ET
                      </button>

                      <button
                        type="button"
                        className="an-reject"
                        disabled={busy || loading}
                        onClick={() =>
                          membershipAction(
                            item.membership_id,
                            "decline",
                            item.agency_name
                          )
                        }
                      >
                        ✕ REDDET
                      </button>

                    </div>

                    {/* OKUNDU ISARETI */}

                    {item.unread === true ? (
                      <button
                        type="button"
                        className="an-secondary an-full"
                        disabled={busy || loading}
                        onClick={() =>
                          markAsRead(item)
                        }
                      >
                        ✓ OKUNDU OLARAK İŞARETLE
                      </button>
                    ) : (
                      <p className="an-muted">
                        ✓ Bildirim okundu
                      </p>
                    )}

                  </article>

                ))}

              </div>
            )}

          </section>
        )}

      {/* MEVCUT AJANS UYELIGI */}

      {snapshot &&
        tab === "membership" && (
          <>

            {membership ? (
              <>

                <section className="an-membership">

                  <AgencyLogo
                    key={membership.agency_id}
                    name={agency?.agency_name}
                    official={agency?.official}
                    size={155}
                  />

                  <h1>{agencyName}</h1>

                  {agency?.official === true && (
                    <div className="an-official">
                      ◆ RESMÎ CAN SOCIAL AJANSI
                    </div>
                  )}

                  <div className="an-role">
                    👑 AJANS YAYINCISI
                  </div>

                  <span className="an-active">
                    ● AKTİF ÜYELİK
                  </span>

                  <p>
                    Katılım tarihi:{" "}
                    {dateTR(membership.joined_at)}
                  </p>

                </section>

                <section className="an-card">

                  <h2>ÜYELİK BİLGİLERİ</h2>

                  {[
                    [
                      "Ajans",
                      agencyName,
                    ],
                    [
                      "Görev",
                      "Ajans yayıncısı",
                    ],
                    [
                      "Üyelik",
                      "Aktif",
                    ],
                    [
                      "Yayıncı payı",
                      "%70",
                    ],
                    [
                      "Kurucu payı",
                      "%30",
                    ],
                    [
                      "Ajans komisyonu",
                      "Tanımlanmadı",
                    ],
                  ].map(([label, value]) => (
                    <div
                      className="an-line"
                      key={label}
                    >

                      <span>{label}</span>

                      <strong>{value}</strong>

                    </div>
                  ))}

                  <p className="an-muted">
                    Test kazançları gerçek para
                    değildir. Ajans üyeliği nedeniyle
                    ek komisyon kesilmez.
                  </p>

                </section>

                {/* AJANSTAN AYRILMA */}

                <section className="an-card">

                  <h2>AJANS ÜYELİĞİNİ SONLANDIR</h2>

                  <div className="an-warning">

                    <strong>
                      Ajanstan ayrılmak
                    </strong>

                    <p>
                      Ajanstan ayrıldığınızda
                      ajans yayıncısı rozetiniz
                      kaldırılır.
                    </p>

                    <p>
                      Kişisel hesabınız,
                      gönderileriniz, jetonlarınız
                      ve mevcut kazanç kayıtlarınız
                      korunur.
                    </p>

                  </div>

                  <button
                    type="button"
                    className="an-reject an-full"
                    disabled={busy || loading}
                    onClick={() =>
                      membershipAction(
                        membership.id,
                        "leave",
                        agencyName
                      )
                    }
                  >
                    AJANSTAN AYRIL
                  </button>

                </section>

              </>
            ) : (
              <section className="an-card">

                <div className="an-empty">

                  <div>🏢</div>

                  <h3>
                    AKTİF AJANS ÜYELİĞİNİZ YOK
                  </h3>

                  <p>
                    Bir ajansa katılmak için
                    ajans sahibinden gelen
                    daveti kabul edebilirsiniz.
                  </p>

                  <button
                    type="button"
                    className="an-primary"
                    onClick={() =>
                      setTab("notifications")
                    }
                  >
                    AJANS DAVETLERİNİ GÖR
                  </button>

                </div>

              </section>
            )}

          </>
        )}

      {/* BILGILENDIRME */}

      <section className="an-information">

        <h3>🛡️ AJANS ÜYELİK KURALLARI</h3>

        <p>
          Bir yayıncı aynı anda yalnızca
          bir ajansa bağlı olabilir.
        </p>

        <p>
          Ajans davetlerini kabul etmek
          tamamen kullanıcının tercihidir.
        </p>

        <p>
          Kullanıcı istediği zaman mevcut
          ajans üyeliğinden ayrılabilir.
        </p>

        <p>
          Bildirimler bu ekran açıkken
          yaklaşık 60 saniyede bir yenilenir.
        </p>

      </section>

      {/* ALT BOLUM */}

      <footer className="an-footer">

        <AgencyLogo
          name="CAN MEDYA"
          official={true}
          size={65}
        />

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>CAN SOCIAL AGENCY V8.0</span>

        <small>
          🇹🇷 Türkiye'den Dünyaya
        </small>

      </footer>

    </div>
  );
}

// =====================================
// CAN MEDYA BILDIRIM MERKEZI CSS
// =====================================

const notificationCSS = `

.an-root,
.an-root * {
  box-sizing: border-box;
}

.an-root {
  width: 100%;
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 20px;
  background: #09090d;
  color: #ffffff;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.an-root button {
  font-family: inherit;
  cursor: pointer;
}

.an-root button:disabled {
  cursor: not-allowed;
  opacity: .5;
}

.an-root button:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

/* UST BOLUM */

.an-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.an-site-logo {
  width: 65px;
  height: 65px;
  border-radius: 50%;
  border: 2px solid #ff3333;
  object-fit: cover;
  box-shadow: 0 0 18px #ff333344;
}

.an-header-icon {
  font-size: 45px;
}

.an-heading {
  flex: 1;
  min-width: 0;
}

.an-heading > span {
  color: #aaaaaa;
  font-size: 10px;
  letter-spacing: 2px;
}

.an-heading h1 {
  color: #ff3333;
  font-size: clamp(18px, 4vw, 27px);
  margin: 7px 0;
  overflow-wrap: anywhere;
}

.an-heading p {
  color: #bbbbbb;
  margin: 0;
  font-size: 13px;
}

.an-close {
  width: 42px;
  height: 42px;
  border: 1px solid #444;
  background: #25252b;
  color: white;
  font-size: 26px;
  border-radius: 10px;
}

/* AJANS LOGOSU */

.an-agency-logo {
  display: block;
  border-radius: 50%;
  border: 2px solid #d4af37;
  object-fit: contain;
  background: #090909;
  flex-shrink: 0;
  box-shadow: 0 0 18px #d4af3733;
}

.an-logo-fallback {
  display: grid;
  place-items: center;
  font-size: 32px;
  color: #ffd54a;
}

/* BILDIRIM OZETI */

.an-summary {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 25px;
  border-radius: 17px;
  border: 1px solid #806222;
  background: linear-gradient(
    135deg,
    #30230d,
    #141419
  );
}

.an-summary-icon {
  font-size: 45px;
}

.an-summary span {
  color: #cccccc;
  font-size: 11px;
  font-weight: bold;
}

.an-summary h2 {
  color: #ffd54a;
  font-size: 38px;
  margin: 8px 0;
}

.an-summary small {
  color: #bbbbbb;
  font-size: 12px;
}

/* MENU */

.an-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 24px 0;
}

.an-tab {
  flex: 1;
  padding: 15px 12px;
  border-radius: 11px;
  background: #19191f;
  border: 1px solid #363640;
  color: #cccccc;
  font-size: 13px;
  font-weight: bold;
}

.an-tab.active {
  border-color: #ff3333;
  background: #391414;
  color: #ffffff;
}

.an-count {
  display: inline-block;
  padding: 3px 7px;
  margin-left: 7px;
  border-radius: 20px;
  background: #e02020;
  color: white;
  font-size: 11px;
}

.an-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 20px;
  color: #aaaaaa;
  font-size: 12px;
}

/* KARTLAR */

.an-card {
  padding: 24px;
  border-radius: 17px;
  border: 1px solid #34343e;
  background: #17171d;
  margin: 20px 0;
}

.an-card h2 {
  color: #ffd54a;
  font-size: 17px;
  margin: 0 0 20px;
}

.an-list {
  display: flex;
  flex-direction: column;
  gap: 17px;
}

.an-invitation {
  padding: 22px;
  border-radius: 14px;
  border: 1px solid #37373e;
  background: #101015;
}

.an-invitation.unread {
  border-color: #967329;
  background: linear-gradient(
    135deg,
    #2b210e,
    #111116
  );
}

.an-invite-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.an-invite-info {
  flex: 1;
  min-width: 0;
}

.an-invite-info h3 {
  color: #ffd54a;
  font-size: 21px;
  margin: 0 0 6px;
  overflow-wrap: anywhere;
}

.an-invite-info p {
  color: #cccccc;
  font-size: 12px;
  margin: 7px 0 0;
  overflow-wrap: anywhere;
}

.an-official {
  display: inline-block;
  color: #ffd54a;
  background: #33270e;
  border: 1px solid #806222;
  padding: 6px 9px;
  border-radius: 6px;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .5px;
}

.an-new {
  background: #b71919;
  color: white;
  border-radius: 6px;
  padding: 6px 9px;
  font-size: 10px;
  font-weight: bold;
}

.an-message {
  padding: 18px 0;
  margin: 14px 0;
  border-bottom: 1px solid #39393f;
}

.an-message strong {
  font-size: 15px;
  overflow-wrap: anywhere;
}

.an-message p {
  color: #cccccc;
  line-height: 1.6;
  font-size: 13px;
}

.an-message small {
  color: #aaaaaa;
  font-size: 11px;
}

/* BUTONLAR */

.an-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.an-primary,
.an-secondary,
.an-accept,
.an-reject {
  padding: 14px 16px;
  border-radius: 10px;
  color: white;
  font-size: 12px;
  font-weight: 800;
}

.an-primary {
  border: 1px solid #ff4444;
  background: linear-gradient(
    135deg,
    #e52323,
    #900000
  );
}

.an-secondary {
  border: 1px solid #44444e;
  background: #25252b;
}

.an-accept {
  border: 1px solid #279d50;
  background: #156d36;
  color: #ffffff;
}

.an-reject {
  border: 1px solid #a92d2d;
  background: #391414;
  color: #ffb5b5;
}

.an-full {
  width: 100%;
  margin-top: 15px;
  min-height: 45px;
}

/* AKTIF AJANS UYELIGI */

.an-membership {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 35px 20px;
  text-align: center;
  border-radius: 20px;
  border: 1px solid #a07b2d;
  background: radial-gradient(
    ellipse at top,
    #48310d,
    #151418 65%
  );
}

.an-membership h1 {
  color: #ffd54a;
  font-size: clamp(25px, 6vw, 38px);
  margin: 20px 0 12px;
  letter-spacing: 2px;
  overflow-wrap: anywhere;
  max-width: 100%;
}

.an-role {
  color: #ffd54a;
  font-size: 13px;
  font-weight: bold;
  margin-top: 17px;
}

.an-active {
  display: inline-block;
  margin-top: 15px;
  padding: 8px 14px;
  border-radius: 7px;
  background: #143921;
  border: 1px solid #276c40;
  color: #91f4b1;
  font-size: 11px;
  font-weight: 800;
}

.an-membership p {
  color: #bbbbbb;
  font-size: 12px;
  margin-top: 18px;
}

.an-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid #383840;
  font-size: 13px;
}

.an-line span {
  color: #bbbbbb;
}

.an-line strong {
  color: #ffd54a;
  overflow-wrap: anywhere;
}

/* MESAJ VE UYARILAR */

.an-warning {
  padding: 17px;
  margin: 15px 0;
  border-radius: 11px;
  border: 1px solid #806222;
  background: #2b2110;
  color: #ffe29a;
  line-height: 1.7;
  font-size: 13px;
}

.an-warning p {
  margin: 8px 0;
}

.an-error,
.an-success {
  margin: 15px 0;
  padding: 17px;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.an-error {
  border: 1px solid #922727;
  background: #391414;
  color: #ffb5b5;
}

.an-success {
  border: 1px solid #286e41;
  background: #112f1d;
  color: #98f4b7;
}

.an-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
}

.an-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 36px 15px;
  color: #aaaaaa;
}

.an-empty > div:not(.an-spinner) {
  font-size: 48px;
}

.an-empty h3 {
  color: #dddddd;
  font-size: 15px;
}

.an-empty p {
  font-size: 13px;
  line-height: 1.6;
}

.an-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid #33333a;
  border-top-color: #ff3333;
  border-radius: 50%;
  animation: anSpin .8s linear infinite;
}

@keyframes anSpin {
  to {
    transform: rotate(360deg);
  }
}

/* BILGILENDIRME */

.an-information {
  border-radius: 14px;
  border: 1px solid #34343e;
  background: #121217;
  padding: 22px;
}

.an-information h3 {
  margin: 0 0 15px;
  color: #ffd54a;
  font-size: 14px;
}

.an-information p {
  font-size: 12px;
  color: #bbbbbb;
  line-height: 1.7;
}

/* ALT BOLUM */

.an-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 30px 10px 15px;
}

.an-footer strong {
  color: #ff4444;
  font-size: 13px;
  letter-spacing: 1px;
}

.an-footer span {
  color: #ffd54a;
  font-size: 11px;
}

.an-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

/* MOBIL TASARIM */

@media (max-width: 540px) {

  .an-root {
    padding: 12px;
    border-radius: 12px;
  }

  .an-header {
    gap: 10px;
  }

  .an-site-logo {
    width: 45px;
    height: 45px;
  }

  .an-summary {
    padding: 17px;
  }

  .an-summary-icon {
    font-size: 34px;
  }

  .an-card {
    padding: 15px;
  }

  .an-invitation {
    padding: 15px;
  }

  .an-invite-info h3 {
    font-size: 17px;
  }

  .an-invite-top .an-agency-logo {
    max-width: 55px;
    max-height: 55px;
  }

  .an-actions {
    gap: 8px;
  }

  .an-tab {
    font-size: 11px;
  }

  .an-information {
    padding: 16px;
  }

}

@media (prefers-reduced-motion: reduce) {

  .an-root * {
    animation: none !important;
    transition: none !important;
  }

}

`;
