
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

import CoinStore from "./CoinStore";

const WHATSAPP_URL =
  "https://wa.me/2250153250455";

const conversionFee = coins => Math.ceil(coins * 100 / 3);
const withdrawalFee = kurus => Math.ceil(kurus * 2 / 3) * 10;
const MAX_CONVERSION = 1000000;
const MAX_WALLET = 10000000;

const STATUS_NAMES = {
  pending: "Onay bekliyor",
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
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("tr-TR", {
    timeZone: "Europe/Istanbul",
  });
}

// TL DEGERINI TAM SAYI KURUSA DONUSTUR

function parseKurus(value) {
  const clean = String(value)
    .trim()
    .replace(",", ".");

  if (!/^\d{1,5}(\.\d{1,2})?$/.test(clean)) {
    return null;
  }

  const [whole, fraction = ""] =
    clean.split(".");

  return (
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"))
  );
}

// BEKLEYEN ISLEMI SAYFA YENILEMESINDE KORU

function readPending(key) {
  try {
    const raw = localStorage.getItem(key);

    if (!raw) return null;

    const value = JSON.parse(raw);

    if (
      !["conversion", "withdrawal"]
        .includes(value.type) ||
      !Number.isSafeInteger(value.amount) ||
      value.amount < 1 ||
      typeof value.requestId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(value.requestId)
    ) {
      return null;
    }

    return value;

  } catch {
    return null;
  }
}

export default function Wallet({
  db,
  user,
  logo,
  onClose,
}) {
  if (!db || !user?.id) {
    return <div>Giriş yapmanız gerekiyor.</div>;
  }

  return (
    <WalletContent
      key={user.id}
      db={db}
      user={user}
      logo={logo}
      onClose={onClose}
    />
  );
}

