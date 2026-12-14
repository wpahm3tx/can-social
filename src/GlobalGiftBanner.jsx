
import React, {
  useState,
  useEffect,
} from "react";

// =====================================
// GLOBAL HEDIYE AYARLARI
// =====================================

const MIN_GLOBAL_COINS = 500;

const REFRESH_INTERVAL = 15000;

const MAX_EVENT_AGE = 120000;

const MAX_QUEUE_SIZE = 30;

const numberTR = (value) =>
  Number(value).toLocaleString("tr-TR");

// =====================================
// HEDIYE RENKLERI
// =====================================

function getGiftTheme(coins) {
  if (coins >= 1000000) {
    return {
      color: "#ffdf75",
      glow: "#ffb300",
      background:
        "linear-gradient(120deg, #342000, #16101f, #392000)",
      label: "INFINITY GLOBAL",
    };
  }

  if (coins >= 300000) {
    return {
      color: "#ff6868",
      glow: "#ff2222",
      background:
        "linear-gradient(120deg, #420808, #180c14, #350909)",
      label: "LEGENDARY GLOBAL",
    };
  }

  if (coins >= 50000) {
    return {
      color: "#c084fc",
      glow: "#9333ea",
      background:
        "linear-gradient(120deg, #241044, #100e24, #301052)",
      label: "UNIVERSE GLOBAL",
    };
  }

  if (coins >= 25000) {
    return {
      color: "#ffb454",
      glow: "#ff7700",
      background:
        "linear-gradient(120deg, #39210c, #151014, #39210c)",
      label: "PREMIUM GLOBAL",
    };
  }

  if (coins >= 10000) {
    return {
      color: "#78dcff",
      glow: "#00aaff",
      background:
        "linear-gradient(120deg, #092b40, #10101f, #09283b)",
      label: "SUPER GLOBAL",
    };
  }

  return {
    color: "#ffd54a",
    glow: "#d4af37",
    background:
      "linear-gradient(120deg, #38270d, #181318, #33230c)",
    label: "GLOBAL HEDİYE",
  };
}

// =====================================
// HEDIYE GOSTERIM SURESI
// =====================================

function getDuration(gift) {
  const seconds =
    Number(gift.animation_seconds) || 6;

  return Math.min(
    30,
    Math.max(4, seconds)
  ) * 1000;
}

// =====================================
// GLOBAL HEDIYE VERISINI DOGRULA
// =====================================

function normalizeGift(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  const coins = Number(item.coins);

  const createdAt = Date.parse(
    item.created_at
  );

  if (
    typeof item.id !== "string" ||
    typeof item.live_id !== "string" ||
    item.global_announcement !== true ||
    item.test_only !== true ||
    !Number.isSafeInteger(coins) ||
    coins < MIN_GLOBAL_COINS ||
    coins > 1000000 ||
    !Number.isFinite(createdAt)
  ) {
    return null;
  }

  const age = Date.now() - createdAt;

  if (
    age > MAX_EVENT_AGE ||
    age < -10000
  ) {
    return null;
  }

  return {
    id: item.id,

    live_id: item.live_id,

    receiver_id: item.receiver_id,

    receiver_username:
      item.receiver_username ||
      "Yayıncı",

    sender_username:
      item.sender_username ||
      "Bir izleyici",

    gift_name:
      item.gift_name ||
      "Global Hediye",

    gift_emoji:
      item.gift_emoji ||
      "🎁",

    coins,

    animation_seconds:
      item.animation_seconds,

    created_at: item.created_at,

    createdTime: createdAt,

    test_only: true,
  };
}

// =====================================
// ANA GLOBAL HEDIYE BILESENI
// =====================================

export default function GlobalGiftBanner({
  db,
  user,
  onOpenLive,
  enabled = true,
}) {
  if (
    !db ||
    !user?.id ||
    !enabled
  ) {
    return null;
  }

  return (
    <GlobalGiftContent
      key={user.id}
      db={db}
      onOpenLive={onOpenLive}
    />
  );
}

