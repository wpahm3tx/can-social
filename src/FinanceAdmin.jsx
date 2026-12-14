
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import FounderCoinManager from "./FounderCoinManager";

const WHATSAPP_URL =
  "https://wa.me/2250153250455";

const STATUS_NAMES = {
  pending: "Bekliyor",
  simulated: "Test onayı verildi",
  rejected: "Reddedildi",
  cancelled: "İptal edildi",
};

const numberTR = (value) =>
  Number(value ?? 0).toLocaleString("tr-TR");

const moneyTR = (value) =>
  Number(value ?? 0).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }) + " TL";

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

export default function FinanceAdmin({
  db,
  user,
  logo,
  onClose,
}) {
  if (!db || !user?.id) {
    return <div>Giriş yapmanız gerekiyor.</div>;
  }

  return (
    <FinanceContent
      key={user.id}
      db={db}
      user={user}
      logo={logo}
      onClose={onClose}
    />
  );
}

function FinanceContent({
  db,
  user,
  logo,
  onClose,
}) {
  const [access, setAccess] =
    useState("checking");

  const [dashboard, setDashboard] =
    useState(null);

  const [withdrawals, setWithdrawals] =
    useState([]);

  const [profiles, setProfiles] =
    useState({});

  const [tab, setTab] =
    useState("overview");

  const [filter, setFilter] =
    useState("pending");

  const [notes, setNotes] =
    useState({});

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const operationLock = useRef(false);
  const loadVersion = useRef(0);

  // =====================================
  // KURUCU YETKISI VE FINANS VERILERI
  // =====================================

  const loadFinance = useCallback(async () => {
    const version = ++loadVersion.current;

    setLoading(true);
    setError("");

    try {
      const accessResult = await db.rpc(
        "social_v8_finance_is_founder"
      );

      if (version !== loadVersion.current) {
        return;
      }

      if (accessResult.error) {
        throw accessResult.error;
      }

      if (accessResult.data !== true) {
        setAccess("denied");
        setDashboard(null);
        setWithdrawals([]);
        setProfiles({});
        return;
      }

      setAccess("allowed");

      let query = db
        .from("social_v8_withdrawal_requests")
        .select(`
          id,
          user_id,
          amount_kurus,
          status,
          test_only,
          reviewed_at,
          review_note,
          created_at
        `)
        .eq("test_only", true)
        .order("created_at", {
          ascending: false,
        })
        .limit(100);

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const [
        dashboardResult,
        withdrawalResult,
      ] = await Promise.all([
        db.rpc(
          "social_v8_founder_finance_dashboard"
        ),
        query,
      ]);

      if (version !== loadVersion.current) {
        return;
      }

      if (dashboardResult.error) {
        throw dashboardResult.error;
      }

      if (withdrawalResult.error) {
        throw withdrawalResult.error;
      }

      if (!dashboardResult.data) {
        throw new Error(
          "Finans verileri bulunamadı."
        );
      }

      const rows =
        withdrawalResult.data || [];

      setDashboard(dashboardResult.data);
      setWithdrawals(rows);

      // Kullanıcı adlarını al.
      // Finans işlemleri UUID ile yapılır.

      const userIds = [
        ...new Set(
          rows
            .map((item) => item.user_id)
            .filter(Boolean)
        ),
      ];

      let profileMap = {};

      if (userIds.length > 0) {
        const profileResult = await db
          .from("profiles")
          .select("id, username")
          .in("id", userIds);

        if (version !== loadVersion.current) {
          return;
        }

        if (!profileResult.error) {
          profileMap = Object.fromEntries(
            (profileResult.data || []).map(
              (profile) => [
                profile.id,
                profile.username,
              ]
            )
          );
        }
      }

      setProfiles(profileMap);

    } catch (err) {
      if (version !== loadVersion.current) {
        return;
      }

      console.error("FinanceAdmin:", err);

      setAccess("error");
      setDashboard(null);
      setWithdrawals([]);
      setProfiles({});

      setError(
        "Finans verileri alınamadı. " +
        "Kurucu yetkinizi ve bağlantınızı kontrol edin."
      );

    } finally {
      if (version === loadVersion.current) {
        setLoading(false);
      }
    }

  }, [db, filter]);

  useEffect(() => {
    loadFinance();

    return () => {
      loadVersion.current++;
    };

  }, [loadFinance]);

  // =====================================
  // PARA CEKME ONAY VE RET SISTEMI
  // =====================================

  async function reviewWithdrawal(item, action) {
    if (
      access !== "allowed" ||
      operationLock.current ||
      item.status !== "pending" ||
      item.test_only !== true ||
      !["approve", "reject"].includes(action)
    ) {
      return;
    }

    const note =
      (notes[item.id] || "").trim();

    if (note.length > 300) {
      setError(
        "Açıklama en fazla 300 karakter olabilir."
      );
      return;
    }

    if (
      action === "reject" &&
      note.length < 3
    ) {
      setError(
        "Reddetme nedenini yazmanız gerekiyor."
      );
      return;
    }

    const username =
      profiles[item.user_id] ||
      item.user_id ||
      "Bilinmeyen kullanıcı";

    const amount =
      Number(item.amount_kurus) / 100;

    const accepted = window.confirm(
      "TEST PARA ÇEKME İŞLEMİ\n\n" +
      "Kullanıcı: " + username + "\n" +
      "Tutar: " + moneyTR(amount) + "\n" +
      "Karar: " +
      (
        action === "approve"
          ? "Test onayı"
          : "Reddet"
      ) +
      "\n\nGerçek banka ödemesi yapılmayacaktır." +
      "\n\nİşleme devam edilsin mi?"
    );

    if (!accepted) return;

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { data, error } = await db.rpc(
        "social_v8_review_test_withdrawal",
        {
          p_withdrawal: item.id,
          p_action: action,
          p_note: note || null,
        }
      );

      if (error) throw error;

      const expectedStatus =
        action === "approve"
          ? "simulated"
          : "rejected";

      if (data !== expectedStatus) {
        throw new Error(
          "İşlem sonucu doğrulanamadı."
        );
      }

      setSuccess(
        action === "approve"
          ? "Test çekim talebi onaylandı. " +
            "Gerçek para gönderilmedi."
          : "Çekim talebi reddedildi. " +
            "Bloke edilen test kazancı serbest bırakıldı."
      );

      setNotes((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });

      await loadFinance();

    } catch (err) {
      console.error("Withdrawal review:", err);

      await loadFinance();

      setError(
        "İşlem sonucu doğrulanamadı. " +
        "Tekrar işlem yapmadan önce talebin " +
        "güncel durumunu kontrol edin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // YETKI KONTROL EKRANI
  // =====================================

  if (access !== "allowed") {
    return (
      <div className="fa-root">

        <style>{financeCSS}</style>

        <div className="fa-access">

          {logo && (
            <img
              src={logo}
              className="fa-logo"
              alt="CAN SOFTWARE"
            />
          )}

          <div className="fa-big-icon">
            🔒
          </div>

          <h2>FOUNDER FINANCE CENTER</h2>

          {access === "checking" ? (
            <p>
              Kurucu yetkisi kontrol ediliyor...
            </p>
          ) : access === "denied" ? (
            <>
              <h3>ERİŞİM REDDEDİLDİ</h3>

              <p>
                Finans merkezi yalnızca kurucu
                hesabına açıktır.
              </p>

              <p>
                İki aşamalı doğrulama ile
                giriş yapmanız gerekiyor.
              </p>
            </>
          ) : (
            <p>
              {error ||
                "Finans merkezi yüklenemedi."}
            </p>
          )}

          {access !== "checking" && (
            <button
              type="button"
              className="fa-secondary"
              onClick={loadFinance}
            >
              TEKRAR DENE
            </button>
          )}

          {onClose && (
            <button
              type="button"
              className="fa-secondary"
              onClick={onClose}
            >
              GERİ DÖN
            </button>
          )}

        </div>
      </div>
    );
  }

  // =====================================
  // KURUCU JETON VERME PANELI
  // =====================================

  if (tab === "coins") {
    return (
      <FounderCoinManager
        db={db}
        user={user}
        logo={logo}
        onClose={() => {
          setTab("overview");
          loadFinance();
        }}
      />
    );
  }

  const stats = dashboard;

  const cards = stats ? [
    {
      icon: "👑",
      label: "KURUCU TEST KAZANCI (%30)",
      value: moneyTR(
        stats.founder_test_income_tl
      ),
      color: "gold",
    },
    {
      icon: "💰",
      label: "YAYINCI TEST KAZANÇLARI (%70)",
      value: moneyTR(
        stats.creator_test_income_tl
      ),
      color: "green",
    },
    {
      icon: "📊",
      label: "TOPLAM TEST HEDİYE DEĞERİ",
      value: moneyTR(
        stats.gross_test_income_tl
      ),
      color: "gold",
    },
    {
      icon: "🪙",
      label: "MEVCUT TEST JETONLARI",
      value: numberTR(
        stats.total_test_coins
      ),
    },
    {
      icon: "🎁",
      label: "KURUCU TARAFINDAN VERİLEN JETON",
      value: numberTR(
        stats.total_granted_coins
      ),
    },
    {
      icon: "👛",
      label: "JETON CÜZDANI SAYISI",
      value: numberTR(
        stats.wallet_count
      ),
    },
    {
      icon: "🎉",
      label: "GÖNDERİLEN HEDİYE SAYISI",
      value: numberTR(
        stats.total_gift_events
      ),
    },
    {
      icon: "💎",
      label: "HEDİYELERDE HARCANAN JETON",
      value: numberTR(
        stats.total_gift_coins
      ),
    },
    {
      icon: "🏦",
      label: "BEKLEYEN TEST ÇEKİM TALEBİ",
      value: numberTR(
        stats.pending_withdrawals
      ),
    },
    {
      icon: "⏳",
      label: "BLOKE EDİLEN TEST KAZANCI",
      value: moneyTR(
        stats.pending_withdrawal_test_tl
      ),
    },
    {
      icon: "🏢",
      label: "AKTİF AJANS SAYISI",
      value: numberTR(
        stats.agency_count
      ),
    },
    {
      icon: "👥",
      label: "TOPLAM AJANS YAYINCISI",
      value: numberTR(
        stats.agency_members
      ),
    },
  ] : [];

  // =====================================
  // FINANS YONETIM ARAYUZU
  // =====================================

  return (
    <div className="fa-root">

      <style>{financeCSS}</style>

      <header className="fa-header">

        {logo ? (
          <img
            src={logo}
            className="fa-logo"
            alt="CAN SOFTWARE"
          />
        ) : (
          <div className="fa-big-icon">
            👑
          </div>
        )}

        <div className="fa-heading">
          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>FOUNDER FINANCE CENTER</h1>

          <p>Kurucu finans yönetim merkezi</p>
        </div>

        {onClose && (
          <button
            type="button"
            className="fa-close"
            disabled={busy}
            onClick={onClose}
            aria-label="Paneli kapat"
          >
            ×
          </button>
        )}

      </header>

      <div className="fa-verified">
        🛡️ KURUCU ERİŞİMİ DOĞRULANDI
      </div>

      <div className="fa-warning">

        <strong>⚠️ TEST FİNANS MODU</strong>

        <p>
          Bu paneldeki jeton ve kazançlar
          test amaçlıdır. Gerçek kartlı ödeme
          ve banka transferi kapalıdır.
        </p>

      </div>

      {/* MENU */}

      <nav
        className="fa-tabs"
        aria-label="Finans menüsü"
      >

        {[
          ["overview", "📊 Genel Bakış"],
          ["withdrawals", "🏦 Para Çekme"],
          ["coins", "🪙 Jeton Ver"],
          ["agency", "🏢 Ajans"],
          ["payments", "💳 Ödeme Sistemi"],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            disabled={busy}
            aria-pressed={tab === value}
            className={
              "fa-tab" +
              (tab === value ? " active" : "")
            }
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}

      </nav>

      <div className="fa-toolbar">

        <span>
          {loading
            ? "Veriler güncelleniyor..."
            : "Finans yönetimi"}
        </span>

        <button
          type="button"
          className="fa-secondary"
          disabled={loading || busy}
          onClick={loadFinance}
        >
          ↻ YENİLE
        </button>

      </div>

      {error && (
        <div className="fa-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="fa-success" role="status">
          ✓ {success}
        </div>
      )}

      {/* GENEL BAKIS */}

      {tab === "overview" && (
        <>

          <div className="fa-section-title">
            FİNANS İSTATİSTİKLERİ
          </div>

          {loading && !stats && (
            <p>Finans bilgileri yükleniyor...</p>
          )}

          <div className="fa-stat-grid">

            {cards.map((item) => (
              <article
                key={item.label}
                className="fa-stat"
              >

                <div className="fa-stat-icon">
                  {item.icon}
                </div>

                <span>{item.label}</span>

                <strong
                  className={
                    item.color || ""
                  }
                >
                  {item.value}
                </strong>

              </article>
            ))}

          </div>

          {/* GELIR PAYLASIMI */}

          <section className="fa-card">

            <h2>GELİR PAYLAŞIMI</h2>

            <div className="fa-share-bar">
              <div className="fa-share-creator">
                %70
              </div>

              <div className="fa-share-founder">
                %30
              </div>
            </div>

            <div className="fa-share-grid">

              <div>
                <span>Yayıncı payı</span>

                <strong className="green">
                  %70
                </strong>
              </div>

              <div>
                <span>Kurucu payı</span>

                <strong className="gold">
                  %30
                </strong>
              </div>

            </div>

            <p className="fa-muted">
              Ajans komisyonu henüz tanımlanmadı.
              Bu tutarlar gerçek gelir değildir.
            </p>

          </section>

          {/* HIZLI ISLEMLER */}

          <section className="fa-card">

            <h2>HIZLI İŞLEMLER</h2>

            <div className="fa-action-grid">

              <button
                className="fa-primary"
                onClick={() => setTab("coins")}
              >
                🪙 KULLANICIYA JETON VER
              </button>

              <button
                className="fa-secondary"
                onClick={() =>
                  setTab("withdrawals")
                }
              >
                🏦 ÇEKİM TALEPLERİNİ GÖR
              </button>

              <button
                className="fa-secondary"
                onClick={() =>
                  setTab("agency")
                }
              >
                🏢 AJANS İSTATİSTİKLERİ
              </button>

              <button
                className="fa-secondary"
                onClick={() =>
                  setTab("payments")
                }
              >
                💳 ÖDEME BİLGİLERİ
              </button>

            </div>

          </section>

        </>
      )}

      {/* PARA CEKME TALEPLERI */}

      {tab === "withdrawals" && (
        <section className="fa-card">

          <h2>🏦 PARA ÇEKME TALEPLERİ</h2>

          <p className="fa-muted">
            Buradaki talepler yalnızca
            test işlemleridir.
          </p>

          <label htmlFor="fa-filter">
            Talep durumu
          </label>

          <select
            id="fa-filter"
            value={filter}
            disabled={busy || loading}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            <option value="pending">
              Bekleyen talepler
            </option>

            <option value="simulated">
              Test onayı verilenler
            </option>

            <option value="rejected">
              Reddedilenler
            </option>

            <option value="cancelled">
              İptal edilenler
            </option>

            <option value="all">
              Tüm talepler
            </option>
          </select>

          {loading ? (
            <p>Çekim talepleri yükleniyor...</p>
          ) : withdrawals.length === 0 ? (
            <div className="fa-empty">

              <div>📋</div>

              <h3>TALEP BULUNAMADI</h3>

              <p>
                Seçilen durumda para çekme
                talebi bulunmuyor.
              </p>

            </div>
          ) : (
            <div className="fa-withdrawals">

              {withdrawals.map((item) => (
                <article
                  key={item.id}
                  className="fa-withdrawal"
                >

                  <div className="fa-request-top">

                    <div>

                      <strong>
                        {profiles[item.user_id]
                          ? "@" +
                            profiles[item.user_id]
                          : "Kullanıcı"}
                      </strong>

                      <small>
                        {dateTR(item.created_at)}
                      </small>

                    </div>

                    <span
                      className={
                        "fa-status " + item.status
                      }
                    >
                      {STATUS_NAMES[item.status] ||
                        item.status}
                    </span>

                  </div>

                  <h3>
                    {moneyTR(
                      Number(item.amount_kurus) /
                      100
                    )}
                  </h3>

                  <div className="fa-muted">
                    Kullanıcı kimliği:
                    {" "}{item.user_id}
                  </div>

                  <p className="fa-muted">
                    TEST ÇEKİM TALEBİ
                  </p>

                  {item.status === "pending" ? (
                    <>

                      <textarea
                        rows={3}
                        maxLength={300}
                        disabled={busy}
                        aria-label="İşlem açıklaması"
                        placeholder="İşlem açıklaması veya reddetme nedeni"
                        value={notes[item.id] || ""}
                        onChange={(event) =>
                          setNotes((current) => ({
                            ...current,
                            [item.id]:
                              event.target.value,
                          }))
                        }
                      />

                      <div className="fa-request-actions">

                        <button
                          type="button"
                          className="fa-approve"
                          disabled={busy}
                          onClick={() =>
                            reviewWithdrawal(
                              item,
                              "approve"
                            )
                          }
                        >
                          ✓ TEST ONAYI
                        </button>

                        <button
                          type="button"
                          className="fa-reject"
                          disabled={busy}
                          onClick={() =>
                            reviewWithdrawal(
                              item,
                              "reject"
                            )
                          }
                        >
                          ✕ REDDET
                        </button>

                      </div>

                    </>
                  ) : (
                    <>

                      {item.reviewed_at && (
                        <p className="fa-muted">
                          İşlem tarihi:{" "}
                          {dateTR(
                            item.reviewed_at
                          )}
                        </p>
                      )}

                      {item.review_note && (
                        <p className="fa-note">
                          {item.review_note}
                        </p>
                      )}

                    </>
                  )}

                </article>
              ))}

            </div>
          )}

          <p className="fa-muted">
            Seçilen durumdaki en son
            100 talep gösterilir.
          </p>

        </section>
      )}

      {/* AJANS FINANS MERKEZI */}

      {tab === "agency" && (
        <>

          <section className="fa-agency">

            <div className="fa-agency-icon">
              👑
            </div>

            <h1>CAN MEDYA</h1>

            <p>@ahmetutkucan</p>

            <span>
              RESMÎ CAN SOCIAL AJANSI
            </span>

          </section>

          <div className="fa-stat-grid">

            <article className="fa-stat">

              <div className="fa-stat-icon">
                🏢
              </div>

              <span>PLATFORMDAKİ AKTİF AJANSLAR</span>

              <strong>
                {stats
                  ? numberTR(stats.agency_count)
                  : "—"}
              </strong>

            </article>

            <article className="fa-stat">

              <div className="fa-stat-icon">
                👥
              </div>

              <span>TOPLAM AJANS YAYINCILARI</span>

              <strong>
                {stats
                  ? numberTR(stats.agency_members)
                  : "—"}
              </strong>

            </article>

          </div>

          <section className="fa-card">

            <h2>AJANS GELİR SİSTEMİ</h2>

            <p>
              Yayıncı payı: %70
            </p>

            <p>
              Kurucu payı: %30
            </p>

            <p>
              Ajans komisyonu: Henüz belirlenmedi.
            </p>

            <p className="fa-muted">
              CAN MEDYA yayıncı yönetimi
              ayrı ajans panelinden yapılacaktır.
              Bu ekrandaki sayılar platform
              genelindeki ajans istatistikleridir.
            </p>

          </section>

        </>
      )}

      {/* ODEME SISTEMI */}

      {tab === "payments" && (
        <>

          <section className="fa-payment">

            <div className="fa-big-icon">
              💳
            </div>

            <h2>CAN SOCIAL PAYMENT</h2>

            <span>
              KARTLI ÖDEME HEDEF AÇILIŞ TARİHİ
            </span>

            <strong>18.04.2027</strong>

            <p>
              Ödeme sağlayıcısı henüz
              sisteme bağlanmadı.
            </p>

            <button
              type="button"
              className="fa-primary"
              disabled
            >
              KARTLI ÖDEME KAPALI
            </button>

          </section>

          <section className="fa-card">

            <h2>ÖDEME AYARLARI</h2>

            {[
              [
                "Jeton birim fiyatı",
                "0,05 TL",
              ],
              [
                "Para birimi",
                "TRY",
              ],
              [
                "Kartlı ödeme",
                "Kapalı",
              ],
              [
                "FAST / EFT / Havale",
                "Kullanılmıyor",
              ],
              [
                "Gerçek para çekme",
                "Kapalı",
              ],
              [
                "WhatsApp destek",
                "Kullanılabilir",
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="fa-setting"
              >
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}

            <a
              className="fa-whatsapp"
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              💬 RESMÎ WHATSAPP DESTEK
            </a>

          </section>

          <section className="fa-card">

            <h2>🔒 ÖDEME GÜVENLİĞİ</h2>

            <p className="fa-muted">
              Kart numarası, CVV, banka şifresi
              ve doğrulama kodları WhatsApp
              üzerinden istenmez.
            </p>

            <p className="fa-muted">
              Kartlı ödeme sistemi, gerekli
              sağlayıcı onayları ve güvenlik
              kontrolleri tamamlandıktan sonra
              ayrıca etkinleştirilecektir.
            </p>

          </section>

        </>
      )}

      {/* ALT BOLUM */}

      <footer className="fa-footer">

        {logo && (
          <img
            src={logo}
            alt="CAN SOFTWARE"
          />
        )}

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>
          CAN SOCIAL V8.0 FINANCE SYSTEM
        </span>

        <small>🇹🇷 Türkiye'den Dünyaya</small>

      </footer>

    </div>
  );
}

// =====================================
// PREMIUM FINANS PANELI CSS
// =====================================

const financeCSS = `

.fa-root,
.fa-root * {
  box-sizing: border-box;
}

.fa-root {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px;
  background: #09090d;
  color: #ffffff;
  border-radius: 20px;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.fa-root button,
.fa-root textarea,
.fa-root select {
  font-family: inherit;
}

.fa-root button {
  cursor: pointer;
}

.fa-root button:disabled {
  opacity: .55;
  cursor: not-allowed;
}

.fa-root button:focus-visible,
.fa-root a:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

.fa-header {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 25px;
}

.fa-logo {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #ff3333;
  box-shadow: 0 0 20px #ff333344;
}

.fa-heading {
  flex: 1;
  min-width: 0;
}

.fa-heading span {
  color: #aaaaaa;
  font-size: 11px;
  letter-spacing: 2px;
}

.fa-heading h1 {
  color: #ff3333;
  font-size: clamp(18px, 4vw, 28px);
  margin: 6px 0;
  overflow-wrap: anywhere;
}

.fa-heading p {
  font-size: 13px;
  color: #bbbbbb;
  margin: 0;
}

.fa-close {
  width: 42px;
  height: 42px;
  background: #222229;
  border: 1px solid #44444b;
  color: white;
  border-radius: 10px;
  font-size: 25px;
}

.fa-verified {
  padding: 15px;
  border: 1px solid #735a20;
  border-radius: 12px;
  background: #231d10;
  color: #ffd54a;
  font-weight: 800;
  font-size: 12px;
}

.fa-warning {
  margin: 18px 0;
  background: #2b2110;
  border: 1px solid #826222;
  border-radius: 12px;
  padding: 18px;
  color: #ffe29a;
  font-size: 13px;
  line-height: 1.7;
}

.fa-warning p {
  margin: 8px 0 0;
}

.fa-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin: 24px 0;
}

.fa-tab {
  flex: 1;
  min-width: 130px;
  padding: 13px 10px;
  border-radius: 10px;
  border: 1px solid #35353e;
  color: #dddddd;
  background: #18181e;
  font-size: 12px;
  font-weight: 700;
}

.fa-tab.active {
  color: white;
  border-color: #ff3333;
  background: #3b1111;
  box-shadow: 0 0 12px #ff222222;
}

.fa-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  color: #aaaaaa;
  font-size: 12px;
}

.fa-section-title {
  color: #ffd54a;
  font-weight: 800;
  font-size: 16px;
  margin: 20px 0;
}

.fa-stat-grid {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.fa-stat {
  min-width: 0;
  padding: 21px;
  background: #17171d;
  border: 1px solid #34343d;
  border-radius: 15px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 11px;
}

.fa-stat-icon {
  font-size: 31px;
}

.fa-stat > span {
  color: #bbbbbb;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.5;
}

.fa-stat > strong {
  color: #ffffff;
  font-size: clamp(17px, 4vw, 25px);
  overflow-wrap: anywhere;
}

.fa-root .gold {
  color: #ffd54a;
}

.fa-root .green {
  color: #4ade80;
}

.fa-card {
  padding: 24px;
  background: #17171d;
  border: 1px solid #34343d;
  border-radius: 17px;
  margin: 20px 0;
}

.fa-card h2 {
  color: #ffd54a;
  font-size: 17px;
  margin: 0 0 22px;
}

.fa-card p {
  line-height: 1.6;
}

.fa-share-bar {
  height: 35px;
  display: flex;
  border-radius: 9px;
  overflow: hidden;
  margin: 20px 0;
}

.fa-share-creator {
  width: 70%;
  background: #16803b;
  color: white;
  display: grid;
  place-items: center;
  font-weight: bold;
}

.fa-share-founder {
  width: 30%;
  background: #bd1515;
  color: white;
  display: grid;
  place-items: center;
  font-weight: bold;
}

.fa-share-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.fa-share-grid > div {
  padding: 19px;
  border-radius: 11px;
  background: #101015;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.fa-share-grid span {
  color: #bbbbbb;
  font-size: 12px;
}

.fa-share-grid strong {
  font-size: 26px;
}

.fa-action-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.fa-primary,
.fa-secondary,
.fa-approve,
.fa-reject {
  border-radius: 10px;
  padding: 13px 17px;
  font-size: 12px;
  font-weight: 800;
  color: white;
}

.fa-primary {
  border: 1px solid #ff4444;
  background: linear-gradient(
    135deg,
    #df2020,
    #900000
  );
}

.fa-secondary {
  border: 1px solid #42424d;
  background: #24242b;
}

.fa-approve {
  background: #146f36;
  border: 1px solid #219e4c;
}

.fa-reject {
  background: #891b1b;
  border: 1px solid #d33b3b;
}

.fa-root label {
  display: block;
  margin: 15px 0 8px;
  color: #dddddd;
  font-size: 13px;
}

.fa-root select,
.fa-root textarea {
  width: 100%;
  padding: 14px;
  background: #0e0e13;
  color: #ffffff;
  border: 1px solid #43434d;
  border-radius: 10px;
  font-size: 14px;
}

.fa-root textarea {
  resize: vertical;
  min-height: 85px;
}

.fa-withdrawals {
  display: flex;
  flex-direction: column;
  gap: 15px;
  margin-top: 22px;
}

.fa-withdrawal {
  padding: 20px;
  border-radius: 14px;
  border: 1px solid #363640;
  background: #101015;
}

.fa-request-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.fa-request-top strong {
  font-size: 16px;
  overflow-wrap: anywhere;
}

.fa-request-top small {
  display: block;
  color: #aaaaaa;
  font-size: 11px;
  margin-top: 7px;
}

.fa-withdrawal h3 {
  font-size: 29px;
  color: #ffd54a;
  margin: 19px 0 8px;
}

.fa-status {
  border-radius: 7px;
  padding: 7px 10px;
  font-size: 11px;
  font-weight: 700;
  color: #dddddd;
  background: #303039;
}

.fa-status.pending {
  background: #37290d;
  color: #ffd54a;
}

.fa-status.simulated {
  background: #163b24;
  color: #86efac;
}

.fa-status.rejected {
  background: #431717;
  color: #ffaaaa;
}

.fa-request-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 11px;
  margin-top: 13px;
}

.fa-note {
  color: #cccccc;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.fa-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.fa-empty {
  text-align: center;
  padding: 38px 12px;
  color: #aaaaaa;
}

.fa-empty > div {
  font-size: 42px;
}

.fa-empty h3 {
  color: #dddddd;
  font-size: 15px;
}

.fa-agency,
.fa-payment {
  text-align: center;
  padding: 38px 20px;
  border-radius: 17px;
  border: 1px solid #75571d;
  background: linear-gradient(
    135deg,
    #2b210e,
    #111116
  );
  margin-bottom: 24px;
}

.fa-agency-icon {
  font-size: 60px;
}

.fa-agency h1 {
  color: #ffd54a;
  font-size: 35px;
  margin: 12px 0;
}

.fa-agency p {
  color: #cccccc;
}

.fa-agency > span {
  color: #ffd54a;
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: bold;
}

.fa-payment h2 {
  color: #ff4444;
}

.fa-payment > span {
  display: block;
  font-size: 11px;
  color: #cccccc;
}

.fa-payment > strong {
  display: block;
  font-size: 38px;
  color: #ffd54a;
  margin: 15px 0;
}

.fa-payment p {
  color: #bbbbbb;
  font-size: 13px;
}

.fa-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid #33333d;
  font-size: 13px;
}

.fa-setting span {
  color: #bbbbbb;
}

.fa-setting strong {
  color: #ffd54a;
}

.fa-whatsapp {
  display: block;
  text-align: center;
  padding: 16px;
  color: white !important;
  background: #128c7e;
  border-radius: 10px;
  text-decoration: none;
  font-weight: 800;
  font-size: 13px;
  margin-top: 22px;
}

.fa-error,
.fa-success {
  padding: 17px;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.6;
  margin: 15px 0;
}

.fa-error {
  background: #3b1414;
  border: 1px solid #9b2828;
  color: #ffb5b5;
}

.fa-success {
  background: #122f1d;
  border: 1px solid #286e41;
  color: #98f4b7;
}

.fa-access {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
  padding: 45px 20px;
}

.fa-access h2,
.fa-access h3 {
  color: #ff4444;
  margin: 0;
}

.fa-access p {
  max-width: 450px;
  color: #cccccc;
  font-size: 14px;
  line-height: 1.7;
}

.fa-big-icon {
  font-size: 50px;
}

.fa-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 30px 10px 15px;
}

.fa-footer img {
  width: 55px;
  height: 55px;
  object-fit: cover;
  border-radius: 50%;
  border: 1px solid #ff4444;
}

.fa-footer strong {
  color: #ff4444;
  font-size: 13px;
}

.fa-footer span,
.fa-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

@media (max-width: 850px) {

  .fa-stat-grid {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

}

@media (max-width: 540px) {

  .fa-root {
    padding: 12px;
    border-radius: 12px;
  }

  .fa-header {
    gap: 10px;
  }

  .fa-logo {
    width: 46px;
    height: 46px;
  }

  .fa-stat-grid {
    gap: 9px;
  }

  .fa-stat {
    padding: 14px;
  }

  .fa-stat-icon {
    font-size: 26px;
  }

  .fa-stat > strong {
    font-size: 18px;
  }

  .fa-stat > span {
    font-size: 9px;
  }

  .fa-card {
    padding: 15px;
  }

  .fa-action-grid {
    grid-template-columns: 1fr;
  }

  .fa-tab {
    min-width: 100px;
    font-size: 11px;
  }

  .fa-withdrawal {
    padding: 15px;
  }

  .fa-payment > strong {
    font-size: 29px;
  }

}

`;
