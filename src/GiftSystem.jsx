
import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";

const GLOBAL_MIN = 500;
const MAX_GIFT = 1000000;
const FEED_INTERVAL = 5000;
const MAX_EVENT_AGE = 120000;
const MAX_QUEUE = 20;

const numberTR = (value) =>
  Number(value ?? 0).toLocaleString("tr-TR");

const moneyTR = (value) =>
  Number(value ?? 0).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " TL";

// =====================================
// HEDIYE ANIMASYON TEMALARI
// =====================================

function giftTheme(coins,name="") {
  const special={"V9 Kızıl Ay":["#ffc075","#ff4433","moon"],"V9 Kutup Yıldızı":["#d4f6ff","#45aaff","star"],"V9 Kozmik Kurt":["#b4a7ff","#7655ff","wolf"],"V9 Anka":["#ffd28b","#ff5a16","phoenix"]}[name];
  if(special)return {color:special[0],glow:special[1],effect:special[2],title:name};

  if (coins >= 1000000) {
    return {
      color: "#ffe28a",
      glow: "#ffb300",
      effect: "infinity",
      title: "CAN INFINITY",
    };
  }

  if (coins >= 300000) {
    return {
      color: "#ff6666",
      glow: "#ff2222",
      effect: "dragon",
      title: "LEGENDARY GIFT",
    };
  }

  if (coins >= 50000) {
    return {
      color: "#c084fc",
      glow: "#9333ea",
      effect: "universe",
      title: "UNIVERSE GIFT",
    };
  }

  if (coins >= 25000) {
    return {
      color: "#ffbf65",
      glow: "#ff8800",
      effect: "premium",
      title: "PREMIUM GIFT",
    };
  }

  if (coins >= 10000) {
    return {
      color: "#7edcff",
      glow: "#009dff",
      effect: "rocket",
      title: "SUPER GIFT",
    };
  }

  if (coins >= 500) {
    return {
      color: "#ffd54a",
      glow: "#d4af37",
      effect: "crown",
      title: "GLOBAL GIFT",
    };
  }

  return {
    color: "#ff92c4",
    glow: "#ff3388",
    effect: "normal",
    title: "CAN SOCIAL GIFT",
  };
}

// =====================================
// ANIMASYON SURESI
// =====================================

function giftDuration(item) {
  const seconds =
    Number(item.animation_seconds) || 3;

  return Math.max(
    2,
    Math.min(30, seconds)
  ) * 1000;
}

// =====================================
// BEKLEYEN HEDIYE ISLEMINI SAKLA
// =====================================

function readPending(key) {
  try {
    const raw = localStorage.getItem(key);

    if (!raw) return null;

    const item = JSON.parse(raw);

    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (
      !uuid.test(item.requestId || "") ||
      !uuid.test(item.giftId || "") ||
      !uuid.test(item.liveId || "") ||
      !Number.isSafeInteger(item.coins) ||
      item.coins < 1 ||
      item.coins > MAX_GIFT
    ) {
      return null;
    }

    return item;

  } catch {
    return null;
  }
}

// =====================================
// CANLI YAYIN HEDIYE ANIMASYONLARI
// AYRI BILESEN OLARAK DA KULLANILABILIR
// =====================================

export function LiveGiftEffects({
  db,
  user,
  liveId,
  enabled = true,
  includeGlobal = true,
}) {
  if (
    !db ||
    !user?.id ||
    !liveId ||
    !enabled
  ) {
    return null;
  }

  return (
    <GiftEffectsContent
      key={user.id + ":" + liveId}
      db={db}
      liveId={liveId}
      includeGlobal={includeGlobal}
    />
  );
}