function GlobalGiftContent({
  db,
  onOpenLive,
}) {
  const [queue, setQueue] = useState([]);

  const currentGift = queue[0] || null;

  const currentId = currentGift?.id;

  const duration = currentGift
    ? getDuration(currentGift)
    : 6000;

  // =====================================
  // GLOBAL HEDIYELERI SUPABASE'DEN AL
  // =====================================

  useEffect(() => {
    let cancelled = false;

    let inFlight = false;

    // Ayni hediyenin tekrar
    // gosterilmesini engeller.

    const seenGifts = new Map();

    setQueue([]);

    async function loadGlobalGifts() {
      if (
        cancelled ||
        inFlight ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      inFlight = true;

      try {
        const { data, error } = await db.rpc(
          "social_v8_gift_feed",
          {
            p_live: null,
          }
        );

        if (
          cancelled ||
          document.visibilityState !== "visible"
        ) {
          return;
        }

        if (error) throw error;

        if (!Array.isArray(data)) {
          throw new Error(
            "Geçersiz hediye verisi."
          );
        }

        const now = Date.now();

        // Eski hediye kimliklerini temizle.

        for (const [id, time] of seenGifts) {
          if (
            now - time >
            MAX_EVENT_AGE + 60000
          ) {
            seenGifts.delete(id);
          }
        }

        const gifts = data
          .map(normalizeGift)
          .filter(Boolean)
          .sort(
            (a, b) =>
              a.createdTime - b.createdTime
          );

        const visibleGifts = new Map(
          gifts.map((gift) => [
            gift.id,
            gift,
          ])
        );

        const newGifts = [];

        for (const gift of gifts) {
          if (seenGifts.has(gift.id)) {
            continue;
          }

          seenGifts.set(
            gift.id,
            now
          );

          newGifts.push(gift);
        }

        setQueue((current) => {

          // Artik gorunmesine izin verilmeyen
          // veya suresi dolan kayitlari kaldir.

          const validQueue = current
            .filter((gift) => (
              visibleGifts.has(gift.id) &&
              now - gift.createdTime <=
                MAX_EVENT_AGE
            ))
            .map((gift) =>
              visibleGifts.get(gift.id)
            );

          const currentIds = new Set(
            validQueue.map((gift) => gift.id)
          );

          const additions = newGifts.filter(
            (gift) => !currentIds.has(gift.id)
          );

          return [
            ...validQueue,
            ...additions,
          ].slice(0, MAX_QUEUE_SIZE);
        });

      } catch (err) {
        if (!cancelled) {
          console.error(
            "CAN SOCIAL Global Gifts:",
            err
          );

          // Guncel gorunurluk dogrulanamazsa
          // eski duyurulari gosterme.

          setQueue([]);
        }

      } finally {
        inFlight = false;
      }
    }

    // Ilk yukleme

    loadGlobalGifts();

    // 15 saniyede bir global hediye kontrolu

    const timer = window.setInterval(
      loadGlobalGifts,
      REFRESH_INTERVAL
    );

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        loadGlobalGifts();
      } else {
        setQueue([]);
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      cancelled = true;

      window.clearInterval(timer);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      seenGifts.clear();
    };

  }, [db]);

  // =====================================
  // SIRADAKI HEDIYEYE GEC
  // =====================================

  useEffect(() => {
    if (!currentId) return;

    const timeout = window.setTimeout(() => {

      setQueue((current) =>
        current.filter(
          (gift) =>
            gift.id !== currentId &&
            Date.now() - gift.createdTime <=
              MAX_EVENT_AGE
        )
      );

    }, duration);

    return () => {
      window.clearTimeout(timeout);
    };

  }, [currentId, duration]);

  // =====================================
  // BILDIRIMI KAPAT
  // =====================================

  function dismissGift() {
    setQueue((current) =>
      current.filter(
        (gift) =>
          gift.id !== currentId &&
          Date.now() - gift.createdTime <=
            MAX_EVENT_AGE
      )
    );
  }

  // =====================================
  // CANLI YAYINA GEC
  // =====================================

  function openLive() {
    if (
      !currentGift?.live_id ||
      typeof onOpenLive !== "function"
    ) {
      return;
    }

    try {
      onOpenLive(currentGift.live_id);

      dismissGift();

    } catch (err) {
      console.error(
        "Canlı yayın açılamadı:",
        err
      );
    }
  }

  // =====================================
  // HEDIYE YOKSA EKRANDA YER KAPLAMA
  // =====================================

  if (!currentGift) {
    return null;
  }

  const theme = getGiftTheme(
    currentGift.coins
  );

  const senderName =
    currentGift.sender_username ===
      "Bir izleyici"
      ? "Bir izleyici"
      : "@" +
        String(currentGift.sender_username)
          .replace(/^@/, "");

  const receiverName =
    "@" +
    String(currentGift.receiver_username)
      .replace(/^@/, "");

  const canOpenLive =
    typeof onOpenLive === "function";

  // =====================================
  // GLOBAL HEDIYE DUYURU ARAYUZU
  // =====================================

  return (
    <div className="csg-global-root">

      <style>{globalGiftCSS}</style>

      <section
        key={currentGift.id}
        className="csg-global-banner"
        style={{
          "--gift-color": theme.color,
          "--gift-glow": theme.glow,
          "--gift-duration":
            duration + "ms",

          background: theme.background,
        }}
        aria-label="Global hediye duyurusu"
      >

        {/* ARKA PLAN ISILTILARI */}

        <div
          className="csg-global-shine"
          aria-hidden="true"
        />

        <div
          className="csg-global-particles"
          aria-hidden="true"
        >

          {Array.from(
            { length: 12 },
            (_, index) => (
              <span
                key={index}
                style={{
                  left:
                    ((index * 29) % 100) + "%",

                  animationDelay:
                    (index * 0.17) + "s",

                  animationDuration:
                    (2 + index % 3) + "s",
                }}
              />
            )
          )}

        </div>

        {/* UST BOLUM */}

        <header className="csg-global-header">

          <div className="csg-global-title">
            🌐 {theme.label}
          </div>

          <span className="csg-global-test">
            TEST
          </span>

          <span className="csg-global-live">

            <span />

            CANLI

          </span>

          <button
            type="button"
            className="csg-global-close"
            aria-label="Hediye duyurusunu kapat"
            onClick={dismissGift}
          >
            ×
          </button>

        </header>

        {/* HEDIYE BOLUMU */}

        <div
          className="csg-global-content"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >

          <div
            className="csg-global-gift-icon"
            aria-hidden="true"
          >

            <span>
              {currentGift.gift_emoji}
            </span>

          </div>

          <div className="csg-global-info">

            <h2>
              {currentGift.gift_name.toUpperCase()}
            </h2>

            <p>

              <strong>
                {senderName}
              </strong>

              {" kullanıcısı, "}

              <strong>
                {receiverName}
              </strong>

              {" hesabına hediye gönderdi!"}

            </p>

            <div className="csg-global-coins">

              🪙 {numberTR(currentGift.coins)}

              <small>JETON</small>

            </div>

          </div>

        </div>

        {/* CANLI YAYIN BUTONU */}

        {canOpenLive && (
          <button
            type="button"
            className="csg-global-watch"
            onClick={openLive}
          >
            🔴 CANLI YAYINA GİT
          </button>
        )}

        {/* SIRADAKI HEDIYELER */}

        <div className="csg-global-bottom">

          <span>
            CAN SOCIAL GLOBAL GIFTS
          </span>

          {queue.length > 1 && (
            <span>
              +{queue.length - 1}
              {" "}bekleyen duyuru
            </span>
          )}

        </div>

        {/* GERI SAYIM CUBUGU */}

        <div
          className="csg-global-progress"
          aria-hidden="true"
        >

          <div />

        </div>

      </section>

    </div>
  );
}

