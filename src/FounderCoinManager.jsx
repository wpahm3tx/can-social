
import React, {
  useEffect,
  useRef,
  useState,
} from "react";

const MAX_GRANT = 1000000;
const MAX_TEST_BALANCE = 10000000;

const QUICK_AMOUNTS = [
  100,
  500,
  1000,
  5000,
  10000,
  25000,
  50000,
  100000,
  300000,
  1000000,
];

const numberTR = (value) =>
  Number(value).toLocaleString("tr-TR");

const moneyTR = (value) =>
  Number(value).toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
  });

function dateTR(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
  });
}

export default function FounderCoinManager({
  db,
  user,
  logo,
  onClose,
}) {
  if (!db || !user?.id) {
    return <div>Giriş yapmanız gerekiyor.</div>;
  }

  return (
    <FounderContent
      key={user.id}
      db={db}
      logo={logo}
      onClose={onClose}
    />
  );
}

function FounderContent({
  db,
  logo,
  onClose,
}) {
  const [access, setAccess] =
    useState("checking");

  const [username, setUsername] =
    useState("");

  const [target, setTarget] =
    useState(null);

  const [amount, setAmount] =
    useState("1000");

  const [reason, setReason] =
    useState("");

  const [history, setHistory] =
    useState([]);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [pending, setPending] =
    useState(null);

  const [refresh, setRefresh] =
    useState(0);

  const operationLock = useRef(false);

  // =====================================
  // KURUCU YETKI KONTROLU
  // =====================================

  useEffect(() => {
    let cancelled = false;

    async function verifyFounder() {
      setAccess("checking");
      setError("");
      setTarget(null);
      setHistory([]);

      try {
        const { data, error } = await db.rpc(
          "social_v8_finance_is_founder"
        );

        if (cancelled) return;

        if (error) throw error;

        if (data !== true) {
          setAccess("denied");
          return;
        }

        setAccess("allowed");

      } catch (err) {
        if (cancelled) return;

        console.error("Founder access:", err);

        setAccess("error");
      }
    }

    verifyFounder();

    return () => {
      cancelled = true;
    };

  }, [db, refresh]);

  // =====================================
  // JETON VERME GECMISI
  // =====================================

  async function loadHistory() {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const { data, error } = await db.rpc(
        "social_v8_founder_grant_history"
      );

      if (error) throw error;

      setHistory(
        Array.isArray(data) ? data : []
      );

    } catch (err) {
      console.error("Founder history:", err);

      setHistoryError(
        "İşlem geçmişi alınamadı."
      );

    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (access === "allowed") {
      loadHistory();
    }
  }, [access, db]);

  // =====================================
  // KULLANICI ARAMA
  // =====================================

  async function findUser(name) {
    const { data, error } = await db.rpc(
      "social_v8_founder_find_user",
      {
        p_username: name,
      }
    );

    if (error) throw error;

    return data || null;
  }

  async function searchUser(event) {
    event?.preventDefault();

    if (
      access !== "allowed" ||
      operationLock.current ||
      pending
    ) {
      return;
    }

    const cleanUsername = username
      .trim()
      .replace(/^@/, "");

    if (
      cleanUsername.length < 1 ||
      cleanUsername.length > 100
    ) {
      setError("Geçerli bir kullanıcı adı girin.");
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");
    setTarget(null);

    try {
      const result = await findUser(
        cleanUsername
      );

      if (!result) {
        setError("Kullanıcı bulunamadı.");
        return;
      }

      if (!result.user_id) {
        throw new Error(
          "Geçersiz kullanıcı kaydı."
        );
      }

      setTarget(result);

    } catch (err) {
      console.error("Founder user search:", err);

      setError(
        "Kullanıcı aranamadı. " +
        "Kurucu yetkinizi kontrol edin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // JETON MIKTARI KONTROLU
  // =====================================

  const coinAmount = Number(amount);

  const validAmount =
    /^\d+$/.test(amount) &&
    Number.isSafeInteger(coinAmount) &&
    coinAmount >= 1 &&
    coinAmount <= MAX_GRANT;

  const currentBalance =
    Number(target?.test_coins || 0);

  const validBalance =
    Number.isSafeInteger(currentBalance) &&
    currentBalance >= 0 &&
    currentBalance + coinAmount <=
      MAX_TEST_BALANCE;

  const validReason =
    reason.trim().length >= 3 &&
    reason.trim().length <= 300;

  const canGrant =
    access === "allowed" &&
    !busy &&
    !pending &&
    target?.user_id &&
    target.is_bot === false &&
    validAmount &&
    validBalance &&
    validReason;

  // =====================================
  // JETON YUKLEME MOTORU
  // =====================================

  async function executeGrant(payload) {
    if (
      access !== "allowed" ||
      operationLock.current
    ) {
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    // Ayni istegin tekrar denenmesinde
    // ayni request ID kullanilir.

    setPending(payload);

    let confirmed = false;

    try {
      const { data, error } = await db.rpc(
        "social_v8_founder_grant_coins",
        {
          p_user: payload.userId,
          p_amount: payload.amount,
          p_reason: payload.reason,
          p_request: payload.requestId,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error(
          "İşlem sonucu doğrulanamadı."
        );
      }

      confirmed = true;

      setPending(null);

      setSuccess(
        "@" +
        payload.username +
        " hesabına " +
        numberTR(payload.amount) +
        " test jetonu yükleme işlemi doğrulandı."
      );

      setReason("");

    } catch (err) {
      console.error("Founder coin grant:", err);

      setError(
        "İşlem doğrulanamadı. " +
        "Yeni bir yükleme oluşturmayın. " +
        "Aynı işlemi tekrar deneyebilir " +
        "veya işlem geçmişini kontrol edebilirsiniz."
      );

    } finally {
      if (confirmed) {

        // ONAYLANAN ISLEM SONRASI
        // GUNCEL BAKIYEYI AL

        try {
          const updatedUser = await findUser(
            payload.username
          );

          if (
            updatedUser?.user_id ===
            payload.userId
          ) {
            setTarget(updatedUser);
          } else {
            setTarget(null);
          }

        } catch {
          setTarget(null);
        }

        await loadHistory();
      }

      operationLock.current = false;
      setBusy(false);
    }
  }

  async function grantCoins() {
    if (!canGrant || operationLock.current) {
      return;
    }

    const accepted = window.confirm(
      "JETON YÜKLEME ONAYI\n\n" +
      "Kullanıcı: @" + target.username + "\n" +
      "Miktar: " + numberTR(coinAmount) +
      " test jetonu\n" +
      "Neden: " + reason.trim() + "\n\n" +
      "İşlemi onaylıyor musunuz?"
    );

    if (!accepted) return;

    if (!globalThis.crypto?.randomUUID) {
      setError(
        "Güvenli işlem kimliği oluşturulamadı. " +
        "Siteyi HTTPS üzerinden açın."
      );

      return;
    }

    const payload = {
      userId: target.user_id,
      username: target.username,
      amount: coinAmount,
      reason: reason.trim(),
      requestId: crypto.randomUUID(),
    };

    await executeGrant(payload);
  }

  // =====================================
  // YETKISIZ ERISIM EKRANI
  // =====================================

  if (access !== "allowed") {
    return (
      <div className="fcm-root">

        <style>{founderCSS}</style>

        <div className="fcm-access">

          {logo && (
            <img
              src={logo}
              alt="CAN SOFTWARE"
              className="fcm-logo"
            />
          )}

          <div className="fcm-large-icon">
            🔒
          </div>

          <h2>FOUNDER CONTROL CENTER</h2>

          {access === "checking" ? (
            <p>
              Kurucu yetkisi doğrulanıyor...
            </p>
          ) : access === "error" ? (
            <p>
              Kurucu yetkisi şu anda
              doğrulanamadı.
            </p>
          ) : (
            <>
              <h3>ERİŞİM REDDEDİLDİ</h3>

              <p>
                Bu alan yalnızca kurucu
                hesabına açıktır.
              </p>

              <p>
                Kurucu hesabında iki aşamalı
                doğrulama ile giriş yapılmalıdır.
              </p>
            </>
          )}

          {access !== "checking" && (
            <button
              type="button"
              className="fcm-secondary"
              onClick={() =>
                setRefresh((value) => value + 1)
              }
            >
              TEKRAR KONTROL ET
            </button>
          )}

          {onClose && (
            <button
              type="button"
              className="fcm-secondary"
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
  // KURUCU PANELI
  // =====================================

  return (
    <div className="fcm-root">

      <style>{founderCSS}</style>

      <header className="fcm-header">

        {logo ? (
          <img
            src={logo}
            alt="CAN SOFTWARE"
            className="fcm-logo"
          />
        ) : (
          <div className="fcm-large-icon">
            👑
          </div>
        )}

        <div className="fcm-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>FOUNDER COIN MANAGER</h1>

          <p>Kurucu jeton yönetim merkezi</p>

        </div>

        {onClose && (
          <button
            type="button"
            className="fcm-close"
            disabled={busy || Boolean(pending)}
            onClick={onClose}
            aria-label="Paneli kapat"
          >
            ×
          </button>
        )}

      </header>

      <div className="fcm-verified">
        🛡️ KURUCU ERİŞİMİ DOĞRULANDI
      </div>

      <section className="fcm-warning">

        <strong>⚠️ TEST FİNANS MODU</strong>

        <p>
          Bu panelden verilen jetonlar test
          bakiyesine eklenir. Gerçek para
          olarak çekilemez.
        </p>

      </section>

      {error && (
        <div className="fcm-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="fcm-success" role="status">
          ✓ {success}
        </div>
      )}

      {/* KULLANICI ARAMA */}

      <section className="fcm-card">

        <h2>🔍 KULLANICI BUL</h2>

        <form
          className="fcm-search"
          onSubmit={searchUser}
        >

          <input
            type="text"
            placeholder="@kullanıcıadı"
            aria-label="Kullanıcı adı"
            value={username}
            maxLength={100}
            autoComplete="off"
            disabled={busy || Boolean(pending)}
            onChange={(event) => {
              setUsername(event.target.value);
              setTarget(null);
              setSuccess("");
              setError("");
            }}
          />

          <button
            type="submit"
            className="fcm-primary"
            disabled={
              busy ||
              Boolean(pending) ||
              !username.trim()
            }
          >
            {busy ? "BEKLEYİN..." : "ARA"}
          </button>

        </form>

        {/* BULUNAN KULLANICI */}

        {target && (
          <div className="fcm-user">

            {target.avatar_url || logo ? (
              <img
                className="fcm-avatar"
                src={target.avatar_url || logo}
                alt="Profil fotoğrafı"
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.style.display =
                    "none";
                }}
              />
            ) : (
              <div className="fcm-avatar-fallback">
                👤
              </div>
            )}

            <div className="fcm-user-info">

              <h3>@{target.username}</h3>

              <p>
                {target.is_bot === true
                  ? "OTO HESAP"
                  : target.is_bot === false
                  ? "Kullanıcı hesabı"
                  : "Hesap türü doğrulanamadı"}
              </p>

            </div>

            <div className="fcm-user-balance">

              <span>MEVCUT TEST JETONU</span>

              <strong>
                {numberTR(target.test_coins || 0)}
                {" "}🪙
              </strong>

            </div>

          </div>
        )}

        {target?.is_bot !== false && target && (
          <div className="fcm-error">
            Bu hesaba jeton yüklenemez.
          </div>
        )}

      </section>

      {/* JETON VERME */}

      <section className="fcm-card">

        <h2>🪙 JETON YÜKLE</h2>

        <label htmlFor="fcm-amount">
          Verilecek jeton miktarı
        </label>

        <input
          id="fcm-amount"
          type="number"
          min="1"
          max={MAX_GRANT}
          step="1"
          value={amount}
          disabled={busy || Boolean(pending)}
          onChange={(event) =>
            setAmount(event.target.value)
          }
        />

        <div className="fcm-quick-grid">

          {QUICK_AMOUNTS.map((value) => (
            <button
              type="button"
              key={value}
              disabled={busy || Boolean(pending)}
              aria-pressed={
                Number(amount) === value
              }
              className={
                "fcm-quick" +
                (Number(amount) === value
                  ? " selected"
                  : "")
              }
              onClick={() =>
                setAmount(String(value))
              }
            >
              {numberTR(value)}
            </button>
          ))}

        </div>

        <label htmlFor="fcm-reason">
          Jeton verme nedeni
        </label>

        <textarea
          id="fcm-reason"
          rows={4}
          maxLength={300}
          placeholder="Örneğin: Canlı yayın sistemi testi"
          value={reason}
          disabled={busy || Boolean(pending)}
          onChange={(event) =>
            setReason(event.target.value)
          }
        />

        <div className="fcm-character">
          {reason.length}/300
        </div>

        {/* YUKLEME OZETI */}

        <div className="fcm-preview">

          <span>YÜKLENECEK TEST JETONU</span>

          <h2>
            {validAmount
              ? numberTR(coinAmount)
              : "—"}
            {" "}🪙
          </h2>

          <p>
            Liste fiyatı karşılığı:{" "}
            {validAmount
              ? moneyTR(coinAmount * 5 / 100)
              : "—"}
          </p>

          {target && validAmount && (
            <div className="fcm-balance-after">

              <span>
                İşlem sonrası tahmini bakiye
              </span>

              <strong>
                {numberTR(
                  currentBalance + coinAmount
                )}{" "}🪙
              </strong>

            </div>
          )}

        </div>

        {target && validAmount && !validBalance && (
          <p className="fcm-error">
            Maksimum test jetonu bakiyesi
            10.000.000 olabilir.
          </p>
        )}

        <button
          type="button"
          className="fcm-primary fcm-full"
          disabled={!canGrant}
          onClick={grantCoins}
        >
          {busy
            ? "İŞLEM YAPILIYOR..."
            : "👑 JETON YÜKLE"}
        </button>

        {!target && (
          <p className="fcm-muted">
            Önce jeton vereceğiniz kullanıcıyı bulun.
          </p>
        )}

        {pending && (
          <div className="fcm-warning">

            <strong>
              DOĞRULANMAYAN İŞLEM
            </strong>

            <p>
              @{pending.username} —{" "}
              {numberTR(pending.amount)}
              {" "}jeton
            </p>

            <p>
              Tekrar denendiğinde aynı işlem
              kimliği kullanılacak.
            </p>

            <button
              type="button"
              className="fcm-secondary"
              disabled={busy}
              onClick={() => executeGrant(pending)}
            >
              AYNI İŞLEMİ TEKRAR DENE
            </button>

            <p>
              Sayfadan ayrılmadan önce işlem
              sonucunu doğrulayın.
            </p>

          </div>
        )}

      </section>

      {/* JETON VERME GECMISI */}

      <section className="fcm-card">

        <div className="fcm-history-header">

          <h2>📜 JETON VERME GEÇMİŞİ</h2>

          <button
            type="button"
            className="fcm-secondary"
            disabled={busy || historyLoading}
            onClick={loadHistory}
          >
            ↻ Yenile
          </button>

        </div>

        <p className="fcm-muted">
          Son 100 jeton verme işlemi
        </p>

        {historyLoading && (
          <p>İşlem geçmişi yükleniyor...</p>
        )}

        {historyError && (
          <p className="fcm-error">
            {historyError}
          </p>
        )}

        {!historyLoading &&
          !historyError &&
          history.length === 0 && (
            <div className="fcm-empty">

              <div>📋</div>

              <p>
                Henüz jeton verme işlemi yok.
              </p>

            </div>
          )}

        <div className="fcm-history-list">

          {history.map((item) => (
            <article
              key={item.id}
              className="fcm-history-item"
            >

              <div className="fcm-history-row">

                <div>

                  <strong>
                    @{item.username ||
                      "Silinmiş kullanıcı"}
                  </strong>

                  <small>
                    {dateTR(item.created_at)}
                  </small>

                </div>

                <div className="fcm-history-amount">
                  +{numberTR(item.amount)} 🪙
                </div>

              </div>

              <p>
                {item.reason || "Açıklama yok."}
              </p>

              <span className="fcm-test-tag">
                TEST JETONU
              </span>

            </article>
          ))}

        </div>

      </section>

      {/* ALT BOLUM */}

      <footer className="fcm-footer">

        {logo && (
          <img
            src={logo}
            alt="CAN SOFTWARE"
          />
        )}

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>
          FOUNDER FINANCE SYSTEM V8.0
        </span>

        <small>
          🇹🇷 Türkiye'den Dünyaya
        </small>

      </footer>

    </div>
  );
}

// =====================================
// PREMIUM KURUCU PANELI CSS
// =====================================

const founderCSS = `

.fcm-root,
.fcm-root * {
  box-sizing: border-box;
}

.fcm-root {
  width: 100%;
  max-width: 1050px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 20px;
  background: #09090d;
  color: #ffffff;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.fcm-root button,
.fcm-root input,
.fcm-root textarea {
  font-family: inherit;
}

.fcm-root button {
  cursor: pointer;
}

.fcm-root button:disabled {
  cursor: not-allowed;
  opacity: .5;
}

.fcm-root button:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

.fcm-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.fcm-logo {
  width: 70px;
  height: 70px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #ff3030;
  box-shadow: 0 0 20px #ff303044;
}

.fcm-heading {
  min-width: 0;
  flex: 1;
}

.fcm-heading span {
  color: #bcbcbc;
  font-size: 10px;
  letter-spacing: 2px;
}

.fcm-heading h1 {
  margin: 7px 0;
  font-size: clamp(18px, 4vw, 27px);
  color: #ff3333;
  overflow-wrap: anywhere;
}

.fcm-heading p {
  margin: 0;
  color: #aaaaaa;
  font-size: 13px;
}

.fcm-close {
  background: #25252b;
  border: 1px solid #444;
  border-radius: 10px;
  width: 42px;
  height: 42px;
  color: white;
  font-size: 25px;
}

.fcm-verified {
  padding: 15px;
  margin-bottom: 20px;
  background: #242010;
  color: #ffd54a;
  border: 1px solid #8a6c22;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
}

.fcm-warning {
  padding: 18px;
  margin: 16px 0;
  border-radius: 12px;
  background: #2b2110;
  border: 1px solid #806222;
  color: #ffe19a;
  font-size: 13px;
  line-height: 1.6;
}

.fcm-warning p {
  margin: 8px 0;
}

.fcm-card {
  padding: 24px;
  margin-bottom: 20px;
  background: #17171d;
  border: 1px solid #30303a;
  border-radius: 18px;
}

.fcm-card h2 {
  color: #ffd54a;
  font-size: 17px;
  margin: 0 0 20px;
}

.fcm-card label {
  display: block;
  color: #dddddd;
  font-size: 13px;
  font-weight: 600;
  margin: 16px 0 9px;
}

.fcm-root input,
.fcm-root textarea {
  width: 100%;
  min-width: 0;
  border: 1px solid #42424c;
  background: #0d0d12;
  color: white;
  border-radius: 10px;
  padding: 14px;
  font-size: 15px;
  outline: none;
}

.fcm-root input:focus,
.fcm-root textarea:focus {
  border-color: #ff4444;
  box-shadow: 0 0 10px #ff222222;
}

.fcm-root textarea {
  resize: vertical;
  min-height: 100px;
}

.fcm-search {
  display: flex;
  gap: 10px;
}

.fcm-primary {
  border: 1px solid #ff4444;
  border-radius: 10px;
  background: linear-gradient(
    135deg,
    #e52323,
    #920000
  );
  color: white;
  font-weight: 800;
  font-size: 13px;
  padding: 14px 20px;
  box-shadow: 0 0 13px #ff222222;
}

.fcm-primary:hover:not(:disabled) {
  filter: brightness(1.15);
}

.fcm-secondary {
  border: 1px solid #484850;
  border-radius: 10px;
  background: #28282f;
  color: white;
  padding: 10px 14px;
  font-size: 12px;
}

.fcm-full {
  width: 100%;
  min-height: 52px;
  margin-top: 18px;
}

.fcm-user {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding: 18px;
  margin-top: 18px;
  border-radius: 14px;
  border: 1px solid #634a20;
  background: #231e14;
}

.fcm-avatar,
.fcm-avatar-fallback {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  border: 2px solid #c39731;
  object-fit: cover;
  flex-shrink: 0;
}

.fcm-avatar-fallback {
  display: grid;
  place-items: center;
  font-size: 28px;
  background: #17171d;
}

.fcm-user-info {
  flex: 1;
  min-width: 0;
}

.fcm-user-info h3 {
  font-size: 17px;
  margin: 0 0 5px;
  overflow-wrap: anywhere;
}

.fcm-user-info p {
  color: #bbbbbb;
  font-size: 12px;
  margin: 0;
}

.fcm-user-balance {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.fcm-user-balance span {
  font-size: 10px;
  color: #c1c1c1;
}

.fcm-user-balance strong {
  font-size: 21px;
  color: #ffd54a;
}

.fcm-quick-grid {
  display: grid;
  grid-template-columns:
    repeat(5, minmax(0, 1fr));
  gap: 9px;
  margin: 13px 0 24px;
}

.fcm-quick {
  padding: 12px 5px;
  background: #23232a;
  color: #eeeeee;
  font-size: 13px;
  border: 1px solid #41414b;
  border-radius: 9px;
}

.fcm-quick.selected {
  border-color: #ff4444;
  color: #ffd54a;
  background: #371515;
}

.fcm-character {
  color: #aaaaaa;
  font-size: 11px;
  text-align: right;
  margin-top: 6px;
}

.fcm-preview {
  border: 1px solid #8b6823;
  border-radius: 15px;
  padding: 24px;
  margin-top: 22px;
  background: linear-gradient(
    135deg,
    #2e220d,
    #121217
  );
}

.fcm-preview > span {
  color: #bbbbbb;
  font-size: 12px;
  letter-spacing: 1px;
}

.fcm-preview h2 {
  color: #ffd54a;
  font-size: clamp(26px, 6vw, 38px);
  margin: 9px 0;
  overflow-wrap: anywhere;
}

.fcm-preview p {
  color: #dddddd;
  font-size: 13px;
}

.fcm-balance-after {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  border-top: 1px solid #64501f;
  padding-top: 15px;
  margin-top: 15px;
  font-size: 13px;
}

.fcm-balance-after strong {
  color: #ffd54a;
}

.fcm-error,
.fcm-success {
  padding: 16px;
  border-radius: 12px;
  margin: 12px 0;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.fcm-error {
  background: #3a1414;
  border: 1px solid #922727;
  color: #ffb4b4;
}

.fcm-success {
  background: #102e1b;
  border: 1px solid #246b3d;
  color: #8ff0af;
}

.fcm-muted {
  font-size: 12px;
  line-height: 1.6;
  color: #aaaaaa;
}

.fcm-history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.fcm-history-header h2 {
  margin: 0;
}

.fcm-history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 18px;
}

.fcm-history-item {
  background: #101015;
  border: 1px solid #34343d;
  border-radius: 12px;
  padding: 17px;
}

.fcm-history-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.fcm-history-row strong {
  color: white;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.fcm-history-row small {
  display: block;
  color: #aaaaaa;
  font-size: 11px;
  margin-top: 6px;
}

.fcm-history-amount {
  color: #ffd54a;
  font-weight: 800;
  font-size: 16px;
}

.fcm-history-item p {
  color: #cccccc;
  font-size: 13px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.fcm-test-tag {
  display: inline-block;
  background: #2c230f;
  color: #ffd54a;
  padding: 5px 8px;
  border-radius: 5px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 1px;
}

.fcm-empty {
  text-align: center;
  padding: 30px 10px;
  color: #aaaaaa;
  font-size: 13px;
}

.fcm-empty > div {
  font-size: 40px;
}

.fcm-access {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
  text-align: center;
  padding: 45px 20px;
}

.fcm-access h2,
.fcm-access h3 {
  color: #ff4444;
  margin: 0;
}

.fcm-access p {
  color: #bbbbbb;
  max-width: 400px;
  line-height: 1.6;
  font-size: 14px;
  margin: 0;
}

.fcm-large-icon {
  font-size: 46px;
}

.fcm-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 25px 10px;
}

.fcm-footer img {
  width: 55px;
  height: 55px;
  object-fit: cover;
  border-radius: 50%;
  border: 1px solid #ff3030;
}

.fcm-footer strong {
  font-size: 13px;
  color: #ff4444;
  letter-spacing: 1px;
}

.fcm-footer span,
.fcm-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

@media (max-width: 700px) {

  .fcm-quick-grid {
    grid-template-columns:
      repeat(3, minmax(0, 1fr));
  }

}

@media (max-width: 540px) {

  .fcm-root {
    padding: 12px;
  }

  .fcm-card {
    padding: 15px;
  }

  .fcm-logo {
    width: 46px;
    height: 46px;
  }

  .fcm-header {
    gap: 10px;
  }

  .fcm-search {
    flex-direction: column;
  }

  .fcm-preview {
    padding: 17px;
  }

  .fcm-user-balance {
    width: 100%;
  }

  .fcm-history-amount {
    font-size: 14px;
  }

}

`;
