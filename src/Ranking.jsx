
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import { CAN_MEDYA_LOGO } from "./AgencyBadge";

const REFRESH_INTERVAL = 60000;

const RANKING_TYPES = [
  ["creator", "🎙️ Yayıncılar"],
  ["sender", "💎 Destekçiler"],
  ["agency", "👑 Ajanslar"],
];

const RANKING_PERIODS = [
  ["daily", "Günlük"],
  ["weekly", "Haftalık"],
  ["monthly", "Aylık"],
  ["all", "Tüm Zamanlar"],
];

const DEFAULT_PREFERENCES = {
  creator_visible: false,
  sender_visible: false,
  agency_visible: false,
};

const numberTR = (value) =>
  Number(value ?? 0).toLocaleString("tr-TR");

// =====================================
// SIRALAMA LOGOSU
// =====================================

function RankingLogo({ item, kind }) {
  const [failed, setFailed] = useState(false);

  const isCanMedya =
    kind === "agency" &&
    item.display_name?.trim().toUpperCase() ===
      "CAN MEDYA";

  if (isCanMedya && !failed) {
    return (
      <img
        className="crk-avatar"
        src={CAN_MEDYA_LOGO}
        alt="CAN MEDYA"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div
      className="crk-avatar crk-avatar-fallback"
      aria-hidden="true"
    >
      {kind === "agency"
        ? "👑"
        : kind === "sender"
        ? "💎"
        : "🎙️"}
    </div>
  );
}

// =====================================
// SIRALAMA DERECESI
// =====================================

function RankMedal({ position }) {
  const rank = Number(position);

  return (
    <div className={"crk-medal rank-" + rank}>
      {rank === 1
        ? "🥇"
        : rank === 2
        ? "🥈"
        : rank === 3
        ? "🥉"
        : Number.isSafeInteger(rank) && rank > 0
        ? "#" + rank
        : "—"}
    </div>
  );
}

// =====================================
// ANA SIRALAMA BILESENI
// =====================================

export default function Ranking({
  db,
  user,
  logo,
  onClose,
}) {
  if (!db || !user?.id) {
    return (
      <div>Giriş yapmanız gerekiyor.</div>
    );
  }

  return (
    <RankingContent
      key={user.id}
      db={db}
      user={user}
      logo={logo}
      onClose={onClose}
    />
  );
}

function RankingContent({
  db,
  user,
  logo,
  onClose,
}) {
  const [kind, setKind] =
    useState("creator");

  const [period, setPeriod] =
    useState("daily");

  const [page, setPage] =
    useState("ranking");

  const [snapshot, setSnapshot] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [preferences, setPreferences] =
    useState({ ...DEFAULT_PREFERENCES });

  const [savedPreferences, setSavedPreferences] =
    useState(null);

  const [ownerAgency, setOwnerAgency] =
    useState(null);

  const [settingsLoading, setSettingsLoading] =
    useState(true);

  const [settingsReady, setSettingsReady] =
    useState(false);

  const [settingsError, setSettingsError] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [success, setSuccess] =
    useState("");

  const [updatedAt, setUpdatedAt] =
    useState(null);

  const rankingVersion = useRef(0);
  const settingsVersion = useRef(0);
  const saveLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  // =====================================
  // SUPABASE SIRALAMA VERILERI
  // =====================================

  const loadRanking = useCallback(
    async (silent = false) => {
      const version = ++rankingVersion.current;

      if (!silent) {
        setLoading(true);
      }

      setError("");

      try {
        const { data, error } = await db.rpc(
          "social_v9_rankings",
          {
            p_kind: kind,
            p_window: period,
          }
        );

        if (
          !mounted.current ||
          version !== rankingVersion.current
        ) {
          return false;
        }

        if (error) throw error;

        if (!Array.isArray(data)) {
          throw new Error(
            "Geçersiz sıralama verisi."
          );
        }

        // Yalnizca sunucudan gelen test
        // siralama kayitlarini kabul et.

        const rows = data.filter((item) => {
          return (
            item.test_only === true &&
            typeof item.display_name === "string" &&
            Number.isSafeInteger(
              Number(item.position)
            ) &&
            Number(item.position) >= 1 &&
            Number.isFinite(
              Number(item.total_coins)
            ) &&
            Number(item.total_coins) > 0 &&
            (
              kind === "agency"
                ? Boolean(item.agency_id)
                : Boolean(item.user_id)
            )
          );
        });

        // Siralamayi sunucu belirler.
        // CAN MEDYA icin ekstra puan yoktur.

        rows.sort(
          (a, b) =>
            Number(a.position) -
            Number(b.position)
        );

        setSnapshot({
          kind,
          period,
          rows: rows.slice(0, 50),
        });

        setUpdatedAt(new Date());

        return true;

      } catch (err) {
        if (
          !mounted.current ||
          version !== rankingVersion.current
        ) {
          return false;
        }

        console.error(
          "CAN SOCIAL Ranking:",
          err
        );

        setSnapshot(null);

        setError(
          "Sıralama bilgileri alınamadı. " +
          "Lütfen tekrar deneyin."
        );

        return false;

      } finally {
        if (
          mounted.current &&
          version === rankingVersion.current
        ) {
          setLoading(false);
        }
      }
    },
    [db, kind, period]
  );

  // =====================================
  // OTOMATIK SIRALAMA YENILEME
  // =====================================

  useEffect(() => {
    loadRanking();

    const timer = window.setInterval(() => {
      if (
        page === "ranking" &&
        !saveLock.current &&
        document.visibilityState === "visible"
      ) {
        loadRanking(true);
      }
    }, REFRESH_INTERVAL);

    return () => {
      rankingVersion.current++;

      window.clearInterval(timer);
    };

  }, [loadRanking, page]);

  // =====================================
  // KULLANICI GORUNURLUK AYARLARI
  // =====================================

  const loadPreferences = useCallback(async () => {
    const version = ++settingsVersion.current;

    setSettingsLoading(true);
    setSettingsReady(false);
    setSettingsError("");

    try {
      const [
        preferencesResult,
        agencyResult,
      ] = await Promise.all([

        db
          .from("social_v8_ranking_preferences")
          .select(`
            creator_visible,
            sender_visible,
            agency_visible
          `)
          .eq("user_id", user.id)
          .maybeSingle(),

        db
          .from("social_v8_agencies")
          .select("id, name, official")
          .eq("owner_id", user.id)
          .eq("active", true)
          .maybeSingle(),

      ]);

      if (
        !mounted.current ||
        version !== settingsVersion.current
      ) {
        return false;
      }

      if (preferencesResult.error) {
        throw preferencesResult.error;
      }

      if (agencyResult.error) {
        throw agencyResult.error;
      }

      const values =
        preferencesResult.data ||
        DEFAULT_PREFERENCES;

      const current = {
        creator_visible:
          values.creator_visible === true,

        sender_visible:
          values.sender_visible === true,

        agency_visible:
          Boolean(agencyResult.data) &&
          values.agency_visible === true,
      };

      setPreferences(current);

      setSavedPreferences(current);

      setOwnerAgency(
        agencyResult.data || null
      );

      setSettingsReady(true);

      return true;

    } catch (err) {
      if (
        !mounted.current ||
        version !== settingsVersion.current
      ) {
        return false;
      }

      console.error(
        "Ranking preferences:",
        err
      );

      setSettingsReady(false);

      setSettingsError(
        "Sıralama ayarları alınamadı. " +
        "Ayarları yeniden yükleyin."
      );

      return false;

    } finally {
      if (
        mounted.current &&
        version === settingsVersion.current
      ) {
        setSettingsLoading(false);
      }
    }

  }, [db, user.id]);

  useEffect(() => {
    loadPreferences();

    return () => {
      settingsVersion.current++;
    };

  }, [loadPreferences]);

  // =====================================
  // GORUNURLUK AYARLARINI KAYDET
  // =====================================

  const changed =
    savedPreferences !== null &&
    Object.keys(DEFAULT_PREFERENCES).some(
      (key) =>
        preferences[key] !==
        savedPreferences[key]
    );

  async function savePreferences(event) {
    event.preventDefault();

    if (
      saveLock.current ||
      !settingsReady ||
      settingsLoading ||
      !changed
    ) {
      return;
    }

    saveLock.current = true;

    setSaving(true);
    setSuccess("");
    setSettingsError("");

    const selectedPreferences = {
      ...preferences,

      agency_visible:
        Boolean(ownerAgency) &&
        preferences.agency_visible,
    };

    try {
      const { error } = await db.rpc(
        "social_v8_set_ranking_preferences",
        {
          p_creator:
            selectedPreferences.creator_visible,

          p_sender:
            selectedPreferences.sender_visible,

          p_agency:
            selectedPreferences.agency_visible,
        }
      );

      if (error) throw error;

      if (!mounted.current) return;

      const refreshed =
        await loadPreferences();

      if (!mounted.current) return;

      if (!refreshed) {
        setSettingsError(
          "Kaydetme isteği tamamlandı ancak " +
          "güncel ayarlar doğrulanamadı."
        );

        return;
      }

      setSuccess(
        "Sıralama görünürlük ayarlarınız güncellendi."
      );

      await loadRanking();

    } catch (err) {
      console.error(
        "Ranking settings save:",
        err
      );

      if (mounted.current) {
        setSettingsError(
          "Ayarlar kaydedilemedi veya " +
          "işlem sonucu doğrulanamadı."
        );
      }

    } finally {
      saveLock.current = false;

      if (mounted.current) {
        setSaving(false);
      }
    }
  }

  function togglePreference(key) {
    if (
      saving ||
      settingsLoading ||
      !settingsReady
    ) {
      return;
    }

    if (
      key === "agency_visible" &&
      !ownerAgency
    ) {
      return;
    }

    setSuccess("");

    setPreferences((current) => ({
      ...current,
      [key]: !current[key],
    }));
  }

  // =====================================
  // AKTIF SIRALAMA
  // =====================================

  const currentSnapshot =
    snapshot?.kind === kind &&
    snapshot?.period === period
      ? snapshot
      : null;

  const rankings =
    currentSnapshot?.rows || [];

  const firstPlace = rankings.find(
    (item) => Number(item.position) === 1
  );

  const periodDescription =
    period === "daily"
      ? "Son 24 saat"
      : period === "weekly"
      ? "Son 7 gün"
      : period === "monthly" ? "Son 30 gün" : "Tüm zamanlar";

  const rankingTitle =
    kind === "creator"
      ? "EN ÇOK HEDİYE ALAN YAYINCILAR"
      : kind === "sender"
      ? "EN ÇOK HEDİYE GÖNDERENLER"
      : "AJANS LİDERLİK SIRALAMASI";

  const scoreLabel =
    kind === "sender"
      ? "Gönderilen hediye jetonu"
      : "Alınan hediye jetonu";

  function displayName(item) {
    if (kind === "agency") {
      return item.display_name;
    }

    return (
      "@" +
      item.display_name.replace(/^@/, "")
    );
  }

  function isMyRanking(item) {
    if (kind === "agency") {
      return (
        ownerAgency?.id === item.agency_id
      );
    }

    return item.user_id === user.id;
  }

  // =====================================
  // SIRALAMA ARAYUZU
  // =====================================

  return (
    <div className="crk-root">

      <style>{rankingCSS}</style>

      <header className="crk-header">

        {logo ? (
          <img
            src={logo}
            className="crk-site-logo"
            alt="CAN SOCIAL"
          />
        ) : (
          <div className="crk-big-icon">
            🏆
          </div>
        )}

        <div className="crk-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>CAN SOCIAL RANKING</h1>

          <p>Liderlik ve sıralama merkezi</p>

        </div>

        {onClose && (
          <button
            type="button"
            className="crk-close"
            disabled={saving}
            onClick={onClose}
            aria-label="Sıralamayı kapat"
          >
            ×
          </button>
        )}

      </header>

      {/* ANA BASLIK */}

      <section className="crk-hero">

        <div className="crk-trophy">
          🏆
        </div>

        <h1>CAN SOCIAL LEADERBOARD</h1>

        <p>
          Yayıncılar, destekçiler ve ajanslar
        </p>

        <span>V8.0 RANKING SYSTEM</span>

      </section>

      {/* TEST MODU */}

      <div className="crk-warning">

        <strong>⚠️ TEST SIRALAMASI</strong>

        <p>
          Sıralamalar test hediyelerine göre
          hesaplanır. Gerçek gelir veya
          gerçek ödeme miktarını göstermez.
        </p>

      </div>

      {/* ANA MENU */}

      <nav
        className="crk-tabs"
        aria-label="Sıralama menüsü"
      >

        <button
          type="button"
          disabled={saving}
          className={
            "crk-tab" +
            (page === "ranking" ? " active" : "")
          }
          aria-pressed={page === "ranking"}
          onClick={() => setPage("ranking")}
        >
          🏆 SIRALAMALAR
        </button>

        <button
          type="button"
          disabled={saving}
          className={
            "crk-tab" +
            (page === "settings" ? " active" : "")
          }
          aria-pressed={page === "settings"}
          onClick={() => setPage("settings")}
        >
          ⚙️ KATILIM AYARLARI
        </button>

      </nav>

      {/* SIRALAMA EKRANI */}

      {page === "ranking" && (
        <>

          {/* SIRALAMA TURLERI */}

          <div className="crk-type-grid">

            {RANKING_TYPES.map(
              ([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={
                    "crk-type" +
                    (kind === value ? " active" : "")
                  }
                  aria-pressed={kind === value}
                  onClick={() => setKind(value)}
                >
                  {label}
                </button>
              )
            )}

          </div>

          {/* ZAMAN FILTRELERI */}

          <div className="crk-period-grid">

            {RANKING_PERIODS.map(
              ([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={
                    "crk-period" +
                    (
                      period === value
                        ? " active"
                        : ""
                    )
                  }
                  aria-pressed={period === value}
                  onClick={() => setPeriod(value)}
                >
                  {label}
                </button>
              )
            )}

          </div>

          <div className="crk-toolbar">

            <div>

              <strong>{periodDescription}</strong>

              <small>
                {loading
                  ? "Sıralama yükleniyor..."
                  : currentSnapshot && updatedAt
                  ? "Son güncelleme: " +
                    updatedAt.toLocaleTimeString(
                      "tr-TR",
                      {
                        timeZone: "Europe/Istanbul",
                      }
                    )
                  : "Sıralama merkezi"}
              </small>

            </div>

            <button
              type="button"
              className="crk-secondary"
              disabled={loading}
              onClick={() => loadRanking()}
            >
              ↻ YENİLE
            </button>

          </div>

          {error && (
            <div className="crk-error" role="alert">

              <p>{error}</p>

              <button
                type="button"
                className="crk-secondary"
                onClick={() => loadRanking()}
              >
                TEKRAR DENE
              </button>

            </div>
          )}

          {loading && !currentSnapshot && (
            <div className="crk-empty">

              <div className="crk-spinner" />

              <p>Sıralamalar yükleniyor...</p>

            </div>
          )}

          {/* BIRINCI SIRA */}

          {firstPlace && (
            <section className="crk-champion">

              <div className="crk-crown">
                👑
              </div>

              <span>
                {period === "daily"
                  ? "GÜNLÜK LİDER"
                  : period === "weekly"
                  ? "HAFTALIK LİDER"
                  : period === "monthly" ? "AYLIK LİDER" : "TÜM ZAMANLARIN LİDERİ"}
              </span>

              <div className="crk-champion-avatar">

                <RankingLogo
                  key={
                    firstPlace.agency_id ||
                    firstPlace.user_id
                  }
                  item={firstPlace}
                  kind={kind}
                />

              </div>

              <h2>{displayName(firstPlace)}</h2>

              <strong>
                {numberTR(firstPlace.total_coins)}
                {" "}🪙
              </strong>

              <p>{scoreLabel}</p>

              {rankings.filter(
                (item) =>
                  Number(item.position) === 1
              ).length > 1 && (
                <small>Birincilik paylaşılıyor.</small>
              )}

            </section>
          )}

          {/* ILK 50 SIRALAMASI */}

          <section className="crk-card">

            <div className="crk-list-header">

              <h2>{rankingTitle}</h2>

              <span>İLK 50</span>

            </div>

            {!loading &&
              currentSnapshot &&
              rankings.length === 0 && (
                <div className="crk-empty">

                  <div>🏆</div>

                  <h3>HENÜZ SIRALAMA YOK</h3>

                  <p>
                    Bu kategoride ve zaman aralığında
                    gösterilebilir hediye kaydı yok.
                  </p>

                  <button
                    type="button"
                    className="crk-primary"
                    onClick={() =>
                      setPage("settings")
                    }
                  >
                    SIRALAMAYA KATIL
                  </button>

                </div>
              )}

            <div className="crk-list">

              {rankings.map((item) => {

                const rank = Number(
                  item.position
                );

                const mine = isMyRanking(item);

                return (
                  <article
                    key={
                      kind + ":" +
                      (
                        item.agency_id ||
                        item.user_id
                      )
                    }
                    className={
                      "crk-row rank-" +
                      rank +
                      (mine ? " mine" : "")
                    }
                  >

                    <RankMedal
                      position={item.position}
                    />

                    <RankingLogo
                      item={item}
                      kind={kind}
                    />

                    <div className="crk-user">

                      <strong>
                        {displayName(item)}
                      </strong>

                      <small>
                        {kind === "agency"
                          ? "AJANS"
                          : kind === "creator"
                          ? "YAYINCI"
                          : "DESTEKÇİ"}
                      </small>

                      {mine && (
                        <span className="crk-you">
                          {kind === "agency"
                            ? "AJANSINIZ"
                            : "SİZ"}
                        </span>
                      )}

                    </div>

                    <div className="crk-score">

                      <strong>
                        {numberTR(item.total_coins)}
                        {" "}🪙
                      </strong>

                      <small>TEST HEDİYE JETONU</small>

                    </div>

                  </article>
                );
              })}

            </div>

            <p className="crk-muted">
              Sıralamaya katılan ve sizin için
              görünür olan hesaplar gösterilir.
              Eşit puan alanlar aynı dereceye
              sahip olabilir.
            </p>

          </section>

        </>
      )}

      {/* GORUNURLUK VE KATILIM AYARLARI */}

      {page === "settings" && (
        <section className="crk-card">

          <h2>⚙️ SIRALAMAYA KATILIM</h2>

          <p className="crk-muted">
            Hangi sıralamalarda görünmek
            istediğinizi seçebilirsiniz.
            Katılım zorunlu değildir.
          </p>

          {settingsLoading && (
            <p>Ayarlar yükleniyor...</p>
          )}

          {settingsError && (
            <div
              className="crk-error"
              role="alert"
            >
              {settingsError}
            </div>
          )}

          {success && (
            <div
              className="crk-success"
              role="status"
            >
              ✓ {success}
            </div>
          )}

          {!settingsLoading &&
            !settingsReady && (
              <button
                type="button"
                className="crk-secondary"
                disabled={saving}
                onClick={loadPreferences}
              >
                AYARLARI YENİDEN YÜKLE
              </button>
            )}

          <form onSubmit={savePreferences}>

            {[
              [
                "creator_visible",
                "🎙️",
                "Yayıncı sıralaması",
                "Aldığınız test hediyeleriyle sıralamada görünün.",
              ],
              [
                "sender_visible",
                "💎",
                "Destekçi sıralaması",
                "Gönderdiğiniz test hediyeleriyle sıralamada görünün.",
              ],
            ].map(
              ([key, icon, title, description]) => (
                <label
                  className="crk-setting"
                  key={key}
                >

                  <div className="crk-setting-icon">
                    {icon}
                  </div>

                  <div className="crk-setting-text">

                    <strong>{title}</strong>

                    <small>{description}</small>

                  </div>

                  <input
                    type="checkbox"
                    className="crk-switch"
                    checked={preferences[key]}
                    disabled={
                      saving ||
                      settingsLoading ||
                      !settingsReady
                    }
                    onChange={() =>
                      togglePreference(key)
                    }
                  />

                </label>
              )
            )}

            {/* AJANS SAHIBI AYARI */}

            {ownerAgency && (
              <label className="crk-setting">

                {ownerAgency.name === "CAN MEDYA" &&
                ownerAgency.official === true ? (
                  <RankingLogo
                    item={{
                      display_name:
                        ownerAgency.name,
                    }}
                    kind="agency"
                  />
                ) : (
                  <div className="crk-setting-icon">
                    👑
                  </div>
                )}

                <div className="crk-setting-text">

                  <strong>
                    {ownerAgency.name}
                    {" "}— Ajans sıralaması
                  </strong>

                  <small>
                    Ajansınızın sıralamada
                    görünmesine izin verin.
                  </small>

                </div>

                <input
                  type="checkbox"
                  className="crk-switch"
                  checked={
                    preferences.agency_visible
                  }
                  disabled={
                    saving ||
                    settingsLoading ||
                    !settingsReady
                  }
                  onChange={() =>
                    togglePreference(
                      "agency_visible"
                    )
                  }
                />

              </label>
            )}

            <button
              type="submit"
              className="crk-primary crk-full"
              disabled={
                saving ||
                settingsLoading ||
                !settingsReady ||
                !changed
              }
            >
              {saving
                ? "KAYDEDİLİYOR..."
                : "✓ AYARLARI KAYDET"}
            </button>

            {settingsReady && !changed && (
              <p className="crk-muted">
                Kaydedilmemiş değişiklik yok.
              </p>
            )}

          </form>

          <div className="crk-information">

            <h3>🔒 GİZLİLİK AYARLARI</h3>

            <p>
              Sıralama görünürlüğünüzü kapatmanız
              jeton bakiyenizi veya hediye
              kayıtlarınızı silmez.
            </p>

            <p>
              Ajans sıralamasına katılımı yalnızca
              kayıtlı ajans sahibi yönetebilir.
            </p>

            <p>
              Ajans puanı hesaplanırken
              sıralamaya katılan mevcut yayıncıların
              üyelik sonrası uygun hediyeleri
              dikkate alınır.
            </p>

          </div>

        </section>
      )}

      {/* SIRALAMA KURALLARI */}

      <section className="crk-information">

        <h3>📊 SIRALAMA NASIL ÇALIŞIR?</h3>

        <p>
          Yayıncılar aldıkları, destekçiler ise
          gönderdikleri test hediye jetonları
          üzerinden sıralanır.
        </p>

        <p>
          Ajans sıralaması uygun ajans
          yayıncılarının hediye performansına
          göre oluşturulur.
        </p>

        <p>
          Günlük sıralama son 24 saati,
          haftalık sıralama son 7 günü, aylık sıralama son 30 günü kapsar.
        </p>

        <p>
          Sıralamalar ekran açıkken yaklaşık
          60 saniyede bir güncellenir.
        </p>

      </section>

      {/* ALT BOLUM */}

      <footer className="crk-footer">

        {logo && (
          <img
            src={logo}
            alt="CAN SOFTWARE"
          />
        )}

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>
          CAN SOCIAL RANKING V8.0
        </span>

        <small>🇹🇷 Türkiye'den Dünyaya</small>

      </footer>

    </div>
  );
}

// =====================================
// PREMIUM SIRALAMA CSS TASARIMI
// =====================================

const rankingCSS = `

.crk-root,
.crk-root * {
  box-sizing: border-box;
}

.crk-root {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px;
  background: #09090d;
  color: #ffffff;
  border-radius: 20px;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.crk-root button {
  font-family: inherit;
  cursor: pointer;
}

.crk-root button:disabled,
.crk-root input:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.crk-root button:focus-visible,
.crk-root input:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

/* UST BOLUM */

.crk-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.crk-site-logo {
  width: 70px;
  height: 70px;
  border: 2px solid #ff3333;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 0 20px #ff333344;
}

.crk-big-icon {
  font-size: 45px;
}

.crk-heading {
  flex: 1;
  min-width: 0;
}

.crk-heading > span {
  font-size: 10px;
  color: #aaaaaa;
  letter-spacing: 2px;
}

.crk-heading h1 {
  color: #ff3333;
  font-size: clamp(18px, 4vw, 28px);
  margin: 7px 0;
  overflow-wrap: anywhere;
}

.crk-heading p {
  color: #bbbbbb;
  font-size: 13px;
  margin: 0;
}

.crk-close {
  width: 42px;
  height: 42px;
  background: #24242b;
  border: 1px solid #444;
  border-radius: 10px;
  color: white;
  font-size: 26px;
}

/* PREMIUM BASLIK */

.crk-hero {
  text-align: center;
  padding: 35px 20px;
  border: 1px solid #9b7529;
  border-radius: 20px;
  background: radial-gradient(
    ellipse at top,
    #4a320d,
    #191519 60%,
    #101015
  );
  box-shadow: 0 0 25px #d4af3722;
}

.crk-trophy {
  font-size: 65px;
}

.crk-hero h1 {
  color: #ffd54a;
  font-size: clamp(21px, 5vw, 35px);
  margin: 15px 0;
  overflow-wrap: anywhere;
}

.crk-hero p {
  font-size: 14px;
  color: #cccccc;
}

.crk-hero > span {
  display: inline-block;
  font-size: 10px;
  color: #ffd54a;
  letter-spacing: 2px;
  font-weight: bold;
  padding: 9px 12px;
  border-radius: 7px;
  background: #30250e;
  border: 1px solid #806222;
}

/* TEST MODU */

.crk-warning {
  background: #2b2110;
  border: 1px solid #806222;
  color: #ffe29a;
  padding: 17px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.7;
  margin: 20px 0;
}

.crk-warning p {
  margin: 7px 0 0;
}

/* MENULER */

.crk-tabs {
  display: flex;
  gap: 10px;
  margin: 22px 0;
}

.crk-tab,
.crk-type {
  flex: 1;
  min-width: 0;
  padding: 14px 10px;
  border-radius: 10px;
  background: #19191f;
  border: 1px solid #373740;
  color: #dddddd;
  font-size: 12px;
  font-weight: bold;
}

.crk-tab.active,
.crk-type.active {
  background: #391414;
  border-color: #ff3333;
  color: #ffffff;
  box-shadow: 0 0 12px #ff222222;
}

.crk-type-grid,
.crk-period-grid {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 15px 0;
}

.crk-period {
  padding: 12px 8px;
  border-radius: 9px;
  background: #18181e;
  border: 1px solid #363640;
  color: #bbbbbb;
  font-size: 12px;
  font-weight: bold;
}

.crk-period.active {
  background: #35280e;
  border-color: #d4af37;
  color: #ffd54a;
}

.crk-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 22px 0;
}

.crk-toolbar strong {
  font-size: 13px;
  color: #eeeeee;
}

.crk-toolbar small {
  display: block;
  color: #aaaaaa;
  font-size: 11px;
  margin-top: 7px;
}

/* BUTONLAR */

.crk-primary,
.crk-secondary {
  padding: 13px 16px;
  color: white;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 800;
}

.crk-primary {
  background: linear-gradient(
    135deg,
    #e52323,
    #900000
  );
  border: 1px solid #ff4444;
}

.crk-secondary {
  background: #25252b;
  border: 1px solid #44444e;
}

.crk-full {
  width: 100%;
  margin-top: 20px;
  min-height: 48px;
}

/* BIRINCI SIRA */

.crk-champion {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  border: 2px solid #d4af37;
  border-radius: 19px;
  padding: 30px 20px;
  background: radial-gradient(
    ellipse at top,
    #50370e,
    #1b1715 65%
  );
  box-shadow: 0 0 25px #d4af3733;
  margin-bottom: 24px;
}

.crk-crown {
  font-size: 52px;
  margin-bottom: 12px;
}

.crk-champion > span {
  color: #ffd54a;
  font-size: 12px;
  font-weight: bold;
  letter-spacing: 2px;
}

.crk-champion-avatar {
  margin: 20px 0 5px;
}

.crk-champion-avatar .crk-avatar {
  width: 115px;
  height: 115px;
  border-width: 3px;
  font-size: 48px;
  box-shadow: 0 0 22px #d4af3755;
}

.crk-champion h2 {
  font-size: clamp(20px, 5vw, 32px);
  color: white;
  overflow-wrap: anywhere;
  max-width: 100%;
  margin: 13px 0;
}

.crk-champion > strong {
  font-size: clamp(23px, 6vw, 36px);
  color: #ffd54a;
  overflow-wrap: anywhere;
}

.crk-champion p,
.crk-champion small {
  font-size: 12px;
  color: #cccccc;
}

/* SIRALAMA LISTESI */

.crk-card {
  padding: 24px;
  border-radius: 17px;
  border: 1px solid #34343e;
  background: #17171d;
  margin: 22px 0;
}

.crk-card h2 {
  color: #ffd54a;
  font-size: 17px;
  margin: 0 0 20px;
}

.crk-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}

.crk-list-header h2 {
  margin: 0;
}

.crk-list-header > span {
  color: #ffd54a;
  font-size: 10px;
  font-weight: bold;
}

.crk-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crk-row {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 17px;
  border: 1px solid #34343e;
  border-radius: 12px;
  background: #101015;
}

.crk-row.rank-1 {
  border-color: #d4af37;
  background: #30250e;
}

.crk-row.rank-2 {
  border-color: #92929b;
  background: #212129;
}

.crk-row.rank-3 {
  border-color: #a06c45;
  background: #2b201a;
}

.crk-row.mine {
  box-shadow: inset 3px 0 #ff3333;
}

.crk-medal {
  min-width: 37px;
  text-align: center;
  font-size: 18px;
  font-weight: bold;
  color: #dddddd;
}

.crk-medal.rank-1,
.crk-medal.rank-2,
.crk-medal.rank-3 {
  font-size: 30px;
}

.crk-avatar {
  display: block;
  width: 52px;
  height: 52px;
  border: 2px solid #d4af37;
  background: #0b0b0f;
  object-fit: contain;
  border-radius: 50%;
  flex-shrink: 0;
}

.crk-avatar-fallback {
  display: grid;
  place-items: center;
  font-size: 24px;
  background: #292010;
}

.crk-user {
  flex: 1;
  min-width: 0;
}

.crk-user strong {
  display: block;
  font-size: 15px;
  overflow-wrap: anywhere;
}

.crk-user small {
  display: block;
  margin-top: 7px;
  color: #bcbcbc;
  font-size: 10px;
}

.crk-you {
  display: inline-block;
  margin-top: 6px;
  padding: 4px 7px;
  color: #ffb5b5;
  background: #481717;
  border-radius: 5px;
  font-size: 9px;
  font-weight: bold;
}

.crk-score {
  text-align: right;
  min-width: 0;
}

.crk-score strong {
  color: #ffd54a;
  font-size: 18px;
  overflow-wrap: anywhere;
}

.crk-score small {
  display: block;
  font-size: 9px;
  color: #aaaaaa;
  margin-top: 6px;
}

/* GORUNURLUK AYARLARI */

.crk-setting {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 20px 14px;
  border-bottom: 1px solid #37373f;
  cursor: pointer;
}

.crk-setting-icon {
  font-size: 28px;
}

.crk-setting-text {
  flex: 1;
  min-width: 0;
}

.crk-setting-text strong {
  display: block;
  font-size: 14px;
  color: #eeeeee;
  overflow-wrap: anywhere;
}

.crk-setting-text small {
  display: block;
  font-size: 12px;
  color: #aaaaaa;
  line-height: 1.6;
  margin-top: 7px;
}

.crk-root .crk-switch {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  width: 48px;
  height: 26px;
  min-width: 48px;
  padding: 0;
  margin: 0;
  border-radius: 20px;
  background: #393940;
  border: 1px solid #55555e;
  cursor: pointer;
}

.crk-switch::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  transition: transform .2s;
}

.crk-root .crk-switch:checked {
  background: #b91c1c;
  border-color: #ff4444;
}

.crk-switch:checked::after {
  transform: translateX(22px);
}

/* UYARI VE BILGILENDIRME */

.crk-information {
  padding: 22px;
  margin-top: 22px;
  border: 1px solid #34343e;
  border-radius: 14px;
  background: #121217;
}

.crk-information h3 {
  color: #ffd54a;
  font-size: 14px;
  margin: 0 0 16px;
}

.crk-information p {
  color: #bbbbbb;
  line-height: 1.7;
  font-size: 12px;
}

.crk-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
}

.crk-error,
.crk-success {
  padding: 17px;
  margin: 15px 0;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.crk-error {
  background: #391414;
  border: 1px solid #922727;
  color: #ffb5b5;
}

.crk-success {
  background: #112f1d;
  border: 1px solid #286e41;
  color: #98f4b7;
}

.crk-empty {
  display: flex;
  align-items: center;
  flex-direction: column;
  text-align: center;
  padding: 36px 15px;
  color: #aaaaaa;
}

.crk-empty > div:not(.crk-spinner) {
  font-size: 48px;
}

.crk-empty h3 {
  color: #dddddd;
  font-size: 15px;
}

.crk-empty p {
  font-size: 13px;
  line-height: 1.6;
}

.crk-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid #33333a;
  border-top-color: #ff3333;
  border-radius: 50%;
  animation: crkSpin .8s linear infinite;
}

@keyframes crkSpin {
  to {
    transform: rotate(360deg);
  }
}

/* ALT BOLUM */

.crk-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 30px 10px 15px;
}

.crk-footer img {
  width: 55px;
  height: 55px;
  border: 1px solid #d4af37;
  border-radius: 50%;
  object-fit: cover;
}

.crk-footer strong {
  color: #ff4444;
  font-size: 13px;
  letter-spacing: 1px;
}

.crk-footer span {
  color: #ffd54a;
  font-size: 11px;
}

.crk-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

/* MOBIL TASARIM */

@media (max-width: 540px) {

  .crk-root {
    padding: 12px;
    border-radius: 12px;
  }

  .crk-header {
    gap: 10px;
  }

  .crk-site-logo {
    width: 46px;
    height: 46px;
  }

  .crk-card {
    padding: 13px;
  }

  .crk-type-grid,
  .crk-period-grid {
    gap: 6px;
  }

  .crk-type,
  .crk-period,
  .crk-tab {
    font-size: 10px;
    padding: 12px 5px;
  }

  .crk-row {
    gap: 8px;
    padding: 12px 9px;
    flex-wrap: wrap;
  }

  .crk-medal {
    min-width: 25px;
    font-size: 14px;
  }

  .crk-medal.rank-1,
  .crk-medal.rank-2,
  .crk-medal.rank-3 {
    font-size: 23px;
  }

  .crk-avatar {
    width: 38px;
    height: 38px;
  }

  .crk-avatar-fallback {
    font-size: 19px;
  }

  .crk-user strong {
    font-size: 13px;
  }

  .crk-score {
    width: 100%;
    padding-top: 7px;
    border-top: 1px solid #ffffff18;
  }

  .crk-score strong {
    font-size: 15px;
  }

  .crk-setting {
    padding: 18px 5px;
    gap: 10px;
  }

  .crk-information {
    padding: 16px;
  }

}

@media (prefers-reduced-motion: reduce) {

  .crk-root * {
    animation: none !important;
    transition: none !important;
  }

}

`;