function WalletContent({
  db,
  user,
  logo,
  onClose,
}) {
  const storageKey =
    "can-social-v8-wallet-pending-" + user.id;

  const [wallet, setWallet] =
    useState(null);

  const [conversions, setConversions] =
    useState([]);

  const [withdrawals, setWithdrawals] =
    useState([]);

  const [tab, setTab] =
    useState("overview");

  const [coinAmount, setCoinAmount] =
    useState("100");

  const [withdrawAmount, setWithdrawAmount] =
    useState("100");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [pending, setPending] =
    useState(() => readPending(storageKey));

  const operationLock = useRef(false);
  const loadVersion = useRef(0);

  // =====================================
  // CUZDAN VERILERINI YUKLE
  // =====================================

  const loadWallet = useCallback(async () => {
    const version = ++loadVersion.current;

    setLoading(true);
    setError("");

    try {
      const [
        walletResult,
        conversionResult,
        withdrawalResult,
      ] = await Promise.all([

        db.rpc(
          "social_v8_test_wallet_summary"
        ),

        db
          .from("social_v8_earning_conversions")
          .select("*")
          .eq("user_id", user.id)
          .eq("test_only", true)
          .order("created_at", {
            ascending: false,
          })
          .limit(50),

        db
          .from("social_v8_withdrawal_requests")
          .select("*")
          .eq("user_id", user.id)
          .eq("test_only", true)
          .order("created_at", {
            ascending: false,
          })
          .limit(50),

      ]);

      if (version !== loadVersion.current) {
        return;
      }

      if (walletResult.error) {
        throw walletResult.error;
      }

      if (conversionResult.error) {
        throw conversionResult.error;
      }

      if (withdrawalResult.error) {
        throw withdrawalResult.error;
      }

      if (!walletResult.data) {
        throw new Error(
          "Cüzdan bilgileri bulunamadı."
        );
      }

      setWallet(walletResult.data);

      setConversions(
        conversionResult.data || []
      );

      setWithdrawals(
        withdrawalResult.data || []
      );

    } catch (err) {
      if (version !== loadVersion.current) {
        return;
      }

      console.error("CAN SOCIAL Wallet:", err);

      setWallet(null);
      setConversions([]);
      setWithdrawals([]);

      setError(
        "Cüzdan bilgileri alınamadı. " +
        "Lütfen tekrar deneyin."
      );

    } finally {
      if (version === loadVersion.current) {
        setLoading(false);
      }
    }

  }, [db, user.id]);

  useEffect(() => {
    loadWallet();

    return () => {
      loadVersion.current++;
    };

  }, [loadWallet]);

  // =====================================
  // BAKIYE VE MIKTAR KONTROLLERI
  // =====================================

  const testCoins =
    Number(wallet?.test_coins || 0);

  const availableIncome =
    Number(wallet?.available_test_income_tl || 0);

  const convertibleCoins =
    Number(wallet?.convertible_test_coins || 0);

  const maximumConversion = Math.max(
    0,
    Math.min(
      MAX_CONVERSION,
      convertibleCoins,
      MAX_WALLET - testCoins
    )
  );

  const requestedCoins =
    Number(coinAmount);

  const validConversion =
    /^\d+$/.test(coinAmount) &&
    Number.isSafeInteger(requestedCoins) &&
    requestedCoins >= 1 &&
    requestedCoins <= maximumConversion;

  const requestedKurus =
    parseKurus(withdrawAmount);

  const availableKurus = Math.floor(
    availableIncome * 100 + 0.0000001
  );

  const validWithdrawal =
    Number.isSafeInteger(requestedKurus) &&
    requestedKurus >= 100 &&
    requestedKurus <= 5000000 &&
    requestedKurus * 10 + withdrawalFee(requestedKurus) <= Math.round(availableIncome * 1000);

  const canOperate =
    Boolean(wallet) &&
    wallet.test_mode === true &&
    wallet.transaction_fee_percent === 40 &&
    !loading &&
    !busy &&
    !pending;

  // =====================================
  // ISLEM KIMLIGINI SAKLA
  // =====================================

  function savePending(payload) {
    localStorage.setItem(
      storageKey,
      JSON.stringify(payload)
    );

    setPending(payload);
  }

  function clearPending(payload) {
    try {
      const saved = readPending(storageKey);

      if (
        saved?.requestId === payload.requestId
      ) {
        localStorage.removeItem(storageKey);
      }
    } catch (err) {
      console.error("Wallet storage:", err);
    }

    setPending(null);
  }

  // =====================================
  // DONUSUM VE CEKIM ISLEM MOTORU
  // =====================================

  async function executeTransaction(payload) {
    if (operationLock.current) {
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const existing =
        readPending(storageKey);

      if (
        existing &&
        existing.requestId !== payload.requestId
      ) {
        setPending(existing);

        setError(
          "Önce bekleyen işlemi tamamlayın."
        );

        return;
      }

      // Islem kimligi saklanamazsa
      // veritabanina istek gonderilmez.

      if (payload.feeUnits !== (payload.type === "conversion" ? conversionFee(payload.amount) : withdrawalFee(payload.amount))) {
        clearPending(payload);
        setError("Eski işlem komisyon onayı içermiyor. Güncel bakiyeyi ve geçmişi kontrol ederek yeniden onaylayın.");
        await loadWallet();
        return;
      }
      savePending(payload);

      let result;

      if (payload.type === "conversion") {

        result = await db.rpc(
          "social_v8_convert_with_fee",
          {
            p_coins: payload.amount,
            p_request: payload.requestId,
            p_fee_units: payload.feeUnits,
          }
        );

      } else if (payload.type === "withdrawal") {

        result = await db.rpc(
          "social_v8_withdraw_with_fee",
          {
            p_amount_kurus: payload.amount,
            p_request: payload.requestId,
            p_fee_units: payload.feeUnits,
          }
        );

      } else {
        throw new Error("Geçersiz işlem.");
      }

      if (result.error) {
        throw result.error;
      }

      if (!result.data) {
        throw new Error(
          "İşlem sonucu doğrulanamadı."
        );
      }

      clearPending(payload);

      if (payload.type === "conversion") {

        setSuccess(
          numberTR(payload.amount) +
          " test jetonu cüzdanınıza eklendi."
        );

        setCoinAmount("100");

      } else {

        setSuccess(
          "Test para çekme talebiniz oluşturuldu. " +
          "Kurucu onayı bekleniyor. " +
          "Gerçek banka ödemesi yapılmayacaktır."
        );

        setWithdrawAmount("100");
      }

      await loadWallet();

      setTab("history");

    } catch (err) {
      console.error("Wallet transaction:", err);

      // Sunucuda islem olustu mu kontrol et.

      try {
        const table =
          payload.type === "conversion"
            ? "social_v8_earning_conversions"
            : "social_v8_withdrawal_requests";

        const amountColumn =
          payload.type === "conversion"
            ? "coins"
            : "amount_kurus";

        const check = await db
          .from(table)
          .select("id, " + amountColumn)
          .eq("user_id", user.id)
          .eq("request_id", payload.requestId)
          .eq("test_only", true)
          .maybeSingle();

        if (
          !check.error &&
          check.data &&
          Number(check.data[amountColumn]) ===
            payload.amount
        ) {
          clearPending(payload);

          setSuccess(
            "İşlem kaydı doğrulandı."
          );

          await loadWallet();

          setTab("history");

          return;
        }

        // Veritabani islemi acikca reddettiyse
        // kullanici yeni bir miktar belirleyebilir.

        if (
          !check.error &&
          !check.data &&
          err.code === "P0001"
        ) {
          clearPending(payload);

          setError(
            "İşlem reddedildi: " +
            (err.message || "Bakiye veya limit hatası.")
          );

          return;
        }

      } catch (checkError) {
        console.error(
          "Wallet verification:",
          checkError
        );
      }

      setError(
        "İşlem tamamlanamadı veya sonucu " +
        "doğrulanamadı. Bekleyen işlem varsa " +
        "aynı işlem kimliğiyle tekrar deneyin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // KAZANCI JETONA DONUSTUR
  // =====================================

  async function convertEarnings(event) {
    event.preventDefault();

    if (!canOperate || !validConversion) {
      return;
    }

    const accepted = window.confirm(
      "KAZANCI JETONA DÖNÜŞTÜR\n\n" +
      "Harcanacak test kazancı: " +
      moneyTR((requestedCoins * 50 + conversionFee(requestedCoins)) / 1000) +
      "\nCAN SOCIAL %40 komisyon: " + moneyTR(conversionFee(requestedCoins) / 1000) +
      "\nAlınacak test jetonu: " +
      numberTR(requestedCoins) +
      "\n\nİşlemi onaylıyor musunuz?"
    );

    if (!accepted) return;

    if (!globalThis.crypto?.randomUUID) {
      setError(
        "Güvenli işlem kimliği oluşturulamadı."
      );

      return;
    }

    await executeTransaction({
      type: "conversion",
      amount: requestedCoins,
      feeUnits: conversionFee(requestedCoins),
      requestId: crypto.randomUUID(),
    });
  }

  // =====================================
  // TEST PARA CEKME TALEBI
  // =====================================

  async function requestWithdrawal(event) {
    event.preventDefault();

    if (!canOperate || !validWithdrawal) {
      return;
    }

    const accepted = window.confirm(
      "TEST PARA ÇEKME TALEBİ\n\n" +
      "Net çekim: " + moneyTR(requestedKurus / 100) +
      "\nCAN SOCIAL %40 komisyon: " + moneyTR(withdrawalFee(requestedKurus) / 1000) +
      "\nToplam kazanç kesintisi: " + moneyTR((requestedKurus * 10 + withdrawalFee(requestedKurus)) / 1000) +
      "\n\nBu işlem yalnızca test amaçlıdır." +
      "\nGerçek para gönderilmeyecektir." +
      "\n\nDevam edilsin mi?"
    );

    if (!accepted) return;

    if (!globalThis.crypto?.randomUUID) {
      setError(
        "Güvenli işlem kimliği oluşturulamadı."
      );

      return;
    }

    await executeTransaction({
      type: "withdrawal",
      amount: requestedKurus,
      feeUnits: withdrawalFee(requestedKurus),
      requestId: crypto.randomUUID(),
    });
  }

  // =====================================
  // BEKLEYEN CEKIM TALEBINI IPTAL ET
  // =====================================

  async function cancelWithdrawal(item) {
    if (
      operationLock.current ||
      pending ||
      item.status !== "pending" ||
      item.user_id !== user.id ||
      item.test_only !== true
    ) {
      return;
    }

    if (!window.confirm(
      "Bekleyen test çekim talebiniz " +
      "iptal edilsin mi?"
    )) {
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { data, error } = await db.rpc(
        "social_v8_review_test_withdrawal",
        {
          p_withdrawal: item.id,
          p_action: "cancel",
          p_note: "Kullanıcı tarafından iptal edildi.",
        }
      );

      if (error) throw error;

      if (data !== "cancelled") {
        throw new Error(
          "İptal işlemi doğrulanamadı."
        );
      }

      setSuccess(
        "Talep iptal edildi. Bloke edilen " +
        "test kazancı serbest bırakıldı."
      );

      await loadWallet();

    } catch (err) {
      console.error("Cancel withdrawal:", err);

      await loadWallet();

      setError(
        "İptal işlemi doğrulanamadı. " +
        "Talebin güncel durumunu kontrol edin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // JETON MAGAZASINA GEC
  // =====================================

  if (tab === "store") {
    return (
      <CoinStore
        db={db}
        user={user}
        logo={logo}
        onClose={() => {
          setTab("overview");
          loadWallet();
        }}
      />
    );
  }

  // =====================================
  // CUZDAN ARAYUZU
  // =====================================

  return (
    <div className="cw-root">

      <style>{walletCSS}</style>

      <header className="cw-header">

        {logo ? (
          <img
            src={logo}
            className="cw-logo"
            alt="CAN SOCIAL"
          />
        ) : (
          <div className="cw-big-icon">
            👛
          </div>
        )}

        <div className="cw-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>CAN SOCIAL WALLET</h1>

          <p>
            Jeton ve kazanç yönetim merkezi
          </p>

        </div>

        {onClose && (
          <button
            type="button"
            className="cw-close"
            disabled={busy}
            onClick={onClose}
            aria-label="Cüzdanı kapat"
          >
            ×
          </button>
        )}

      </header>

      {/* TEST MODU UYARISI */}

      <div className="cw-warning">

        <strong>⚠️ TEST FİNANS MODU</strong>

        <p>
          Test jetonları ve test kazançları
          gerçek para değildir. Gerçek kartlı
          ödeme ve banka ödemeleri kapalıdır.
        </p>

      </div>

      {/* JETON BAKIYESI */}

      <section className="cw-balance">

        <div className="cw-balance-icon">
          🪙
        </div>

        <span>TEST JETON BAKİYEN</span>

        <h2>
          {wallet
            ? numberTR(testCoins)
            : "—"}
          {" "}🪙
        </h2>

        <p>1 Jeton = 0,05 TL</p>

        <button
          type="button"
          className="cw-primary"
          disabled={busy || Boolean(pending)}
          onClick={() => setTab("store")}
        >
          🪙 JETON MAĞAZASI
        </button>

      </section>

      {/* MENU */}

      <nav
        className="cw-tabs"
        aria-label="Cüzdan menüsü"
      >

        {[
          ["overview", "👛 Cüzdan"],
          ["convert", "🔄 Jetona Çevir"],
          ["withdraw", "🏦 Para Çek"],
          ["history", "📜 İşlemler"],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            disabled={busy}
            aria-pressed={tab === value}
            className={
              "cw-tab" +
              (tab === value ? " active" : "")
            }
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}

      </nav>

      <div className="cw-toolbar">

        <span>
          {loading
            ? "Cüzdan güncelleniyor..."
            : "Kişisel finans merkezi"}
        </span>

        <button
          type="button"
          className="cw-secondary"
          disabled={busy || loading}
          onClick={loadWallet}
        >
          ↻ YENİLE
        </button>

      </div>

      {error && (
        <div className="cw-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="cw-success" role="status">
          ✓ {success}
        </div>
      )}

      {/* DOGRULANMAMIS ISLEM */}

      {pending && (
        <section className="cw-warning">

          <strong>
            BEKLEYEN İŞLEM DOĞRULAMASI
          </strong>

          <p>
            {pending.type === "conversion"
              ? numberTR(pending.amount) +
                " test jetonuna dönüşüm"
              : moneyTR(pending.amount / 100) +
                " test çekim talebi"}
          </p>

          <p>
            Çift işlem oluşmaması için
            aynı işlem kimliği kullanılacaktır.
          </p>

          <button
            type="button"
            className="cw-secondary"
            disabled={busy}
            onClick={() =>
              executeTransaction(pending)
            }
          >
            AYNI İŞLEMİ TEKRAR DENE
          </button>

        </section>
      )}

      {!wallet && !loading && (
        <div className="cw-card">

          <p>Cüzdan verileri kullanılamıyor.</p>

          <button
            className="cw-secondary"
            onClick={loadWallet}
          >
            TEKRAR DENE
          </button>

        </div>
      )}

      {/* GENEL CUZDAN */}

      {tab === "overview" && wallet && (
        <>

          <h2 className="cw-section-title">
            YAYINCI KAZANÇLARIN
          </h2>

          <div className="cw-stat-grid">

            {[
              [
                "💰",
                "TOPLAM TEST KAZANCI",
                moneyTR(
                  wallet.creator_test_income_tl
                ),
              ],
              [
                "👛",
                "KULLANILABİLİR TEST KAZANCI",
                moneyTR(availableIncome),
              ],
              [
                "⏳",
                "BEKLEYEN TEST ÇEKİMİ",
                moneyTR(
                  wallet.pending_test_withdrawal_tl
                ),
              ],
              [
                "🔄",
                "JETONA DÖNÜŞTÜRÜLEN",
                moneyTR(
                  wallet.converted_test_income_tl
                ),
              ],
              [
                "🏦",
                "TAMAMLANAN TEST ÇEKİMİ",
                moneyTR(
                  wallet.simulated_withdrawal_tl
                ),
              ],
              [
                "🔒",
                "GERÇEK ÇEKİLEBİLİR BAKİYE",
                "0,00 TL",
              ],
              [
                "🎁",
                "ALINAN HEDİYE JETONU",
                numberTR(
                  wallet.received_coins
                ),
              ],
              [
                "💎",
                "GÖNDERİLEN HEDİYE JETONU",
                numberTR(
                  wallet.sent_coins
                ),
              ],
            ].map(([icon, label, value]) => (
              <article
                className="cw-stat"
                key={label}
              >

                <div>{icon}</div>

                <span>{label}</span>

                <strong>{value}</strong>

              </article>
            ))}

          </div>

          {/* GELIR PAYLASIMI */}

          <section className="cw-card">

            <h2>GELİR PAYLAŞIMI</h2>

            <div className="cw-share">

              <div className="cw-creator-share">
                %70
              </div>

              <div className="cw-founder-share">
                %30
              </div>

            </div>

            <div className="cw-share-label">

              <span>Yayıncı payı %70</span>

              <span>Kurucu payı %30</span>

            </div>

            <p className="cw-muted">
              Ajans komisyonu %0. CAN SOCIAL dönüşüm ve çekim komisyonu %40 (işlem toplamından; küsurat yukarı yuvarlanır).
              Test kazançları gerçek gelir değildir.
            </p>

          </section>

          {/* HIZLI ISLEMLER */}

          <section className="cw-card">

            <h2>HIZLI İŞLEMLER</h2>

            <div className="cw-action-grid">

              <button
                className="cw-primary"
                onClick={() => setTab("convert")}
                disabled={busy || Boolean(pending)}
              >
                🔄 KAZANCI JETONA ÇEVİR
              </button>

              <button
                className="cw-secondary"
                onClick={() => setTab("withdraw")}
                disabled={busy || Boolean(pending)}
              >
                🏦 PARA ÇEKME
              </button>

              <button
                className="cw-secondary"
                onClick={() => setTab("store")}
                disabled={busy || Boolean(pending)}
              >
                🪙 JETON MAĞAZASI
              </button>

              <button
                className="cw-secondary"
                onClick={() => setTab("history")}
              >
                📜 İŞLEM GEÇMİŞİ
              </button>

            </div>

          </section>

        </>
      )}

      {/* KAZANCI JETONA DONUSTURME */}

      {tab === "convert" && wallet && (
        <section className="cw-card">

          <h2>🔄 KAZANCI JETONA DÖNÜŞTÜR</h2>

          <div className="cw-highlight">

            <span>Kullanılabilir test kazancı</span>

            <strong>
              {moneyTR(availableIncome)}
            </strong>

            <p>
              Maksimum tek işlem:{" "}
              {numberTR(maximumConversion)}
              {" "}jeton
            </p>

          </div>

          <form onSubmit={convertEarnings}>

            <label htmlFor="cw-convert-amount">
              Almak istediğiniz jeton miktarı
            </label>

            <input
              id="cw-convert-amount"
              type="number"
              min="1"
              max={maximumConversion}
              step="1"
              value={coinAmount}
              disabled={!canOperate}
              onChange={(event) =>
                setCoinAmount(event.target.value)
              }
            />

            <div className="cw-quick-grid">

              {[100, 500, 1000, 5000, 10000, 50000]
                .map((value) => (
                  <button
                    type="button"
                    key={value}
                    className="cw-secondary"
                    disabled={
                      !canOperate ||
                      value > maximumConversion
                    }
                    onClick={() =>
                      setCoinAmount(String(value))
                    }
                  >
                    {numberTR(value)}
                  </button>
                ))}

            </div>

            <button
              type="button"
              className="cw-secondary cw-full"
              disabled={
                !canOperate ||
                maximumConversion < 1
              }
              onClick={() =>
                setCoinAmount(
                  String(maximumConversion)
                )
              }
            >
              MAKSİMUM MİKTARI SEÇ
            </button>

            <div className="cw-preview">

              <span>Alınacak test jetonu</span>

              <h3>
                {validConversion
                  ? numberTR(requestedCoins)
                  : "—"}
                {" "}🪙
              </h3>

              <div className="cw-line">

                <span>Komisyon dahil harcanacak test kazancı</span>

                <strong>
                  {validConversion
                    ? moneyTR(
                        (requestedCoins * 50 + conversionFee(requestedCoins)) / 1000
                      )
                    : "—"}
                </strong>

              </div>

              <div className="cw-line">

                <span>İşlem sonrası tahmini jeton</span>

                <strong>
                  {validConversion
                    ? numberTR(
                        testCoins + requestedCoins
                      )
                    : "—"}
                </strong>

              </div>

            </div>

            <p>CAN SOCIAL komisyonu: {validConversion ? moneyTR(conversionFee(requestedCoins) / 1000) : "—"}</p>
            <p className="cw-muted">
              CAN SOCIAL %40 işlem komisyonu dahil 1 TL test kazancı = en fazla 12 test jetonu.
              Dönüştürülen tutar tekrar çekilemez.
            </p>

            <button
              type="submit"
              className="cw-primary cw-full"
              disabled={
                !canOperate ||
                !validConversion
              }
            >
              {busy
                ? "İŞLEM YAPILIYOR..."
                : "JETONA DÖNÜŞTÜR"}
            </button>

          </form>

        </section>
      )}

      {/* PARA CEKME SISTEMI */}

      {tab === "withdraw" && wallet && (
        <section className="cw-card">

          <h2>🏦 PARA ÇEKME MERKEZİ</h2>

          <div className="cw-highlight">

            <span>Gerçek çekilebilir bakiye</span>

            <strong>0,00 TL</strong>

            <p>
              Gerçek para çekme işlemleri kapalıdır.
            </p>

          </div>

          <div className="cw-warning">

            <strong>TEST ÇEKİM SİSTEMİ</strong>

            <p>
              Oluşturulan talepler test amaçlı
              olarak kurucuya gönderilir.
              Banka hesabınıza para aktarılmaz.
            </p>

          </div>

          <div className="cw-line">

            <span>Kullanılabilir test kazancı</span>

            <strong>
              {moneyTR(availableIncome)}
            </strong>

          </div>

          <div className="cw-line">

            <span>Bekleyen taleplerdeki tutar</span>

            <strong>
              {moneyTR(
                wallet.pending_test_withdrawal_tl
              )}
            </strong>

          </div>

          <form onSubmit={requestWithdrawal}>

            <label htmlFor="cw-withdraw-amount">
              Net test çekim tutarı (TL)
            </label>

            <input
              id="cw-withdraw-amount"
              type="text"
              inputMode="decimal"
              maxLength={8}
              placeholder="100,00"
              value={withdrawAmount}
              disabled={!canOperate}
              onChange={(event) =>
                setWithdrawAmount(
                  event.target.value
                )
              }
            />

            <div className="cw-quick-grid">

              {[1, 50, 100, 500, 1000, 5000]
                .map((value) => (
                  <button
                    type="button"
                    key={value}
                    className="cw-secondary"
                    disabled={
                      !canOperate ||
                      value * 1000 + withdrawalFee(value * 100) > Math.round(availableIncome * 1000)
                    }
                    onClick={() =>
                      setWithdrawAmount(
                        String(value)
                      )
                    }
                  >
                    {numberTR(value)} TL
                  </button>
                ))}

            </div>

            <div className="cw-line">

              <span>Minimum test çekim</span>

              <strong>1 TL</strong>

            </div>

            <div className="cw-line">

              <span>Maksimum test çekim</span>

              <strong>50.000 TL</strong>

            </div>

            <p>CAN SOCIAL %40 komisyon: {validWithdrawal ? moneyTR(withdrawalFee(requestedKurus)/1000) : "—"}</p>
            <p>Toplam kazanç kesintisi: {validWithdrawal ? moneyTR((requestedKurus*10+withdrawalFee(requestedKurus))/1000) : "—"}</p>
            <button
              type="submit"
              className="cw-primary cw-full"
              disabled={
                !canOperate ||
                !validWithdrawal
              }
            >
              {busy
                ? "İŞLEM YAPILIYOR..."
                : "TEST ÇEKİM TALEBİ OLUŞTUR"}
            </button>

          </form>

          <p className="cw-muted">
            En fazla 3 bekleyen çekim talebi
            oluşturabilirsiniz. Bekleyen tutar
            kazanç bakiyenizde bloke edilir.
          </p>

        </section>
      )}

      {/* ISLEM GECMISI */}

      {tab === "history" && wallet && (
        <>

          <section className="cw-card">

            <h2>🏦 PARA ÇEKME GEÇMİŞİ</h2>

            {withdrawals.length === 0 ? (
              <div className="cw-empty">

                <div>📋</div>

                <p>
                  Henüz çekim talebiniz bulunmuyor.
                </p>

              </div>
            ) : (
              <div className="cw-history-list">

                {withdrawals.map((item) => (
                  <article
                    className="cw-history-item"
                    key={item.id}
                  >

                    <div className="cw-history-top">

                      <div>

                        <strong>
                          {moneyTR(
                            Number(item.amount_kurus) /
                            100
                          )}
                        </strong>

                        <small>
                          {dateTR(item.created_at)}
                        </small>

                      </div>

                      <span
                        className={
                          "cw-status " + item.status
                        }
                      >
                        {STATUS_NAMES[item.status] ||
                          item.status}
                      </span>

                    </div>

                    <p className="cw-muted">
                      TEST PARA ÇEKME
                    </p>

                    <p>CAN SOCIAL komisyonu: {moneyTR(Number(item.fee_units || 0)/1000)}</p>

                    {item.review_note && (
                      <p className="cw-note">
                        {item.review_note}
                      </p>
                    )}

                    {item.reviewed_at && (
                      <small className="cw-muted">
                        İşlem tarihi:{" "}
                        {dateTR(item.reviewed_at)}
                      </small>
                    )}

                    {item.status === "pending" && (
                      <button
                        type="button"
                        className="cw-cancel cw-full"
                        disabled={
                          busy ||
                          loading ||
                          Boolean(pending)
                        }
                        onClick={() =>
                          cancelWithdrawal(item)
                        }
                      >
                        TALEBİ İPTAL ET
                      </button>
                    )}

                  </article>
                ))}

              </div>
            )}

          </section>

          <section className="cw-card">

            <h2>🔄 JETON DÖNÜŞÜM GEÇMİŞİ</h2>

            {conversions.length === 0 ? (
              <div className="cw-empty">

                <div>🪙</div>

                <p>
                  Henüz jeton dönüşüm işleminiz yok.
                </p>

              </div>
            ) : (
              <div className="cw-history-list">

                {conversions.map((item) => (
                  <article
                    key={item.id}
                    className="cw-history-item"
                  >

                    <div className="cw-history-top">

                      <div>

                        <strong className="cw-green">
                          +{numberTR(item.coins)} 🪙
                        </strong>

                        <small>
                          {dateTR(item.created_at)}
                        </small>

                      </div>

                      <span className="cw-status simulated">
                        Tamamlandı
                      </span>

                    </div>

                    <div className="cw-line">

                      <span>
                        Harcanan test kazancı
                      </span>

                      <strong>
                        {moneyTR(
                          (Number(item.spent_units) + Number(item.fee_units || 0)) /
                          1000
                        )}
                      </strong>

                    </div>

                  </article>
                ))}

              </div>
            )}

          </section>

          <p className="cw-muted">
            Her işlem türünde son 50 kayıt gösterilir.
          </p>

        </>
      )}

      {/* ODEME DUYURUSU */}

      <section className="cw-payment">

        <div className="cw-big-icon">💳</div>

        <h2>CAN SOCIAL PAYMENT</h2>

        <span>KARTLI ÖDEME HEDEF AÇILIŞ TARİHİ</span>

        <strong>18.04.2027</strong>

        <p>
          Ödeme hakkında bilgi almak için
          resmî WhatsApp destek merkezimize
          ulaşabilirsiniz.
        </p>

        <a
          className="cw-whatsapp"
          href={
            WHATSAPP_URL +
            "?text=" +
            encodeURIComponent(
              "Merhaba CAN SOCIAL, cüzdan ve jeton sistemi hakkında destek almak istiyorum."
            )
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          💬 WHATSAPP DESTEK
        </a>

        <p className="cw-muted">
          Kart numaranızı, CVV kodunuzu veya
          banka şifrenizi WhatsApp üzerinden
          paylaşmayın.
        </p>

      </section>

      {/* ALT BOLUM */}

      <footer className="cw-footer">

        {logo && (
          <img
            src={logo}
            alt="CAN SOFTWARE"
          />
        )}

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>CAN SOCIAL WALLET V8.0</span>

        <small>🇹🇷 Türkiye'den Dünyaya</small>

      </footer>

    </div>
  );
}

// =====================================
// PREMIUM CUZDAN TASARIMI
// =====================================

const walletCSS = `

.cw-root,
.cw-root * {
  box-sizing: border-box;
}

.cw-root {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 20px;
  background: #09090d;
  color: #ffffff;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.cw-root button,
.cw-root input {
  font-family: inherit;
}

.cw-root button {
  cursor: pointer;
}

.cw-root button:disabled {
  cursor: not-allowed;
  opacity: .5;
}

.cw-root button:focus-visible,
.cw-root a:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

.cw-header {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 24px;
}

.cw-logo {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 50%;
  border: 2px solid #ff3333;
  box-shadow: 0 0 20px #ff333344;
}

.cw-heading {
  flex: 1;
  min-width: 0;
}

.cw-heading span {
  font-size: 10px;
  color: #aaaaaa;
  letter-spacing: 2px;
}

.cw-heading h1 {
  font-size: clamp(19px, 4vw, 29px);
  margin: 7px 0;
  color: #ff3333;
  overflow-wrap: anywhere;
}

.cw-heading p {
  font-size: 13px;
  color: #bbbbbb;
  margin: 0;
}

.cw-close {
  background: #24242a;
  border: 1px solid #44444d;
  border-radius: 10px;
  color: white;
  width: 42px;
  height: 42px;
  font-size: 26px;
}

.cw-warning {
  margin: 16px 0;
  padding: 18px;
  border-radius: 12px;
  border: 1px solid #806222;
  background: #2b2110;
  color: #ffe29a;
  font-size: 13px;
  line-height: 1.7;
}

.cw-warning p {
  margin: 8px 0;
}

.cw-balance {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 30px;
  border-radius: 20px;
  border: 1px solid #8f6921;
  background: linear-gradient(
    135deg,
    #34250c,
    #161419,
    #101015
  );
  box-shadow: 0 0 24px #b5841622;
}

.cw-balance-icon {
  font-size: 54px;
  margin-bottom: 15px;
}

.cw-balance > span {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #d6c8a8;
}

.cw-balance h2 {
  font-size: clamp(30px, 7vw, 48px);
  color: #ffd54a;
  margin: 12px 0;
  overflow-wrap: anywhere;
  max-width: 100%;
}

.cw-balance p {
  font-size: 13px;
  color: #cccccc;
  margin: 0 0 20px;
}

.cw-primary,
.cw-secondary,
.cw-cancel {
  color: white;
  border-radius: 10px;
  padding: 13px 16px;
  font-weight: 800;
  font-size: 12px;
}

.cw-primary {
  background: linear-gradient(
    135deg,
    #e52222,
    #920000
  );
  border: 1px solid #ff4444;
  box-shadow: 0 0 12px #ff222222;
}

.cw-secondary {
  background: #24242b;
  border: 1px solid #44444e;
}

.cw-cancel {
  background: #381515;
  border: 1px solid #a72e2e;
  color: #ffaaaa;
}

.cw-full {
  width: 100%;
  margin-top: 15px;
  min-height: 45px;
}

.cw-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin: 24px 0;
}

.cw-tab {
  flex: 1;
  min-width: 120px;
  padding: 14px 9px;
  border-radius: 11px;
  background: #19191f;
  border: 1px solid #363640;
  color: #dddddd;
  font-size: 13px;
  font-weight: 700;
}

.cw-tab.active {
  background: #381414;
  border-color: #ff3333;
  color: white;
}

.cw-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
  font-size: 12px;
  color: #aaaaaa;
}

.cw-section-title {
  font-size: 18px;
  color: #ffd54a;
  margin: 24px 0 18px;
}

.cw-stat-grid {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.cw-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 11px;
  min-width: 0;
  padding: 22px;
  border-radius: 15px;
  background: #17171d;
  border: 1px solid #34343e;
}

.cw-stat > div {
  font-size: 30px;
}

.cw-stat > span {
  color: #bcbcbc;
  font-size: 10px;
  line-height: 1.5;
  font-weight: 700;
}

.cw-stat > strong {
  color: #ffd54a;
  font-size: clamp(17px, 4vw, 25px);
  overflow-wrap: anywhere;
}

.cw-card {
  padding: 24px;
  margin: 22px 0;
  border-radius: 17px;
  background: #17171d;
  border: 1px solid #34343d;
}

.cw-card h2 {
  font-size: 17px;
  color: #ffd54a;
  margin: 0 0 20px;
}

.cw-share {
  display: flex;
  height: 34px;
  border-radius: 9px;
  overflow: hidden;
}

.cw-creator-share {
  display: grid;
  place-items: center;
  width: 70%;
  background: #16843d;
  color: white;
  font-weight: bold;
}

.cw-founder-share {
  display: grid;
  place-items: center;
  width: 30%;
  background: #c01818;
  color: white;
  font-weight: bold;
}

.cw-share-label {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 13px;
  color: #cccccc;
  font-size: 12px;
}

.cw-action-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.cw-highlight {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #28200f;
  border: 1px solid #745821;
  padding: 23px;
  border-radius: 14px;
}

.cw-highlight span {
  color: #cccccc;
  font-size: 12px;
}

.cw-highlight strong {
  color: #ffd54a;
  font-size: 30px;
  overflow-wrap: anywhere;
}

.cw-highlight p {
  color: #cccccc;
  font-size: 12px;
  margin: 0;
  line-height: 1.6;
}

.cw-root label {
  display: block;
  font-size: 13px;
  color: #dddddd;
  margin: 22px 0 10px;
}

.cw-root input {
  width: 100%;
  min-width: 0;
  border: 1px solid #44444d;
  border-radius: 10px;
  background: #0d0d12;
  color: #ffffff;
  padding: 15px;
  font-size: 17px;
  outline: none;
}

.cw-root input:focus {
  border-color: #ff4444;
  box-shadow: 0 0 12px #ff222222;
}

.cw-quick-grid {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 15px;
}

.cw-preview {
  margin-top: 22px;
  padding: 24px;
  border-radius: 15px;
  border: 1px solid #8b6825;
  background: linear-gradient(
    135deg,
    #2c220e,
    #111116
  );
}

.cw-preview > span {
  font-size: 12px;
  color: #bbbbbb;
}

.cw-preview h3 {
  color: #ffd54a;
  font-size: 34px;
  margin: 13px 0 20px;
  overflow-wrap: anywhere;
}

.cw-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 15px 0;
  border-bottom: 1px solid #37373e;
  font-size: 13px;
}

.cw-line span {
  color: #bbbbbb;
}

.cw-line strong {
  color: #ffd54a;
}

.cw-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.cw-history-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cw-history-item {
  background: #101015;
  border: 1px solid #34343e;
  border-radius: 13px;
  padding: 19px;
}

.cw-history-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.cw-history-top strong {
  color: #ffd54a;
  font-size: 22px;
  overflow-wrap: anywhere;
}

.cw-history-top small {
  display: block;
  color: #aaaaaa;
  margin-top: 9px;
  font-size: 11px;
}

.cw-root .cw-green {
  color: #4ade80;
}

.cw-status {
  font-size: 10px;
  padding: 7px 10px;
  border-radius: 6px;
  background: #303038;
  color: #dddddd;
  font-weight: 700;
}

.cw-status.pending {
  background: #382b0e;
  color: #ffd54a;
}

.cw-status.simulated {
  background: #163b24;
  color: #86efac;
}

.cw-status.rejected {
  background: #3d1616;
  color: #ffaaaa;
}

.cw-note {
  color: #cccccc;
  font-size: 13px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.cw-empty {
  text-align: center;
  padding: 35px 15px;
  color: #aaaaaa;
  font-size: 13px;
}

.cw-empty > div {
  font-size: 42px;
}

.cw-error,
.cw-success {
  padding: 17px;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.6;
  margin: 15px 0;
  overflow-wrap: anywhere;
}

.cw-error {
  background: #3b1414;
  border: 1px solid #902828;
  color: #ffb5b5;
}

.cw-success {
  background: #112f1d;
  border: 1px solid #286e41;
  color: #98f4b7;
}

.cw-payment {
  text-align: center;
  padding: 32px 24px;
  border-radius: 18px;
  border: 1px solid #755820;
  background: linear-gradient(
    135deg,
    #2b210e,
    #111116
  );
  margin-top: 25px;
}

.cw-payment h2 {
  color: #ff4444;
  font-size: 20px;
}

.cw-payment > span {
  font-size: 11px;
  color: #cccccc;
}

.cw-payment > strong {
  display: block;
  font-size: 37px;
  color: #ffd54a;
  margin: 15px 0;
}

.cw-payment p {
  font-size: 13px;
  color: #bbbbbb;
  line-height: 1.7;
}

.cw-whatsapp {
  display: block;
  background: #128c7e;
  color: white !important;
  border-radius: 11px;
  padding: 15px;
  text-decoration: none;
  font-size: 13px;
  font-weight: 800;
  margin: 20px 0;
}

.cw-big-icon {
  font-size: 45px;
}

.cw-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 30px 10px 15px;
}

.cw-footer img {
  width: 55px;
  height: 55px;
  border-radius: 50%;
  border: 1px solid #ff4444;
  object-fit: cover;
}

.cw-footer strong {
  color: #ff4444;
  font-size: 13px;
}

.cw-footer span,
.cw-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

@media (max-width: 850px) {

  .cw-stat-grid {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

}

@media (max-width: 540px) {

  .cw-root {
    padding: 12px;
    border-radius: 12px;
  }

  .cw-logo {
    width: 46px;
    height: 46px;
  }

  .cw-header {
    gap: 10px;
  }

  .cw-balance {
    padding: 21px;
  }

  .cw-stat-grid {
    gap: 9px;
  }

  .cw-stat {
    padding: 14px;
  }

  .cw-stat > span {
    font-size: 9px;
  }

  .cw-stat > strong {
    font-size: 18px;
  }

  .cw-card {
    padding: 16px;
  }

  .cw-tab {
    min-width: 100px;
    font-size: 11px;
  }

  .cw-action-grid {
    grid-template-columns: 1fr;
  }

  .cw-preview {
    padding: 17px;
  }

  .cw-history-item {
    padding: 15px;
  }

  .cw-payment > strong {
    font-size: 29px;
  }

}

`;