// =====================================
// PREMIUM GLOBAL HEDIYE ANIMASYONLARI
// =====================================

const globalGiftCSS = `

.csg-global-root,
.csg-global-root * {
  box-sizing: border-box;
}

.csg-global-root {
  position: fixed;

  top: var(
    --can-social-gift-top,
    calc(75px + env(safe-area-inset-top, 0px))
  );

  left: 50%;

  transform: translateX(-50%);

  width: min(640px, calc(100% - 24px));

  z-index: 1500;

  pointer-events: none;

  font-family: Arial, sans-serif;
}

.csg-global-banner {
  position: relative;

  overflow: hidden;

  isolation: isolate;

  width: 100%;

  border: 2px solid var(--gift-color);

  border-radius: 20px;

  padding: 17px;

  color: #ffffff;

  pointer-events: auto;

  box-shadow:
    0 0 20px var(--gift-glow),
    0 15px 40px #00000099;

  animation:
    csgGlobalEnter .5s ease-out both;
}

/* DUYURU EKRANA GIRIS */

@keyframes csgGlobalEnter {
  from {
    opacity: 0;

    transform:
      translateY(-30px) scale(.88);
  }

  to {
    opacity: 1;

    transform:
      translateY(0) scale(1);
  }
}

/* ARKA PLAN PARLAMA */

.csg-global-shine {
  position: absolute;

  top: 0;
  bottom: 0;
  left: -100%;

  width: 55%;

  transform: skewX(-20deg);

  background: linear-gradient(
    90deg,
    transparent,
    #ffffff22,
    transparent
  );

  z-index: -1;

  pointer-events: none;

  animation:
    csgGlobalShine 3s linear infinite;
}

@keyframes csgGlobalShine {
  from {
    left: -100%;
  }

  to {
    left: 150%;
  }
}

/* HEDIYE PARCACIKLARI */

.csg-global-particles {
  position: absolute;

  inset: 0;

  z-index: -1;

  overflow: hidden;

  pointer-events: none;
}

.csg-global-particles span {
  position: absolute;

  bottom: -10px;

  width: 5px;
  height: 5px;

  border-radius: 50%;

  background: var(--gift-color);

  box-shadow:
    0 0 12px var(--gift-glow);

  animation:
    csgGlobalParticle 3s linear infinite;
}

@keyframes csgGlobalParticle {
  0% {
    transform: translateY(0);

    opacity: 0;
  }

  25% {
    opacity: .85;
  }

  100% {
    transform: translateY(-260px);

    opacity: 0;
  }
}

/* UST BOLUM */

.csg-global-header {
  display: flex;

  align-items: center;

  flex-wrap: wrap;

  gap: 8px;

  margin-bottom: 17px;
}

.csg-global-title {
  flex: 1;

  font-size: 11px;

  font-weight: 900;

  color: var(--gift-color);

  letter-spacing: 1px;
}

.csg-global-test {
  padding: 4px 6px;

  border: 1px solid #ffffff44;

  border-radius: 5px;

  font-size: 9px;

  color: #dddddd;

  font-weight: bold;
}

.csg-global-live {
  display: flex;

  align-items: center;

  gap: 5px;

  background: #b00000;

  border-radius: 6px;

  padding: 6px 8px;

  color: #ffffff;

  font-size: 10px;

  font-weight: bold;
}

.csg-global-live > span {
  width: 7px;
  height: 7px;

  border-radius: 50%;

  background: white;

  animation:
    csgGlobalLive 1.3s ease infinite;
}

@keyframes csgGlobalLive {
  50% {
    opacity: .45;
  }
}

.csg-global-close {
  width: 29px;
  height: 29px;

  padding: 0;

  border-radius: 8px;

  border: 1px solid #ffffff33;

  background: #00000044;

  color: white;

  font-size: 23px;

  cursor: pointer;
}

/* ANA HEDIYE BOLUMU */

.csg-global-content {
  display: flex;

  align-items: center;

  gap: 20px;

  margin-bottom: 17px;
}

.csg-global-gift-icon {
  width: 92px;
  height: 92px;

  flex-shrink: 0;

  border-radius: 50%;

  border: 2px solid var(--gift-color);

  background: #00000033;

  display: grid;

  place-items: center;

  box-shadow:
    0 0 18px var(--gift-glow);

  animation:
    csgGlobalGlow 2s ease-in-out infinite;
}

.csg-global-gift-icon > span {
  display: block;

  font-size: 50px;

  animation:
    csgGlobalFloat 2s ease-in-out infinite;
}

@keyframes csgGlobalFloat {
  0%,
  100% {
    transform:
      translateY(0) rotate(-5deg);
  }

  50% {
    transform:
      translateY(-7px) rotate(5deg);
  }
}

@keyframes csgGlobalGlow {
  0%,
  100% {
    box-shadow:
      0 0 13px var(--gift-glow);
  }

  50% {
    box-shadow:
      0 0 28px var(--gift-glow);
  }
}

.csg-global-info {
  flex: 1;

  min-width: 0;
}

.csg-global-info h2 {
  margin: 0 0 8px;

  color: var(--gift-color);

  font-size: clamp(17px, 4vw, 25px);

  font-weight: 900;

  text-shadow:
    0 0 15px var(--gift-glow);

  overflow-wrap: anywhere;
}

.csg-global-info p {
  margin: 8px 0;

  color: #eeeeee;

  font-size: 12px;

  line-height: 1.6;

  overflow-wrap: anywhere;
}

.csg-global-info p strong {
  color: var(--gift-color);
}

.csg-global-coins {
  display: flex;

  align-items: baseline;

  flex-wrap: wrap;

  gap: 6px;

  color: var(--gift-color);

  font-size: clamp(18px, 4vw, 27px);

  font-weight: 900;

  overflow-wrap: anywhere;
}

.csg-global-coins small {
  font-size: 10px;

  letter-spacing: 1px;
}

/* CANLI YAYINA GIT */

.csg-global-watch {
  display: block;

  width: 100%;

  min-height: 42px;

  border: 1px solid var(--gift-color);

  border-radius: 10px;

  background: linear-gradient(
    135deg,
    #c71919,
    #800000
  );

  color: #ffffff;

  font-size: 12px;

  font-weight: 900;

  cursor: pointer;

  transition: filter .2s;
}

.csg-global-watch:hover {
  filter: brightness(1.2);
}

.csg-global-watch:focus-visible,
.csg-global-close:focus-visible {
  outline: 2px solid #ffffff;

  outline-offset: 3px;
}

/* ALT BOLUM */

.csg-global-bottom {
  display: flex;

  align-items: center;

  justify-content: space-between;

  flex-wrap: wrap;

  gap: 6px;

  margin-top: 12px;

  font-size: 9px;

  color: #cccccc;

  letter-spacing: .5px;
}

/* HEDIYE SURE CUBUGU */

.csg-global-progress {
  width: 100%;

  height: 4px;

  border-radius: 10px;

  overflow: hidden;

  background: #ffffff22;

  margin-top: 10px;
}

.csg-global-progress > div {
  width: 100%;

  height: 100%;

  background: var(--gift-color);

  box-shadow:
    0 0 10px var(--gift-glow);

  transform-origin: left;

  animation:
    csgGlobalCountdown
    var(--gift-duration)
    linear forwards;
}

@keyframes csgGlobalCountdown {
  from {
    transform: scaleX(1);
  }

  to {
    transform: scaleX(0);
  }
}

/* MOBIL UYUMLULUK */

@media (max-width: 540px) {

  .csg-global-root {
    width: calc(100% - 16px);
  }

  .csg-global-banner {
    padding: 12px;

    border-radius: 14px;
  }

  .csg-global-header {
    gap: 6px;

    margin-bottom: 12px;
  }

  .csg-global-title {
    font-size: 9px;
  }

  .csg-global-content {
    gap: 12px;
  }

  .csg-global-gift-icon {
    width: 64px;

    height: 64px;
  }

  .csg-global-gift-icon > span {
    font-size: 35px;
  }

  .csg-global-info p {
    font-size: 11px;
  }

  .csg-global-coins {
    font-size: 19px;
  }

}

/* HAREKET HASSASIYETI */

@media (prefers-reduced-motion: reduce) {

  .csg-global-root * {
    animation: none !important;

    transition: none !important;
  }

  .csg-global-particles,
  .csg-global-shine,
  .csg-global-progress {
    display: none;
  }

}

`;