function GiftEffectsContent({
  db,
  liveId,
  includeGlobal,
}) {
  const [queue, setQueue] = useState([]);

  const current = queue[0] || null;

  const currentId = current?.id;

  const duration = current
    ? giftDuration(current)
    : 3000;

  // =====================================
  // CANLI YAYINA GELEN HEDIYELERI AL
  // =====================================

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    const seen = new Map();

    // Eski hediyelerin yayin ekranina
    // girildiginde yeniden oynatilmasini azalt.

    const startTime = Date.now() - 10000;

    setQueue([]);

    async function loadGiftFeed() {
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
            p_live: liveId,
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
            "Geçersiz hediye akışı."
          );
        }

        const now = Date.now();

        for (const [id, time] of seen) {
          if (now - time > 180000) {
            seen.delete(id);
          }
        }

        const visible = data
          .filter((item) => {
            const coins = Number(item.coins);
            const time = Date.parse(
              item.created_at
            );

            return (
              typeof item.id === "string" &&
              item.live_id === liveId &&
              item.test_only === true &&
              Number.isSafeInteger(coins) &&
              coins >= 1 &&
              coins <= MAX_GIFT &&
              Number.isFinite(time) &&
              now - time <= MAX_EVENT_AGE &&
              time <= now + 10000 &&
              (
                includeGlobal ||
                item.global_announcement !== true
              )
            );
          })
          .sort(
            (a, b) =>
              Date.parse(a.created_at) -
              Date.parse(b.created_at)
          );

        const visibleMap = new Map(
          visible.map((item) => [
            item.id,
            item,
          ])
        );

        const additions = [];

        for (const item of visible) {
          if (
            seen.has(item.id) ||
            Date.parse(item.created_at) < startTime
          ) {
            continue;
          }

          seen.set(item.id, now);
          additions.push(item);
        }

        setQueue((oldQueue) => {

          const validQueue = oldQueue
            .filter((item) =>
              visibleMap.has(item.id)
            )
            .map((item) =>
              visibleMap.get(item.id)
            );

          const existingIds = new Set(
            validQueue.map((item) => item.id)
          );

          return [
            ...validQueue,

            ...additions.filter(
              (item) =>
                !existingIds.has(item.id)
            ),
          ].slice(0, MAX_QUEUE);
        });

      } catch (err) {
        if (!cancelled) {
          console.error(
            "Live gift feed:",
            err
          );

          setQueue([]);
        }

      } finally {
        inFlight = false;
      }
    }

    loadGiftFeed();

    const timer = window.setInterval(
      loadGiftFeed,
      FEED_INTERVAL
    );

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        loadGiftFeed();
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

      seen.clear();
    };

  }, [db, liveId, includeGlobal]);

  // =====================================
  // SIRADAKI HEDIYEYE GEC
  // =====================================

  useEffect(() => {
    if (!currentId) return;

    const timer = window.setTimeout(() => {

      setQueue((items) =>
        items.filter(
          (item) =>
            item.id !== currentId &&
            Date.now() -
              Date.parse(item.created_at) <=
              MAX_EVENT_AGE
        )
      );

    }, duration);

    return () =>
      window.clearTimeout(timer);

  }, [currentId, duration]);

  if (!current) return null;

  const theme = giftTheme(
    Number(current.coins),current.gift_name
  );

  const sender =
    current.sender_username === "Bir izleyici" ||
    !current.sender_username
      ? "Bir izleyici"
      : "@" +
        String(current.sender_username)
          .replace(/^@/, "");

  const receiver =
    current.receiver_username
      ? "@" +
        String(current.receiver_username)
          .replace(/^@/, "")
      : "Yayıncı";

  function closeEffect() {
    setQueue((items) =>
      items.filter(
        (item) => item.id !== currentId
      )
    );
  }

  return (
    <div className="cg-effect-root">

      <style>{effectCSS}</style>

      <section
        key={current.id}
        className={
          "cg-effect-card cg-effect-" +
          theme.effect
        }
        style={{
          "--cg-color": theme.color,
          "--cg-glow": theme.glow,
          "--cg-duration": duration + "ms",
        }}
      >

        <div
          className="cg-effect-particles"
          aria-hidden="true"
        >

          {Array.from(
            { length: 16 },
            (_, index) => (
              <span
                key={index}
                style={{
                  left:
                    ((index * 23) % 100) + "%",

                  animationDelay:
                    index * 0.12 + "s",
                }}
              />
            )
          )}

        </div>

        <button
          type="button"
          className="cg-effect-close"
          onClick={closeEffect}
          aria-label="Hediye animasyonunu kapat"
        >
          ×
        </button>

        <div className="cg-effect-title">
          {theme.title}
        </div>

        <span className="cg-effect-test">
          TEST HEDİYESİ
        </span>

        <div
          className="cg-effect-symbol"
          aria-hidden="true"
        >
          {current.gift_emoji || "🎁"}
        </div>

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >

          <h2>
            {String(
              current.gift_name || "Hediye"
            ).toUpperCase()}
          </h2>

          <p>
            <strong>{sender}</strong>
            {" → "}
            <strong>{receiver}</strong>
          </p>

          <div className="cg-effect-value">
            {numberTR(current.coins)} 🪙
          </div>

        </div>

        {current.global_announcement === true &&
          Number(current.coins) >= GLOBAL_MIN && (
            <div className="cg-effect-global">
              🌐 GLOBAL HEDİYE
            </div>
          )}

        {queue.length > 1 && (
          <small>
            +{queue.length - 1} bekleyen hediye
          </small>
        )}

        <div className="cg-effect-progress">
          <div />
        </div>

      </section>

    </div>
  );
}

// =====================================
// ANA HEDIYE SISTEMI
// =====================================

export default function GiftSystem({
  db,
  user,
  live,
  liveId,
  hostId,
  isHost = false,
  logo,
  onClose,
  onOpenStore,
  onGiftSent,
  showEffects = true,
}) {
  const selectedLiveId =
    liveId || live?.id;

  const selectedHostId =
    hostId || live?.user_id;

  if (
    !db ||
    !user?.id ||
    !selectedLiveId
  ) {
    return null;
  }

  return (
    <GiftSystemContent
      key={user.id + ":" + selectedLiveId}
      db={db}
      user={user}
      liveId={selectedLiveId}
      isHost={
        isHost === true ||
        selectedHostId === user.id
      }
      logo={logo}
      onClose={onClose}
      onOpenStore={onOpenStore}
      onGiftSent={onGiftSent}
      showEffects={showEffects}
    />
  );
}

