
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

import GiftSystem, {
  LiveGiftEffects,
} from "./GiftSystem";

import CoinStore from "./CoinStore";
import AgencyBadge from "./AgencyBadge";

const numberTR = (value) =>
  Number(value).toLocaleString("tr-TR");

// =====================================
// HEDIYE PANELI HATA KORUMASI
// =====================================

class LiveV8Boundary extends React.Component {
  constructor(props) {
    super(props);

    this.state = {
      failed: false,
    };
  }

  static getDerivedStateFromError() {
    return {
      failed: true,
    };
  }

  componentDidCatch(error) {
    console.error("CAN SOCIAL LIVE V8:", error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          style={{
            padding: 15,
            border: "1px solid #922727",
            borderRadius: 12,
            background: "#391414",
            color: "#ffb5b5",
          }}
        >
          <p>
            Hediye paneli şu anda kullanılamıyor.
          </p>

          <button
            type="button"
            onClick={() =>
              this.setState({ failed: false })
            }
          >
            Tekrar Dene
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// =====================================
// ANA V8 CANLI YAYIN BILESENI
// =====================================

export default function LiveV8Panel({
  db,
  user,
  live,
  logo,
  disabled = false,
}) {
  if (
    !db ||
    !user?.id ||
    !live?.id ||
    !live?.user_id
  ) {
    return null;
  }

  return (
    <LiveV8Boundary
      key={user.id + ":" + live.id}
    >
      <LiveV8Content
        db={db}
        user={user}
        live={live}
        logo={logo}
        disabled={disabled}
      />
    </LiveV8Boundary>
  );
}

function LiveV8Content({
  db,
  user,
  live,
  logo,
  disabled,
}) {
  const [panel, setPanel] =
    useState("closed");

  const [balance, setBalance] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [balanceError, setBalanceError] =
    useState("");

  const mounted = useRef(false);

  const requestVersion = useRef(0);

  const isHost =
    live.user_id === user.id;

  // =====================================
  // JETON BAKIYESINI AL
  // =====================================

  const loadBalance = useCallback(async () => {
    const version = ++requestVersion.current;

    setLoading(true);
    setBalanceError("");

    try {
      const { data, error } = await db.rpc(
        "social_v8_test_wallet_summary"
      );

      if (
        !mounted.current ||
        version !== requestVersion.current
      ) {
        return;
      }

      if (error) throw error;

      const coins = Number(data?.test_coins);

      if (
        data?.test_mode !== true ||
        !Number.isSafeInteger(coins) ||
        coins < 0
      ) {
        throw new Error(
          "Test jeton bakiyesi doğrulanamadı."
        );
      }

      setBalance(coins);

    } catch (err) {
      if (
        !mounted.current ||
        version !== requestVersion.current
      ) {
        return;
      }

      console.error(
        "Live V8 wallet:",
        err
      );

      setBalance(null);

      setBalanceError(
        "Jeton bakiyesi alınamadı."
      );

    } finally {
      if (
        mounted.current &&
        version === requestVersion.current
      ) {
        setLoading(false);
      }
    }

  }, [db]);

  // =====================================
  // OTOMATIK BAKIYE YENILEME
  // =====================================

  useEffect(() => {
    mounted.current = true;

    loadBalance();

    const timer = window.setInterval(() => {

      if (
        document.visibilityState === "visible"
      ) {
        loadBalance();
      }

    }, 30000);

    return () => {
      mounted.current = false;

      requestVersion.current++;

      window.clearInterval(timer);
    };

  }, [loadBalance]);

  // =====================================
  // PANEL KONTROLLERI
  // =====================================

  function openGifts() {
    if (disabled) return;

    setPanel((current) =>
      current === "gifts"
        ? "closed"
        : "gifts"
    );

    loadBalance();
  }

  function openStore() {
    if (disabled) return;

    setPanel("store");
  }

  function closeStore() {
    setPanel("gifts");

    loadBalance();
  }

  function closePanel() {
    setPanel("closed");

    loadBalance();
  }

  function handleGiftSent() {
    loadBalance();
  }

  // =====================================
  // CAN SOCIAL LIVE V8 ARAYUZU
  // =====================================

  return (
    <section className="lv8-root">

      <style>{liveV8CSS}</style>

      {/* HEDIYE ANIMASYONU
          PANEL KAPALIYKEN DE CALISIR */}

      <LiveV8Boundary>

        <LiveGiftEffects
          db={db}
          user={user}
          liveId={live.id}
          includeGlobal={false}
        />

      </LiveV8Boundary>

      {/* YAYINCI AJANS ROZETI */}

      <div className="lv8-agency">

        <AgencyBadge
          db={db}
          userId={live.user_id}
          viewerId={user.id}
          compact={false}
          showLogo={true}
        />

      </div>

      {/* HEDIYE KONTROL MERKEZI */}

      <div className="lv8-toolbar">

        <div className="lv8-balance">

          <div className="lv8-coin">
            🪙
          </div>

          <div>

            <span>
              TEST JETON BAKİYEN
            </span>

            <strong>
              {balance === null
                ? loading
                  ? "..."
                  : "—"
                : numberTR(balance)}
            </strong>

          </div>

        </div>

        <button
          type="button"
          className="lv8-refresh"
          disabled={loading}
          onClick={loadBalance}
          aria-label="Jeton bakiyesini yenile"
        >
          ↻
        </button>

        <button
          type="button"
          className={
            "lv8-gift-button" +
            (panel === "gifts" ? " active" : "")
          }
          disabled={disabled}
          aria-expanded={panel === "gifts"}
          onClick={openGifts}
        >
          {isHost
            ? "⚙️ HEDİYE AYARLARI"
            : "🎁 HEDİYE GÖNDER"}
        </button>

        <button
          type="button"
          className="lv8-store-button"
          disabled={disabled}
          aria-expanded={panel === "store"}
          onClick={openStore}
        >
          🪙 JETON MAĞAZASI
        </button>

      </div>

      {balanceError && (
        <p
          className="lv8-error"
          role="status"
        >
          {balanceError}
        </p>
      )}

      <div className="lv8-test">
        TEST MODU · GERÇEK ÖDEMELER KAPALI
      </div>

      {/* HEDIYE PANELI

          Bilesen yayinda kalmaya devam eder.
          Panel kapaninca animasyonlar durmaz.

          showEffects false:
          Ayni animasyonun iki kez
          calismasini engeller.
      */}

      <div
        style={{
          display:
            panel === "gifts"
              ? "block"
              : "none",
        }}
      >

        <LiveV8Boundary>

          <GiftSystem
            db={db}
            user={user}
            live={live}
            liveId={live.id}
            hostId={live.user_id}
            isHost={isHost}
            logo={logo}
            onClose={closePanel}
            onOpenStore={openStore}
            onGiftSent={handleGiftSent}
            showEffects={false}
          />

        </LiveV8Boundary>

      </div>

      {/* JETON MAGAZASI

          CANLI YAYIN BAGLANTISI KAPATILMAZ.
      */}

      {panel === "store" && (
        <div className="lv8-panel">

          <LiveV8Boundary>

            <CoinStore
              db={db}
              user={user}
              logo={logo}
              onClose={closeStore}
            />

          </LiveV8Boundary>

        </div>
      )}

      {panel !== "closed" && (
        <button
          type="button"
          className="lv8-close"
          onClick={closePanel}
        >
          PANELİ GİZLE
        </button>
      )}

    </section>
  );
}

// =====================================
// CAN SOCIAL LIVE V8 CSS
// =====================================

const liveV8CSS = `

.lv8-root,
.lv8-root * {
  box-sizing: border-box;
}

.lv8-root {
  width: 100%;
  min-width: 0;
  margin: 14px 0;
  padding: 12px;
  background: #101015;
  border: 1px solid #38383f;
  border-radius: 15px;
  color: #ffffff;
  font-family: Arial, sans-serif;
}

.lv8-root button {
  font-family: inherit;
  cursor: pointer;
}

.lv8-root button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.lv8-root button:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

.lv8-agency {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

.lv8-agency:empty {
  display: none;
}

.lv8-agency:not(:empty) {
  margin-bottom: 12px;
}

.lv8-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.lv8-balance {
  display: flex;
  flex: 1;
  min-width: 130px;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid #806222;
  background: linear-gradient(
    135deg,
    #30230d,
    #17171d
  );
}

.lv8-coin {
  font-size: 32px;
}

.lv8-balance span {
  display: block;
  font-size: 9px;
  color: #cccccc;
}

.lv8-balance strong {
  display: block;
  margin-top: 5px;
  font-size: 23px;
  font-weight: 900;
  color: #ffd54a;
  overflow-wrap: anywhere;
}

.lv8-refresh {
  min-width: 42px;
  min-height: 44px;
  padding: 9px;
  border-radius: 10px;
  background: #24242b;
  border: 1px solid #44444d;
  color: #ffd54a;
  font-size: 21px;
}

.lv8-gift-button,
.lv8-store-button {
  min-height: 44px;
  padding: 13px 15px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 900;
}

.lv8-gift-button {
  background: linear-gradient(
    135deg,
    #e52323,
    #900000
  );
  color: white;
  border: 1px solid #ff4444;
  box-shadow: 0 0 12px #ff222244;
}

.lv8-gift-button.active {
  border-color: #ffd54a;
}

.lv8-store-button {
  background: #30230d;
  color: #ffd54a;
  border: 1px solid #98772b;
}

.lv8-test {
  margin-top: 12px;
  margin-bottom: 12px;
  color: #bca96f;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: .7px;
  text-align: center;
}

.lv8-panel {
  width: 100%;
  min-width: 0;
  margin-top: 14px;
}

.lv8-close {
  width: 100%;
  min-height: 44px;
  margin-top: 12px;
  padding: 12px;
  border-radius: 10px;
  background: #24242b;
  color: #dddddd;
  border: 1px solid #44444d;
  font-size: 11px;
  font-weight: 800;
}

.lv8-error {
  padding: 10px;
  color: #ffb5b5;
  background: #391414;
  border-radius: 9px;
  font-size: 12px;
}

@media (max-width: 650px) {

  .lv8-root {
    padding: 9px;
  }

  .lv8-toolbar {
    gap: 8px;
  }

  .lv8-balance {
    flex-basis: calc(100% - 55px);
  }

  .lv8-gift-button,
  .lv8-store-button {
    flex: 1;
    padding: 12px 8px;
    font-size: 10px;
  }

}

@media (prefers-reduced-motion: reduce) {

  .lv8-root * {
    animation: none !important;
    transition: none !important;
  }

}

`;
