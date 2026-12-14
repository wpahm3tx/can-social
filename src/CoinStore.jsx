
import React, { useEffect, useState } from "react";

const WHATSAPP_URL = "https://wa.me/2250153250455";

const numberTR = (value) =>
  Number(value).toLocaleString("tr-TR");

const moneyTR = (value) =>
  Number(value).toLocaleString("tr-TR", {
    style: "currency",
    currency: "TRY",
  });

function formatDate(value) {
  if (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return value.split("-").reverse().join(".");
  }

  return "18.04.2027";
}

export default function CoinStore({
  db,
  user,
  logo,
  onClose,
}) {
  if (!db || !user?.id) {
    return (
      <div>
        Jeton mağazasını kullanmak için giriş yapın.
      </div>
    );
  }

  return (
    <CoinStoreContent
      key={user.id}
      db={db}
      logo={logo}
      onClose={onClose}
    />
  );
}

function CoinStoreContent({
  db,
  logo,
  onClose,
}) {
  const [store, setStore] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [selected, setSelected] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [walletError, setWalletError] =
    useState(false);

  const [refresh, setRefresh] = useState(0);

  // =====================================
  // SUPABASE VERILERINI YUKLE
  // =====================================

  useEffect(() => {
    let cancelled = false;

    async function loadStore() {
      setLoading(true);
      setError("");
      setWalletError(false);
      setWallet(null);

      try {
        const [storeResult, walletResult] =
          await Promise.all([
            db.rpc("social_v8_coin_store"),
            db.rpc("social_v8_test_wallet_summary"),
          ]);

        if (cancelled) return;

        if (storeResult.error) {
          throw storeResult.error;
        }

        if (!storeResult.data) {
          throw new Error(
            "Mağaza verileri bulunamadı."
          );
        }

        const data = storeResult.data;

        const packages = Array.isArray(data.packages)
          ? data.packages.filter((item) => {
              const coins = Number(item.coins);
              const price = Number(item.price_kurus);

              return (
                typeof item.id === "string" &&
                Number.isSafeInteger(coins) &&
                coins >= 1 &&
                coins <= 1000000 &&
                Number.isSafeInteger(price) &&
                price > 0 &&
                price === coins * 5
              );
            })
          : [];

        setStore({
          ...data,
          packages,
        });

        setSelected((current) => {
          const exists = packages.find(
            (item) => item.id === current
          );

          if (exists) return exists.id;

          const defaultPackage = packages.find(
            (item) => Number(item.coins) === 1000
          );

          return (
            defaultPackage?.id ||
            packages[0]?.id ||
            null
          );
        });

        if (walletResult.error) {
          setWalletError(true);
        } else {
          setWallet(walletResult.data);
        }
      } catch (err) {
        if (cancelled) return;

        console.error("CoinStore:", err);

        setStore(null);
        setSelected(null);

        setError(
          "Jeton mağazası yüklenemedi. " +
          "Lütfen tekrar deneyin."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadStore();

    return () => {
      cancelled = true;
    };
  }, [db, refresh]);

  const packages = store?.packages || [];

  const selectedPackage = packages.find(
    (item) => item.id === selected
  );

  const selectedPrice = selectedPackage
    ? Number(selectedPackage.price_kurus) / 100
    : 0;

  const paymentDate = formatDate(
    store?.payment_launch_date
  );

  // =====================================
  // WHATSAPP DESTEK MESAJI
  // =====================================

  const whatsappMessage = selectedPackage
    ? [
        "Merhaba CAN SOCIAL DESTEK.",
        "",
        "Jeton satın alma hakkında bilgi almak istiyorum.",
        "",
        "Paket: " +
          numberTR(selectedPackage.coins) +
          " Jeton",
        "Paket fiyatı: " +
          moneyTR(selectedPrice),
        "",
        "Yardımcı olabilir misiniz?",
      ].join("\n")
    : "Merhaba CAN SOCIAL, jeton mağazası hakkında bilgi almak istiyorum.";

  const whatsappLink =
    WHATSAPP_URL +
    "?text=" +
    encodeURIComponent(whatsappMessage);

  // =====================================
  // MAGAZA ARAYUZU
  // =====================================

  return (
    <div className="cs-coin-store">

      <style>{coinStoreCSS}</style>

      <header className="cs-coin-header">

        {logo && (
          <img
            className="cs-coin-logo"
            src={logo}
            alt="CAN SOCIAL"
          />
        )}

        <div className="cs-coin-heading">
          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>CAN SOCIAL COIN STORE</h1>

          <p>Resmî jeton mağazası</p>
        </div>

        {typeof onClose === "function" && (
          <button
            type="button"
            className="cs-coin-close"
            onClick={onClose}
            aria-label="Mağazayı kapat"
          >
            ×
          </button>
        )}

      </header>

      {/* CUZDAN */}

      <section className="cs-coin-wallet">

        <div className="cs-coin-wallet-icon">
          🪙
        </div>

        <div>
          <span>TEST JETON BAKİYEN</span>

          <h2>
            {loading
              ? "..."
              : walletError || !wallet
              ? "—"
              : numberTR(wallet.test_coins || 0)}
          </h2>

          <p>
            1 Jeton = 0,05 TL
          </p>
        </div>

        <button
          type="button"
          className="cs-coin-refresh"
          disabled={loading}
          onClick={() =>
            setRefresh((value) => value + 1)
          }
        >
          ↻ Yenile
        </button>

      </section>

      {walletError && (
        <div
          className="cs-coin-error"
          role="status"
        >
          Jeton bakiyesi şu anda alınamadı.
        </div>
      )}

      {/* ODEME ACILIS DUYURUSU */}

      <section className="cs-coin-announcement">

        <div className="cs-coin-calendar">
          💳
        </div>

        <div>
          <h3>KARTLI ÖDEME SİSTEMİ</h3>

          <strong>{paymentDate}</strong>

          <p>
            Kartlı ödeme sistemimizin hedef
            açılış tarihidir.
          </p>

          <p>
            Şimdilik jeton satın alma hakkında
            bilgi almak için resmî WhatsApp
            destek merkezimize ulaşabilirsiniz.
          </p>
        </div>

      </section>

      <div className="cs-coin-title">
        <h2>JETON PAKETLERİ</h2>

        <span>12 PREMIUM PAKET</span>
      </div>

      {/* YUKLENIYOR */}

      {loading && (
        <div className="cs-coin-loading">
          <div className="cs-coin-spinner" />

          <p>Jeton mağazası yükleniyor...</p>
        </div>
      )}

      {/* HATA */}

      {!loading && error && (
        <div
          className="cs-coin-error"
          role="alert"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={() =>
              setRefresh((value) => value + 1)
            }
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {/* PAKETLER */}

      {!loading && !error && (
        <>

          {packages.length === 0 && (
            <div className="cs-coin-error">
              Şu anda kullanılabilir paket
              bulunamadı.
            </div>
          )}

          <div className="cs-coin-packages">

            {packages.map((item) => {

              const coins = Number(item.coins);

              const isSelected =
                selected === item.id;

              return (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelected(item.id)
                  }
                  className={
                    "cs-coin-package" +
                    (isSelected ? " selected" : "")
                  }
                >

                  {coins >= 50000 && (
                    <span className="cs-coin-premium">
                      PREMIUM
                    </span>
                  )}

                  <div className="cs-coin-package-icon">
                    {coins >= 1000000
                      ? "👑"
                      : coins >= 300000
                      ? "💎"
                      : coins >= 50000
                      ? "🏆"
                      : "🪙"}
                  </div>

                  <strong>
                    {numberTR(coins)}
                  </strong>

                  <small>JETON</small>

                  <div className="cs-coin-price">
                    {moneyTR(
                      Number(item.price_kurus) / 100
                    )}
                  </div>

                  {isSelected && (
                    <span className="cs-coin-check">
                      ✓
                    </span>
                  )}

                </button>
              );
            })}

          </div>

          {/* SIPARIS OZETI */}

          {selectedPackage && (
            <section className="cs-coin-summary">

              <h3>SEÇİLEN JETON PAKETİ</h3>

              <div className="cs-coin-summary-row">
                <span>Jeton miktarı</span>

                <strong>
                  {numberTR(selectedPackage.coins)}
                  {" "}🪙
                </strong>
              </div>

              <div className="cs-coin-summary-row">
                <span>Jeton birim fiyatı</span>

                <strong>0,05 TL</strong>
              </div>

              <div className="cs-coin-total">
                <span>Paket fiyatı</span>

                <strong>
                  {moneyTR(selectedPrice)}
                </strong>
              </div>

              {store?.whatsapp_enabled === true && (
                <a
                  className="cs-coin-whatsapp"
                  href={whatsappLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💬 WHATSAPP DESTEK
                </a>
              )}

              <button
                type="button"
                className="cs-coin-card-payment"
                disabled
              >
                💳 KART İLE ÖDE — YAKINDA
              </button>

              <p className="cs-coin-launch-date">
                Hedef açılış: {paymentDate}
              </p>

            </section>
          )}

        </>
      )}

      {/* GUVENLIK BILGILERI */}

      <section className="cs-coin-security">

        <h3>🔒 GÜVENLİ İŞLEM MERKEZİ</h3>

        <p>
          CAN SOCIAL hiçbir zaman WhatsApp
          üzerinden kart numaranızı,
          CVV kodunuzu veya banka şifrenizi
          istemez.
        </p>

        <p>
          Şu anda gerçek ödeme işlemleri
          kapalıdır. WhatsApp bağlantısı yalnızca
          bilgi ve destek amaçlıdır.
        </p>

        <p>
          Test jetonları gerçek paraya
          dönüştürülemez.
        </p>

      </section>

      <footer className="cs-coin-footer">

        {logo && (
          <img
            src={logo}
            alt="CAN SOFTWARE"
          />
        )}

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>CAN SOCIAL V8.0</span>

        <small>🇹🇷 Türkiye'den Dünyaya</small>

      </footer>

    </div>
  );
}

// =====================================
// PREMIUM SIYAH KIRMIZI TASARIM
// =====================================

const coinStoreCSS = `

.cs-coin-store,
.cs-coin-store * {
  box-sizing: border-box;
}

.cs-coin-store {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 22px;
  border-radius: 20px;
  background: #09090d;
  color: #ffffff;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.cs-coin-store button,
.cs-coin-store a {
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
}

.cs-coin-store button:focus-visible,
.cs-coin-store a:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 4px;
}

.cs-coin-store button:disabled {
  cursor: not-allowed;
  opacity: .65;
}

.cs-coin-header {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 24px;
}

.cs-coin-logo {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #ff2222;
  box-shadow: 0 0 20px #ff222244;
}

.cs-coin-heading {
  flex: 1;
  min-width: 0;
}

.cs-coin-heading span {
  color: #aaaaaa;
  font-size: 11px;
  letter-spacing: 2px;
}

.cs-coin-heading h1 {
  margin: 6px 0;
  color: #ff3030;
  font-size: clamp(18px, 4vw, 28px);
  font-weight: 900;
  overflow-wrap: anywhere;
}

.cs-coin-heading p {
  margin: 0;
  color: #bcbcbc;
  font-size: 13px;
}

.cs-coin-close {
  background: #202025;
  border: 1px solid #333;
  color: white;
  font-size: 26px;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  cursor: pointer;
}

.cs-coin-wallet {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  padding: 24px;
  border: 1px solid #713f12;
  border-radius: 18px;
  background:
    linear-gradient(
      135deg,
      #281b08,
      #111116
    );
  margin-bottom: 20px;
}

.cs-coin-wallet-icon {
  font-size: 52px;
}

.cs-coin-wallet span {
  font-size: 12px;
  color: #c6c6c6;
}

.cs-coin-wallet h2 {
  margin: 7px 0;
  font-size: 36px;
  color: #ffd54a;
  overflow-wrap: anywhere;
}

.cs-coin-wallet p {
  margin: 0;
  color: #d2d2d2;
  font-size: 13px;
}

.cs-coin-refresh {
  margin-left: auto;
  border: 1px solid #76581c;
  border-radius: 10px;
  padding: 10px 14px;
  background: #242016;
  color: #ffd54a;
  cursor: pointer;
}

.cs-coin-announcement {
  display: flex;
  gap: 18px;
  padding: 22px;
  border: 1px solid #742222;
  border-radius: 16px;
  background:
    linear-gradient(
      130deg,
      #300d0d,
      #151519
    );
  margin-bottom: 26px;
}

.cs-coin-calendar {
  font-size: 34px;
}

.cs-coin-announcement h3 {
  margin: 0 0 10px;
  font-size: 16px;
  color: #ff6666;
}

.cs-coin-announcement strong {
  font-size: 30px;
  color: #ffd54a;
}

.cs-coin-announcement p {
  font-size: 13px;
  color: #d0d0d0;
  line-height: 1.6;
}

.cs-coin-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin: 25px 0 18px;
}

.cs-coin-title h2 {
  margin: 0;
  font-size: 18px;
}

.cs-coin-title span {
  font-size: 10px;
  color: #ffd54a;
  letter-spacing: 1px;
}

.cs-coin-packages {
  display: grid;
  grid-template-columns:
    repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.cs-coin-package {
  position: relative;
  min-width: 0;
  min-height: 185px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 22px 8px;
  border: 1px solid #35353e;
  border-radius: 16px;
  background: #17171d;
  color: white;
  cursor: pointer;
  transition:
    border-color .2s,
    background .2s,
    box-shadow .2s;
}

.cs-coin-package:hover {
  border-color: #ff3333;
  background: #231719;
}

.cs-coin-package.selected {
  border: 2px solid #ff3030;
  background: #321414;
  box-shadow: 0 0 18px #ff222233;
}

.cs-coin-package-icon {
  font-size: 36px;
  margin-bottom: 3px;
}

.cs-coin-package strong {
  font-size: clamp(16px, 3vw, 22px);
  font-weight: 900;
  overflow-wrap: anywhere;
}

.cs-coin-package small {
  font-size: 10px;
  letter-spacing: 2px;
  color: #bcbcbc;
}

.cs-coin-price {
  color: #ffd54a;
  font-weight: 800;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.cs-coin-premium {
  position: absolute;
  top: 7px;
  left: 7px;
  font-size: 8px;
  letter-spacing: 1px;
  color: #ffd54a;
  background: #332608;
  padding: 4px 6px;
  border-radius: 5px;
}

.cs-coin-check {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 23px;
  height: 23px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #ff3030;
  color: white;
}

.cs-coin-summary {
  margin-top: 25px;
  padding: 24px;
  border-radius: 18px;
  background: #17171d;
  border: 1px solid #33333c;
}

.cs-coin-summary h3 {
  margin: 0 0 18px;
  font-size: 16px;
  color: #ff4444;
}

.cs-coin-summary-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 14px 0;
  font-size: 14px;
}

.cs-coin-summary-row span {
  color: #bcbcbc;
}

.cs-coin-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  border-top: 1px solid #33333c;
  margin-top: 20px;
  padding-top: 20px;
  margin-bottom: 24px;
}

.cs-coin-total strong {
  font-size: 26px;
  color: #ffd54a;
}

.cs-coin-whatsapp {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 50px;
  padding: 15px;
  border-radius: 12px;
  text-decoration: none;
  background:
    linear-gradient(
      135deg,
      #128c7e,
      #087a3d
    );
  color: white !important;
  font-weight: 800;
  font-size: 14px;
  text-align: center;
}

.cs-coin-whatsapp:hover {
  filter: brightness(1.15);
}

.cs-coin-card-payment {
  display: block;
  width: 100%;
  padding: 16px;
  margin-top: 12px;
  border: 1px solid #555;
  border-radius: 12px;
  background: #29292f;
  color: #cccccc;
  font-weight: 800;
  font-size: 13px;
  cursor: not-allowed;
}

.cs-coin-launch-date {
  color: #ffd54a;
  font-size: 12px;
  text-align: center;
  margin-top: 13px;
}

.cs-coin-security {
  margin-top: 25px;
  padding: 22px;
  border: 1px solid #303038;
  background: #121217;
  border-radius: 15px;
}

.cs-coin-security h3 {
  font-size: 14px;
  margin: 0 0 12px;
}

.cs-coin-security p {
  color: #bcbcbc;
  font-size: 12px;
  line-height: 1.7;
}

.cs-coin-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 30px 10px 10px;
}

.cs-coin-footer img {
  width: 55px;
  height: 55px;
  object-fit: cover;
  border-radius: 50%;
  border: 1px solid #ff3030;
}

.cs-coin-footer strong {
  color: #ff4444;
  font-size: 13px;
  letter-spacing: 1px;
}

.cs-coin-footer span,
.cs-coin-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

.cs-coin-loading {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #aaaaaa;
  font-size: 13px;
}

.cs-coin-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid #303036;
  border-top-color: #ff3333;
  border-radius: 50%;
  animation: csCoinSpin .8s linear infinite;
}

@keyframes csCoinSpin {
  to {
    transform: rotate(360deg);
  }
}

.cs-coin-error {
  background: #351313;
  border: 1px solid #8c2525;
  border-radius: 12px;
  color: #ffb5b5;
  padding: 20px;
  margin: 12px 0;
}

.cs-coin-error button {
  background: #b51616;
  border: none;
  border-radius: 8px;
  padding: 10px 15px;
  color: white;
  cursor: pointer;
}

@media (max-width: 800px) {

  .cs-coin-packages {
    grid-template-columns:
      repeat(3, minmax(0, 1fr));
  }

}

@media (max-width: 540px) {

  .cs-coin-store {
    padding: 12px;
    border-radius: 12px;
  }

  .cs-coin-header {
    gap: 10px;
  }

  .cs-coin-logo {
    width: 45px;
    height: 45px;
  }

  .cs-coin-wallet {
    padding: 16px;
    gap: 12px;
  }

  .cs-coin-wallet-icon {
    font-size: 35px;
  }

  .cs-coin-wallet h2 {
    font-size: 28px;
  }

  .cs-coin-packages {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
    gap: 9px;
  }

  .cs-coin-package {
    min-height: 165px;
  }

  .cs-coin-announcement {
    padding: 15px;
    gap: 10px;
  }

  .cs-coin-summary {
    padding: 16px;
  }

  .cs-coin-total strong {
    font-size: 22px;
  }

}

@media (prefers-reduced-motion: reduce) {

  .cs-coin-store * {
    animation: none !important;
    transition: none !important;
  }

}

`;