function GiftSystemContent({
  db,
  user,
  liveId,
  isHost,
  logo,
  onClose,
  onOpenStore,
  onGiftSent,
  showEffects,
}) {
  const storageKey =
    "can-social-v8-pending-gift:" +
    user.id + ":" + liveId;

  const [gifts, setGifts] = useState([]);

  const [wallet, setWallet] = useState(null);

  const [selected, setSelected] =
    useState(null);

  const [category, setCategory] =
    useState("all");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [loadError, setLoadError] =
    useState("");

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [hostStatus, setHostStatus] =
    useState(null);

  const [pending, setPending] =
    useState(() => readPending(storageKey));

  const lock = useRef(false);

  const versionRef = useRef(0);

  const mounted = useRef(false);

  // =====================================
  // HEDIYE KATALOGU VE JETON BAKIYESI
  // =====================================

  const loadGifts = useCallback(async () => {
    const version = ++versionRef.current;

    setLoading(true);
    setLoadError("");

    try {
      const [
        catalogResult,
        walletResult,
      ] = await Promise.all([

        db
          .from("social_v8_gift_catalog")
          .select(`
            id,
            name,
            emoji,
            points,
            active,
            sort_order,
            global_announcement,
            animation_seconds
          `)
          .eq("active", true)
          .order("sort_order", {
            ascending: true,
          }),

        db.rpc(
          "social_v8_test_wallet_summary"
        ),

      ]);

      if (
        !mounted.current ||
        version !== versionRef.current
      ) {
        return false;
      }

      if (catalogResult.error) {
        throw catalogResult.error;
      }

      if (walletResult.error) {
        throw walletResult.error;
      }

      if (
        walletResult.data?.test_mode !== true ||
        !Number.isSafeInteger(
          Number(walletResult.data.test_coins)
        ) ||
        Number(walletResult.data.test_coins) < 0
      ) {
        throw new Error(
          "Test cüzdanı doğrulanamadı."
        );
      }

      const catalog =
        (catalogResult.data || [])
          .filter((item) => {

            const coins =
              Number(item.points);

            return (
              item.active === true &&
              typeof item.id === "string" &&
              typeof item.name === "string" &&
              Number.isSafeInteger(coins) &&
              coins >= 1 &&
              coins <= MAX_GIFT
            );
          })
          .map((item) => ({
            ...item,
            coins: Number(item.points),
          }));

      setGifts(catalog);
      setWallet(walletResult.data);

      setSelected((current) => {

        if (
          catalog.some(
            (item) => item.id === current
          )
        ) {
          return current;
        }

        return catalog[0]?.id || null;
      });

      return true;

    } catch (err) {
      if (
        !mounted.current ||
        version !== versionRef.current
      ) {
        return false;
      }

      console.error(
        "CAN SOCIAL GiftSystem:",
        err
      );

      setWallet(null);
      setGifts([]);
      setSelected(null);

      setLoadError(
        "Hediye kataloğu veya jeton bakiyesi " +
        "yüklenemedi. Tekrar deneyin."
      );

      return false;

    } finally {
      if (
        mounted.current &&
        version === versionRef.current
      ) {
        setLoading(false);
      }
    }

  }, [db]);

  useEffect(() => {
    mounted.current = true;

    loadGifts();

    return () => {
      mounted.current = false;
      versionRef.current++;
    };

  }, [loadGifts]);

  // =====================================
  // SECILEN HEDIYE VE FILTRELER
  // =====================================

  const testCoins =
    Number(wallet?.test_coins || 0);

  const selectedGift = gifts.find(
    (item) => item.id === selected
  );

  const isGlobal = (item) =>
    item.global_announcement === true &&
    item.coins >= GLOBAL_MIN;

  const filteredGifts = gifts.filter(
    (item) => {
      if (category === "global") {
        return isGlobal(item);
      }

      if (category === "normal") {
        return !isGlobal(item);
      }

      return true;
    }
  );

  const canSend =
    !isHost &&
    Boolean(wallet) &&
    wallet.test_mode === true &&
    Boolean(selectedGift) &&
    testCoins >= (selectedGift?.coins || 0) &&
    !loading &&
    !busy &&
    !pending;

  function changeCategory(value) {
    setCategory(value);

    const filtered = gifts.filter(
      (item) =>
        value === "all" ||
        (
          value === "global"
            ? isGlobal(item)
            : !isGlobal(item)
        )
    );

    if (
      !filtered.some(
        (item) => item.id === selected
      )
    ) {
      setSelected(
        filtered[0]?.id || null
      );
    }
  }

  // =====================================
  // HEDIYE ISLEM KAYDINI DOGRULA
  // =====================================

  async function verifyGift(payload) {
    const { data, error } = await db
      .from("social_v8_coin_gift_events")
      .select(`
        id,
        gift_id,
        live_id,
        sender_id,
        coins,
        test_only
      `)
      .eq("sender_id", user.id)
      .eq("request_id", payload.requestId)
      .eq("test_only", true)
      .maybeSingle();

    if (error) {
      return {
        checked: false,
        event: null,
      };
    }

    if (!data) {
      return {
        checked: true,
        event: null,
      };
    }

    const valid =
      data.gift_id === payload.giftId &&
      data.live_id === payload.liveId &&
      data.sender_id === user.id &&
      data.test_only === true &&
      Number(data.coins) === payload.coins;

    if (!valid) {
      return {
        checked: false,
        event: null,
      };
    }

    return {
      checked: true,
      event: data,
    };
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
      console.error(
        "Gift storage cleanup:",
        err
      );
    }

    if (mounted.current) {
      setPending(null);
    }
  }

  // =====================================
  // HEDIYE GONDERME MOTORU
  // =====================================

  async function executeGift(payload) {
    if (
      lock.current ||
      isHost ||
      payload.liveId !== liveId
    ) {
      return;
    }

    lock.current = true;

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
          "Önce bekleyen hediye işlemini " +
          "doğrulayın."
        );

        return;
      }

      // Islem kimligi kaydedilemezse
      // jeton harcama istegi gonderilmez.

      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify(payload)
        );
      } catch {
        setError(
          "Güvenli işlem kaydı oluşturulamadı. " +
          "Tarayıcı depolama izinlerini kontrol edin."
        );

        return;
      }

      setPending(payload);

      let verifiedEvent = null;

      let rpcError = null;

      // Tekrar denenen istegin daha once
      // tamamlanip tamamlanmadigini kontrol et.

      if (existing) {
        const before = await verifyGift(payload);

        verifiedEvent = before.event;
      }

      if (!verifiedEvent) {

        const result = await db.rpc(
          "social_v8_send_coin_gift",
          {
            p_live: payload.liveId,
            p_gift: payload.giftId,
            p_request: payload.requestId,
          }
        );

        rpcError = result.error;

        // Hediye olay tablosundan sonucu
        // dogrula. Jeton dusme islemini
        // React tarafinda yapma.

        const verification =
          await verifyGift(payload);

        verifiedEvent = verification.event;

        if (
          !verifiedEvent &&
          verification.checked &&
          rpcError?.code === "P0001"
        ) {
          clearPending(payload);

          if (mounted.current) {
            await loadGifts();

            setError(
              rpcError.message ||
              "Hediye işlemi reddedildi."
            );
          }

          return;
        }

        if (!verifiedEvent) {
          throw (
            rpcError ||
            new Error(
              "Hediye kaydı doğrulanamadı."
            )
          );
        }
      }

      clearPending(payload);

      if (mounted.current) {
        setSuccess(
          payload.giftName +
          " hediyen başarıyla gönderildi! " +
          numberTR(payload.coins) +
          " test jetonu harcandı."
        );

        await loadGifts();
      }

      if (
        mounted.current &&
        typeof onGiftSent === "function"
      ) {
        try {
          onGiftSent({
            id: verifiedEvent.id,
            liveId,
            giftId: payload.giftId,
            coins: payload.coins,
          });
        } catch (callbackError) {
          console.error(
            "Gift callback:",
            callbackError
          );
        }
      }

    } catch (err) {
      console.error(
        "Gift transaction:",
        err
      );

      if (mounted.current) {
        setError(
          "Hediye işlemi doğrulanamadı. " +
          "Çift harcama oluşmaması için " +
          "aynı işlemi tekrar deneyin."
        );
      }

    } finally {
      lock.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  // =====================================
  // YENI HEDIYE GONDER
  // =====================================

  async function sendGift() {
    if (!canSend || lock.current) {
      return;
    }

    const accepted = window.confirm(
      "CAN SOCIAL HEDİYE GÖNDER\n\n" +
      selectedGift.emoji + " " +
      selectedGift.name + "\n\n" +
      "Harcanacak test jetonu: " +
      numberTR(selectedGift.coins) +
      "\n" +
      (
        isGlobal(selectedGift)
          ? "Bu hediye global olarak duyurulabilir.\n"
          : ""
      ) +
      "\nGöndermek istiyor musunuz?"
    );

    if (!accepted) return;

    if (!globalThis.crypto?.randomUUID) {
      setError(
        "Güvenli işlem kimliği oluşturulamadı."
      );

      return;
    }

    await executeGift({
      liveId,
      giftId: selectedGift.id,
      giftName: selectedGift.name,
      coins: selectedGift.coins,
      requestId: crypto.randomUUID(),
    });
  }

  // =====================================
  // YAYINCI HEDIYE AC / KAPAT
  // =====================================

  async function setHostGifts(enabled) {
    if (
      !isHost ||
      lock.current ||
      typeof enabled !== "boolean"
    ) {
      return;
    }

    lock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { error } = await db.rpc(
        "social_v8_set_test_gifts",
        {
          p_live: liveId,
          p_enabled: enabled,
        }
      );

      if (error) throw error;

      if (mounted.current) {
        setHostStatus(enabled);

        setSuccess(
          enabled
            ? "Bu yayında test hediyeleri açıldı."
            : "Bu yayında test hediyeleri kapatıldı."
        );
      }

    } catch (err) {
      console.error(
        "Gift settings:",
        err
      );

      if (mounted.current) {
        setHostStatus(null);

        setError(
          "Hediye ayarı doğrulanamadı."
        );
      }

    } finally {
      lock.current = false;

      if (mounted.current) {
        setBusy(false);
      }
    }
  }

  // =====================================
  // HEDIYE MAGAZASI ARAYUZU
  // =====================================

  return (
    <div className="cg-root">

      <style>{giftCSS}</style>

      {showEffects && (
        <LiveGiftEffects
          db={db}
          user={user}
          liveId={liveId}
        />
      )}

      <header className="cg-header">

        {logo ? (
          <img
            className="cg-logo"
            src={logo}
            alt="CAN SOCIAL"
          />
        ) : (
          <div className="cg-header-icon">
            🎁
          </div>
        )}

        <div className="cg-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>CAN SOCIAL GIFTS</h1>

          <p>Canlı yayın hediye merkezi</p>

        </div>

        {onClose && (
          <button
            type="button"
            className="cg-close"
            disabled={busy}
            aria-label="Hediye panelini kapat"
            onClick={onClose}
          >
            ×
          </button>
        )}

      </header>

      <div className="cg-warning">

        <strong>TEST HEDİYE SİSTEMİ</strong>

        <p>
          Test jetonları gerçek para değildir.
          Hediye kazançları test bakiyesine
          kaydedilir.
        </p>

      </div>

      {/* JETON BAKIYESI */}

      <section className="cg-wallet">

        <div className="cg-wallet-icon">
          🪙
        </div>

        <div className="cg-wallet-info">

          <span>TEST JETON BAKİYEN</span>

          <h2>
            {wallet
              ? numberTR(testCoins)
              : "—"}
          </h2>

        </div>

        <button
          type="button"
          className="cg-secondary"
          disabled={loading || busy}
          onClick={loadGifts}
        >
          ↻ Yenile
        </button>

      </section>

      {typeof onOpenStore === "function" && (
        <button
          type="button"
          className="cg-primary cg-full"
          disabled={busy || Boolean(pending)}
          onClick={onOpenStore}
        >
          🪙 JETON MAĞAZASI
        </button>
      )}

      {/* DURUM MESAJLARI */}

      {loadError && (
        <div className="cg-error" role="alert">
          {loadError}
        </div>
      )}

      {error && (
        <div className="cg-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="cg-success" role="status">
          ✓ {success}
        </div>
      )}

      {/* DOGRULANMAYAN HEDIYE ISLEMI */}

      {pending && (
        <section className="cg-warning">

          <strong>BEKLEYEN HEDİYE İŞLEMİ</strong>

          <p>
            {pending.giftName}
            {" — "}
            {numberTR(pending.coins)}
            {" jeton"}
          </p>

          <p>
            Aynı işlem kimliğiyle kontrol
            edilerek çift harcama önlenir.
          </p>

          <button
            type="button"
            className="cg-secondary cg-full"
            disabled={busy || isHost}
            onClick={() => executeGift(pending)}
          >
            AYNI İŞLEMİ TEKRAR DENE
          </button>

        </section>
      )}

      {/* YAYINCI HEDIYE AYARLARI */}

      {isHost && (
        <section className="cg-card">

          <h2>🎙️ YAYINCI HEDİYE AYARLARI</h2>

          <p className="cg-muted">
            Bu canlı yayında test hediyelerini
            açabilir veya kapatabilirsiniz.
            Kendi yayınınıza hediye gönderemezsiniz.
          </p>

          <div className="cg-host-buttons">

            <button
              type="button"
              className="cg-primary"
              disabled={busy}
              onClick={() =>
                setHostGifts(true)
              }
            >
              HEDİYELERİ AÇ
            </button>

            <button
              type="button"
              className="cg-secondary"
              disabled={busy}
              onClick={() =>
                setHostGifts(false)
              }
            >
              HEDİYELERİ KAPAT
            </button>

          </div>

          <p className="cg-muted">
            {hostStatus === null
              ? "Bu ekranda henüz ayar değiştirilmedi."
              : hostStatus
              ? "Son işlem: Hediyeler açıldı."
              : "Son işlem: Hediyeler kapatıldı."}
          </p>

        </section>
      )}

      {/* HEDIYE KATEGORILERI */}

      <nav
        className="cg-tabs"
        aria-label="Hediye kategorileri"
      >

        {[
          ["all", "🎁 Tümü"],
          ["normal", "🌹 Normal"],
          ["global", "🌐 Global"],
        ].map(([value, label]) => (

          <button
            type="button"
            key={value}
            disabled={busy || Boolean(pending)}
            aria-pressed={category === value}
            className={
              "cg-tab" +
              (
                category === value
                  ? " active"
                  : ""
              )
            }
            onClick={() =>
              changeCategory(value)
            }
          >
            {label}
          </button>

        ))}

      </nav>

      <div className="cg-catalog-title">

        <strong>HEDİYE KATALOĞU</strong>

        <span>
          {gifts.length} AKTİF HEDİYE
        </span>

      </div>

      {loading && gifts.length === 0 && (
        <div className="cg-empty">
          Hediyeler yükleniyor...
        </div>
      )}

      {!loading &&
        !loadError &&
        filteredGifts.length === 0 && (
          <div className="cg-empty">
            Bu kategoride hediye bulunamadı.
          </div>
        )}

      {/* HEDIYE KARTLARI */}

      <div className="cg-gift-grid">

        {filteredGifts.map((gift) => {

          const theme = giftTheme(gift.coins,gift.name);

          const active =
            gift.id === selected;

          const enough =
            Boolean(wallet) &&
            testCoins >= gift.coins;

          return (
            <button
              type="button"
              key={gift.id}
              aria-pressed={active}
              disabled={
                busy ||
                Boolean(pending)
              }
              className={
                "cg-gift" +
                (active ? " selected" : "") +
                (!enough ? " insufficient" : "")
              }
              style={{
                "--cg-card-color":
                  theme.color,

                "--cg-card-glow":
                  theme.glow,
              }}
              onClick={() => {
                setSelected(gift.id);
                setError("");
                setSuccess("");
              }}
            >

              {isGlobal(gift) && (
                <span className="cg-global-tag">
                  🌐 GLOBAL
                </span>
              )}

              <div className="cg-gift-emoji">
                {gift.emoji || "🎁"}
              </div>

              <strong>{gift.name}</strong>

              <div className="cg-gift-price">
                {numberTR(gift.coins)} 🪙
              </div>

              <small>
                {giftDuration(gift) / 1000} sn
              </small>

              {active && (
                <span className="cg-selected">
                  ✓
                </span>
              )}

            </button>
          );
        })}

      </div>

      {/* SECILEN HEDIYE */}

      {selectedGift && (
        <section className="cg-card cg-summary">

          <div className="cg-summary-header">

            <div className="cg-summary-icon">
              {selectedGift.emoji || "🎁"}
            </div>

            <div>

              <h2>{selectedGift.name}</h2>

              <strong>
                {numberTR(selectedGift.coins)}
                {" "}🪙
              </strong>

            </div>

          </div>

          <div className="cg-line">

            <span>Animasyon süresi</span>

            <strong>
              {giftDuration(selectedGift) / 1000}
              {" saniye"}
            </strong>

          </div>

          <div className="cg-line">

            <span>Liste fiyatı karşılığı</span>

            <strong>
              {moneyTR(selectedGift.coins / 20)}
            </strong>

          </div>

          <div className="cg-line">

            <span>Gönderim sonrası tahmini bakiye</span>

            <strong>
              {wallet &&
                testCoins >= selectedGift.coins
                ? numberTR(
                    testCoins - selectedGift.coins
                  ) + " 🪙"
                : "—"}
            </strong>

          </div>

          {isGlobal(selectedGift) && (
            <div className="cg-global-info">

              🌐 Bu hediye, görünürlük
              kurallarına uygun kullanıcılara
              site genelinde duyurulacak.

            </div>
          )}

          {!isHost &&
            wallet &&
            testCoins < selectedGift.coins && (
              <div className="cg-error">
                Yetersiz test jetonu bakiyesi.
              </div>
            )}

          <button
            type="button"
            className="cg-primary cg-send"
            disabled={!canSend}
            onClick={sendGift}
          >
            {isHost
              ? "KENDİ YAYININA HEDİYE GÖNDEREMEZSİN"
              : busy
              ? "İŞLEM YAPILIYOR..."
              : "🎁 HEDİYE GÖNDER"}
          </button>

        </section>
      )}

      <footer className="cg-footer">

        <strong>CAN SOFTWARE OFFICIAL</strong>

        <span>CAN SOCIAL GIFTS V8.0</span>

        <small>
          🇹🇷 Türkiye'den Dünyaya
        </small>

      </footer>

    </div>
  );
}

// =====================================
// HEDIYE PANELI PREMIUM CSS
// =====================================

const giftCSS = `

.cg-root,
.cg-root * {
  box-sizing: border-box;
}

.cg-root {
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
  background: #09090d;
  border: 1px solid #34343d;
  color: white;
  border-radius: 20px;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.cg-root button {
  cursor: pointer;
  font-family: inherit;
}

.cg-root button:disabled {
  cursor: not-allowed;
  opacity: .5;
}

.cg-root button:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

.cg-header {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 20px;
}

.cg-logo {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #ff3333;
}

.cg-header-icon {
  font-size: 40px;
}

.cg-heading {
  flex: 1;
  min-width: 0;
}

.cg-heading > span {
  font-size: 9px;
  color: #aaaaaa;
  letter-spacing: 2px;
}

.cg-heading h1 {
  color: #ff3333;
  font-size: clamp(18px, 4vw, 26px);
  margin: 7px 0;
  overflow-wrap: anywhere;
}

.cg-heading p {
  color: #bbbbbb;
  font-size: 12px;
  margin: 0;
}

.cg-close {
  width: 38px;
  height: 38px;
  border: 1px solid #444;
  border-radius: 10px;
  background: #24242b;
  color: white;
  font-size: 24px;
}

.cg-wallet {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding: 20px;
  border: 1px solid #8b6825;
  border-radius: 15px;
  background: linear-gradient(
    135deg,
    #30230d,
    #151519
  );
}

.cg-wallet-icon {
  font-size: 42px;
}

.cg-wallet-info {
  flex: 1;
  min-width: 0;
}

.cg-wallet-info span {
  color: #cccccc;
  font-size: 10px;
}

.cg-wallet-info h2 {
  color: #ffd54a;
  font-size: 29px;
  margin: 7px 0;
  overflow-wrap: anywhere;
}

.cg-primary,
.cg-secondary {
  padding: 12px 15px;
  border-radius: 10px;
  color: white;
  font-size: 12px;
  font-weight: bold;
}

.cg-primary {
  background: linear-gradient(
    135deg,
    #e52323,
    #900000
  );
  border: 1px solid #ff4444;
}

.cg-secondary {
  background: #24242b;
  border: 1px solid #44444d;
}

.cg-full {
  width: 100%;
  margin-top: 12px;
}

.cg-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 22px 0;
}

.cg-tab {
  background: #19191f;
  border: 1px solid #373740;
  border-radius: 9px;
  color: #cccccc;
  padding: 13px 7px;
  font-size: 12px;
  font-weight: bold;
}

.cg-tab.active {
  background: #371414;
  border-color: #ff3333;
  color: white;
}

.cg-catalog-title {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin: 20px 0 15px;
}

.cg-catalog-title strong {
  color: #eeeeee;
  font-size: 14px;
}

.cg-catalog-title span {
  color: #ffd54a;
  font-size: 10px;
}

.cg-gift-grid {
  display: grid;
  grid-template-columns:
    repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.cg-gift {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 165px;
  padding: 27px 8px 17px;
  background: #17171d;
  border: 1px solid #373740;
  border-radius: 14px;
  color: white;
}

.cg-gift:hover:not(:disabled) {
  border-color: var(--cg-card-color);
}

.cg-gift.selected {
  background: #292019;
  border-color: var(--cg-card-color);
  box-shadow:
    0 0 15px var(--cg-card-glow);
}

.cg-gift.insufficient {
  background: #16161b;
}

.cg-gift-emoji {
  font-size: 36px;
  line-height: 1.3;
}

.cg-gift strong {
  font-size: 12px;
  overflow-wrap: anywhere;
}

.cg-gift-price {
  color: #ffd54a;
  font-weight: bold;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.cg-gift small {
  color: #aaaaaa;
  font-size: 10px;
}

.cg-global-tag {
  position: absolute;
  top: 6px;
  left: 6px;
  font-size: 8px;
  color: var(--cg-card-color);
  border-radius: 5px;
  background: #00000066;
  padding: 4px 6px;
}

.cg-selected {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 19px;
  height: 19px;
  background: #d62222;
  color: white;
  border-radius: 50%;
  font-size: 11px;
}

.cg-card {
  padding: 20px;
  margin-top: 20px;
  border: 1px solid #373740;
  border-radius: 15px;
  background: #17171d;
}

.cg-card h2 {
  color: #ffd54a;
  font-size: 16px;
  margin: 0 0 10px;
  overflow-wrap: anywhere;
}

.cg-host-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.cg-summary-header {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 14px;
}

.cg-summary-icon {
  font-size: 48px;
}

.cg-summary-header strong {
  color: #ffd54a;
  font-size: 23px;
  overflow-wrap: anywhere;
}

.cg-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 0;
  border-bottom: 1px solid #37373d;
  font-size: 12px;
}

.cg-line span {
  color: #bbbbbb;
}

.cg-line strong {
  color: #ffd54a;
}

.cg-global-info {
  background: #2e230e;
  border: 1px solid #806222;
  color: #ffd54a;
  border-radius: 10px;
  padding: 15px;
  font-size: 12px;
  line-height: 1.6;
  margin: 17px 0;
}

.cg-send {
  width: 100%;
  min-height: 48px;
  margin-top: 17px;
}

.cg-warning,
.cg-error,
.cg-success {
  padding: 15px;
  margin: 14px 0;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.cg-warning {
  background: #2b2110;
  border: 1px solid #806222;
  color: #ffe29a;
}

.cg-warning p {
  margin: 7px 0;
}

.cg-error {
  background: #391414;
  border: 1px solid #922727;
  color: #ffb5b5;
}

.cg-success {
  background: #112f1d;
  border: 1px solid #286e41;
  color: #98f4b7;
}

.cg-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
}

.cg-empty {
  padding: 30px 15px;
  text-align: center;
  color: #aaaaaa;
  font-size: 13px;
}

.cg-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 25px 10px 8px;
}

.cg-footer strong {
  color: #ff4444;
  font-size: 12px;
}

.cg-footer span {
  color: #ffd54a;
  font-size: 11px;
}

.cg-footer small {
  color: #aaaaaa;
  font-size: 10px;
}

@media (max-width: 650px) {
  .cg-root {
    padding: 12px;
  }

  .cg-gift-grid {
    grid-template-columns:
      repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .cg-gift {
    min-height: 145px;
  }

  .cg-gift-emoji {
    font-size: 30px;
  }

  .cg-gift strong,
  .cg-gift-price {
    font-size: 11px;
  }

  .cg-card {
    padding: 14px;
  }

  .cg-logo {
    width: 44px;
    height: 44px;
  }

  .cg-wallet {
    padding: 14px;
  }
}

`;

// =====================================
// CANLI YAYIN ANIMASYON CSS
// =====================================

const effectCSS = `
.cg-effect-moon .cg-effect-symbol{animation:cs9Moon 2s ease-in-out infinite}.cg-effect-star .cg-effect-symbol{animation:cs9Star 1.4s ease-in-out infinite}.cg-effect-wolf .cg-effect-symbol{animation:cs9Wolf 2.2s ease-in-out infinite}.cg-effect-phoenix .cg-effect-symbol{animation:cs9Phoenix 1.8s ease-in-out infinite}@keyframes cs9Moon{0%,100%{transform:scale(.95);filter:drop-shadow(0 0 6px #ff3030)}50%{transform:scale(1.1);filter:drop-shadow(0 0 24px #ff5020)}}@keyframes cs9Star{0%,100%{transform:scale(.9) rotate(-12deg)}50%{transform:scale(1.2) rotate(12deg)}}@keyframes cs9Wolf{0%,100%{transform:translateX(-6px) scale(.95)}50%{transform:translateX(6px) scale(1.1)}}@keyframes cs9Phoenix{0%,100%{transform:translateY(0) scale(.9)}50%{transform:translateY(-14px) scale(1.15)}}


.cg-effect-root,
.cg-effect-root * {
  box-sizing: border-box;
}

.cg-effect-root {
  position: fixed;
  left: 50%;
  bottom: calc(
    90px + env(safe-area-inset-bottom, 0px)
  );
  transform: translateX(-50%);
  width: min(340px, calc(100% - 24px));
  z-index: 1400;
  pointer-events: none;
  font-family: Arial, sans-serif;
}

.cg-effect-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 22px 16px 17px;
  border: 2px solid var(--cg-color);
  border-radius: 22px;
  background: radial-gradient(
    ellipse at top,
    #352019,
    #101015 75%
  );
  color: white;
  text-align: center;
  box-shadow: 0 0 25px var(--cg-glow);
  animation: cgEffectEnter .5s ease-out both;
}

.cg-effect-universe {
  background: radial-gradient(
    ellipse at top,
    #3b1768,
    #100b24 75%
  );
}

.cg-effect-dragon {
  background: radial-gradient(
    ellipse at top,
    #650c0c,
    #170810 75%
  );
}

.cg-effect-infinity {
  background: radial-gradient(
    ellipse at top,
    #63430b,
    #171020 75%
  );
}

.cg-effect-close {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid #ffffff44;
  background: #00000066;
  color: white;
  font-size: 20px;
  cursor: pointer;
  pointer-events: auto;
}

.cg-effect-close:focus-visible {
  outline: 2px solid white;
}

.cg-effect-title {
  color: var(--cg-color);
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 2px;
}

.cg-effect-test {
  display: inline-block;
  color: #cccccc;
  font-size: 9px;
  margin-top: 7px;
}

.cg-effect-symbol {
  margin: 15px 0;
  font-size: 85px;
  line-height: 1.3;
  text-shadow: 0 0 25px var(--cg-glow);
  animation:
    cgEffectFloat 2s ease-in-out infinite;
}

.cg-effect-rocket .cg-effect-symbol {
  animation:
    cgEffectRocket 2.5s ease-in-out infinite;
}

.cg-effect-dragon .cg-effect-symbol {
  animation:
    cgEffectDragon 2s ease-in-out infinite;
}

.cg-effect-universe .cg-effect-symbol,
.cg-effect-infinity .cg-effect-symbol {
  animation:
    cgEffectUniverse 6s linear infinite;
}

.cg-effect-card h2 {
  color: var(--cg-color);
  font-size: 23px;
  margin: 10px 0;
  text-shadow: 0 0 12px var(--cg-glow);
  overflow-wrap: anywhere;
}

.cg-effect-card p {
  font-size: 12px;
  line-height: 1.6;
  color: #eeeeee;
  overflow-wrap: anywhere;
}

.cg-effect-value {
  color: var(--cg-color);
  font-size: 27px;
  font-weight: 900;
  margin: 12px 0;
  overflow-wrap: anywhere;
}

.cg-effect-global {
  display: inline-block;
  padding: 7px 10px;
  border: 1px solid var(--cg-color);
  border-radius: 6px;
  color: var(--cg-color);
  font-size: 10px;
  margin-bottom: 10px;
}

.cg-effect-card small {
  display: block;
  color: #cccccc;
  font-size: 10px;
  margin-top: 8px;
}

.cg-effect-particles {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
}

.cg-effect-particles span {
  position: absolute;
  bottom: -12px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--cg-color);
  box-shadow: 0 0 12px var(--cg-glow);
  animation:
    cgEffectParticles 3s linear infinite;
}

.cg-effect-progress {
  height: 4px;
  border-radius: 6px;
  background: #ffffff22;
  overflow: hidden;
  margin-top: 16px;
}

.cg-effect-progress > div {
  width: 100%;
  height: 100%;
  background: var(--cg-color);
  transform-origin: left;
  animation:
    cgEffectCountdown
    var(--cg-duration)
    linear forwards;
}

@keyframes cgEffectEnter {
  from {
    opacity: 0;
    transform:
      translateY(30px) scale(.7);
  }

  to {
    opacity: 1;
    transform:
      translateY(0) scale(1);
  }
}

@keyframes cgEffectFloat {
  0%, 100% {
    transform: translateY(0) scale(1);
  }

  50% {
    transform:
      translateY(-10px) scale(1.12);
  }
}

@keyframes cgEffectRocket {
  0%, 100% {
    transform:
      translate(-12px, 7px) rotate(-12deg);
  }

  50% {
    transform:
      translate(14px, -16px) rotate(12deg);
  }
}

@keyframes cgEffectDragon {
  0%, 100% {
    transform: rotate(-8deg) scale(1);
  }

  50% {
    transform: rotate(8deg) scale(1.18);
  }
}

@keyframes cgEffectUniverse {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

@keyframes cgEffectParticles {
  0% {
    opacity: 0;
    transform: translateY(0);
  }

  25% {
    opacity: .9;
  }

  100% {
    opacity: 0;
    transform: translateY(-380px);
  }
}

@keyframes cgEffectCountdown {
  from {
    transform: scaleX(1);
  }

  to {
    transform: scaleX(0);
  }
}

@media (max-width: 540px) {
  .cg-effect-root {
    width: min(290px, calc(100% - 20px));
    bottom: calc(
      75px + env(safe-area-inset-bottom, 0px)
    );
  }

  .cg-effect-symbol {
    font-size: 65px;
  }

  .cg-effect-card h2 {
    font-size: 19px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cg-effect-root * {
    animation: none !important;
    transition: none !important;
  }

  .cg-effect-particles,
  .cg-effect-progress {
    display: none;
  }
}

`;
