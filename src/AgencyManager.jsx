
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

// =====================================
// CAN MEDYA RESMI LOGOSU
// =====================================

const AGENCY_LOGO =
  (import.meta.env.BASE_URL || "/") +
  encodeURIComponent(
    "CAN Medya Ajansı_ Kurt Tacı.png"
  );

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

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("tr-TR", {
        timeZone: "Europe/Istanbul",
      });
}

// =====================================
// AJANS LOGOSU BILESENI
// =====================================

function AgencyLogo({ className = "", src }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={
          className + " am-logo-fallback"
        }
        aria-label="Ajans logosu"
      >
        👑
      </div>
    );
  }

  return (
    <img
      src={src}
      className={className}
      alt="Ajans logosu"
      onError={() => setFailed(true)}
    />
  );
}

// =====================================
// ANA AJANS BILESENI
// =====================================

export default function AgencyManager({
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
    <AgencyContent
      key={user.id}
      db={db}
      user={user}
      logo={logo}
      onClose={onClose}
    />
  );
}

function AgencyContent({
  db,
  user,
  logo,
  onClose,
}) {
  const [access, setAccess] =
    useState("checking");

  const [agency, setAgency] =
    useState(null);

  const [members, setMembers] =
    useState([]);

  const [username, setUsername] =
    useState("");

  const [managerUsername, setManagerUsername] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [tab, setTab] =
    useState("overview");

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

  const agencyLogo =
    agency?.agency_name === "CAN MEDYA" &&
    agency?.official === true
      ? AGENCY_LOGO
      : logo;

  // =====================================
  // AJANS YETKI KONTROLU
  // =====================================

  const loadAgency = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);
    setError("");
    try {
      const { data, error } = await db.rpc("social_v8_agency_dashboard");
      if (version !== loadVersion.current) return false;
      if (error) throw error;
      if (!data || !data.agency_id || !Array.isArray(data.members)) {
        setAccess("denied");
        setAgency(null);
        setMembers([]);
        return false;
      }
      setAgency({
        ...data,
        agency_name: data.agency_name,
        official: data.official === true,
        managers: Array.isArray(data.managers) ? data.managers : [],
        is_owner: data.is_owner === true,
      });
      setMembers(data.members);
      setAccess("allowed");
      return true;
    } catch (err) {
      if (version !== loadVersion.current) return false;
      console.error("CAN MEDYA:", err);
      setAgency(null);
      setMembers([]);
      setAccess("error");
      setError("Ajans bilgileri alınamadı. Lütfen tekrar deneyin.");
      return false;
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [db, user.id]);

  useEffect(() => {
    loadAgency();

    return () => {
      loadVersion.current++;
    };

  }, [loadAgency]);

  // =====================================
  // YAYINCI DAVET SISTEMI
  // =====================================

  async function inviteCreator(event) {
    event.preventDefault();

    if (
      access !== "allowed" ||
      loading ||
      operationLock.current
    ) {
      return;
    }

    const cleanUsername = username
      .trim()
      .replace(/^@/, "");

    if (
      !/^[a-zA-Z0-9_.]{3,24}$/
        .test(cleanUsername)
    ) {
      setError(
        "Geçerli bir kullanıcı adı girin."
      );
      return;
    }

    if (!window.confirm(
      "@" + cleanUsername +
      " kullanıcısı " +
      agency.agency_name +
      " ajansına davet edilsin mi?"
    )) {
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { data, error } = await db.rpc(
        agency?.is_owner === true
          ? "social_v8_agency_invite"
          : "social_v8_agency_invite_creator_as_manager",
        {
          p_username: cleanUsername,
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error(
          "Davet doğrulanamadı."
        );
      }

      setUsername("");
      setTab("pending");

      const refreshed = await loadAgency();

      setSuccess(
        "@" + cleanUsername +
        " için ajans daveti oluşturuldu " +
        "veya mevcut davet doğrulandı." +
        (refreshed
          ? ""
          : " Liste yenilenemedi.")
      );

    } catch (err) {
      console.error("Ajans daveti:", err);

      await loadAgency();

      setError(
        err.code === "P0001"
          ? err.message
          : err.code === "P0002"
          ? "Kullanıcı bulunamadı."
          : "Davet sonucu doğrulanamadı. " +
            "Bekleyen davetleri kontrol edin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // YAYINCI CIKARMA VE DAVET IPTALI
  // =====================================

  async function removeMember(member) {
    if (
      access !== "allowed" ||
      loading ||
      operationLock.current ||
      !member.membership_id ||
      !["active", "pending"].includes(
        member.status
      )
    ) {
      return;
    }

    const pending =
      member.status === "pending";

    if (!window.confirm(
      pending
        ? "@" + member.username +
          " kullanıcısının daveti iptal edilsin mi?"
        : "@" + member.username +
          " ajanstan çıkarılsın mı?"
    )) {
      return;
    }

    operationLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { data, error } = await db.rpc(
        agency?.is_owner === true
          ? "social_v8_agency_member_action"
          : "social_v8_agency_remove_creator_as_manager",
        {
          p_membership: member.membership_id,
          p_action: "remove",
        }
      );

      if (error) throw error;

      if (data !== "removed") {
        throw new Error(
          "İşlem doğrulanamadı."
        );
      }

      const refreshed = await loadAgency();

      setSuccess(
        (pending
          ? "Ajans daveti iptal edildi."
          : "Yayıncı ajanstan çıkarıldı.") +
        (refreshed
          ? ""
          : " Liste yenilenemedi.")
      );

    } catch (err) {
      console.error("Ajans üye işlemi:", err);

      await loadAgency();

      setError(
        "İşlem sonucu doğrulanamadı. " +
        "Üyelik durumunu kontrol edin."
      );

    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // AJANS YONETICILERI
  // =====================================

  async function addManager(event) {
    event.preventDefault();
    if (!agency?.is_owner || busy || operationLock.current) return;
    const cleanUsername = managerUsername.trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(cleanUsername)) {
      setError("Geçerli bir kullanıcı adı girin.");
      return;
    }
    if ((agency.managers || []).length >= 4) {
      setError("Bir ajansa en fazla 4 ek yönetici eklenebilir.");
      return;
    }
    if (!window.confirm("@" + cleanUsername + " ajans yöneticisi olarak eklensin mi?")) return;
    operationLock.current = true;
    setBusy(true); setError(""); setSuccess("");
    try {
      const { data, error } = await db.rpc("social_v8_agency_manager_add", { p_username: cleanUsername });
      if (error) throw error;
      if (!data) throw new Error("Yönetici ekleme işlemi doğrulanamadı.");
      setManagerUsername("");
      await loadAgency();
      setSuccess("@" + cleanUsername + " ajans yöneticisi olarak eklendi.");
    } catch (err) {
      console.error("Ajans yöneticisi ekleme:", err);
      setError(err.message || "Yönetici eklenemedi.");
      await loadAgency();
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  async function removeManager(manager) {
    if (!agency?.is_owner || busy || operationLock.current || !manager?.id) return;
    if (!window.confirm("@" + manager.username + " yöneticilikten çıkarılsın mı?")) return;
    operationLock.current = true;
    setBusy(true); setError(""); setSuccess("");
    try {
      const { data, error } = await db.rpc("social_v8_agency_manager_remove", { p_manager: manager.id });
      if (error) throw error;
      if (data !== "removed") throw new Error("Yönetici kaldırma işlemi doğrulanamadı.");
      await loadAgency();
      setSuccess("Ajans yöneticisi kaldırıldı.");
    } catch (err) {
      console.error("Ajans yöneticisi kaldırma:", err);
      setError(err.message || "Yönetici kaldırılamadı.");
      await loadAgency();
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }

  // =====================================
  // AJANS ISTATISTIKLERI
  // =====================================

  const activeMembers = members.filter(
    (member) => member.status === "active"
  );

  const pendingMembers = members.filter(
    (member) => member.status === "pending"
  );

  const liveMembers = activeMembers.filter(
    (member) => member.is_live === true
  );

  const totalCoins = activeMembers.reduce(
    (total, member) =>
      total + Number(member.received_coins || 0),
    0
  );

  const totalIncome = activeMembers.reduce(
    (total, member) =>
      total +
      Number(member.creator_test_income_tl || 0),
    0
  );

  const rankedMembers = [...activeMembers].sort(
    (a, b) =>
      Number(b.received_coins || 0) -
      Number(a.received_coins || 0)
  );

  const rankedWithGifts = rankedMembers.filter(
    (member) => Number(member.received_coins) > 0
  );

  const filteredMembers = activeMembers.filter(
    (member) =>
      String(member.username || "")
        .toLowerCase()
        .includes(
          search
            .trim()
            .replace(/^@/, "")
            .toLowerCase()
        )
  );

  // =====================================
  // YETKI KONTROL EKRANI
  // =====================================

  if (access !== "allowed") {
    return (
      <div className="am-root">

        <style>{agencyCSS}</style>

        <div className="am-access">

          <AgencyLogo
            src={logo}
            className="am-hero-logo"
          />

          <h2>CAN SOCIAL AGENCY</h2>

          {access === "checking" ? (
            <p>
              Ajans yetkiniz kontrol ediliyor...
            </p>
          ) : access === "denied" ? (
            <>
              <h3>ERİŞİM REDDEDİLDİ</h3>

              <p>
                Bu panel yalnızca aktif ajans
                sahiplerine açıktır.
              </p>
            </>
          ) : (
            <p>{error || "Ajans yüklenemedi."}</p>
          )}

          {access !== "checking" && (
            <button
              className="am-secondary"
              disabled={loading || busy}
              onClick={loadAgency}
            >
              TEKRAR KONTROL ET
            </button>
          )}

          {onClose && (
            <button
              className="am-secondary"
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
  // YAYINCI KARTI
  // =====================================

  function renderMember(member) {
    return (
      <article
        className="am-member"
        key={member.membership_id}
      >

        <div className="am-member-top">

          <AgencyLogo
            src={agencyLogo}
            className="am-small-logo"
          />

          <div className="am-member-info">

            <strong>
              @{member.username}
            </strong>

            <small>
              {agency.agency_name} | YAYINCI
            </small>

          </div>

          <span
            className={
              "am-status " +
              (member.is_live === true
                ? "live"
                : "")
            }
          >
            {member.is_live === true
              ? "● CANLI"
              : "YAYINDA DEĞİL"}
          </span>

        </div>

        <div className="am-member-stats">

          <div>

            <span>Alınan hediye jetonu</span>

            <strong>
              {numberTR(member.received_coins)}
              {" "}🪙
            </strong>

          </div>

          <div>

            <span>Yayıncı test kazancı</span>

            <strong>
              {moneyTR(
                member.creator_test_income_tl
              )}
            </strong>

          </div>

        </div>

        <p className="am-muted">
          Katılım: {dateTR(member.joined_at)}
        </p>

        <button
          type="button"
          className="am-danger am-full"
          disabled={busy || loading}
          onClick={() => removeMember(member)}
        >
          AJANSTAN ÇIKAR
        </button>

      </article>
    );
  }

  // =====================================
  // AJANS PANELI
  // =====================================

  return (
    <div className="am-root">

      <style>{agencyCSS}</style>

      {/* UST LOGO */}

      <header className="am-header">

        <AgencyLogo
          src={agencyLogo}
          className="am-header-logo"
        />

        <div className="am-heading">

          <span>CAN SOFTWARE OFFICIAL</span>

          <h1>AGENCY MANAGER</h1>

          <p>Ajans yönetim merkezi</p>

        </div>

        {onClose && (
          <button
            className="am-close"
            disabled={busy}
            onClick={onClose}
            aria-label="Paneli kapat"
          >
            ×
          </button>
        )}

      </header>

      {/* BUYUK CAN MEDYA LOGOSU */}

      <section className="am-hero">

        <AgencyLogo
          src={agencyLogo}
          className="am-hero-logo"
        />

        <h1>{agency.agency_name}</h1>

        {agency.agency_name === "CAN MEDYA" && (
          <p>@ahmetutkucan</p>
        )}

        {agency.official === true && (
          <div className="am-official">
            ◆ RESMÎ CAN SOCIAL AJANSI
          </div>
        )}

        <div className="am-owner">
          {agency.is_owner ? "🛡️ AJANS SAHİBİ ERİŞİMİ" : "🛡️ AJANS YÖNETİCİSİ ERİŞİMİ"}
        </div>

      </section>

      <div className="am-warning">

        <strong>⚠️ TEST FİNANS MODU</strong>

        <p>
          Hediye kazançları test amaçlıdır.
          Ajans komisyonu henüz tanımlanmadı.
          Gerçek para çekme kapalıdır.
        </p>

      </div>

      {/* MENU */}

      <nav
        className="am-tabs"
        aria-label="Ajans menüsü"
      >

        {[
          ["overview", "📊 Genel Bakış"],
          ["invite", "➕ Davet Et"],
          ["members", "👥 Yayıncılar"],
          ["pending", "📩 Davetler"],
          ["live", "🔴 Canlı Yayınlar"],
          ["ranking", "🏆 Sıralama"],
          ...(agency?.is_owner === true ? [["managers", "🛡️ Yöneticiler"], ["finance", "💰 Kazançlar"]] : []),
        ].map(([value, label]) => (

          <button
            type="button"
            key={value}
            disabled={busy}
            aria-pressed={tab === value}
            className={
              "am-tab" +
              (tab === value ? " active" : "")
            }
            onClick={() => setTab(value)}
          >

            {label}

            {value === "pending" &&
              pendingMembers.length > 0 && (
                <span className="am-count">
                  {pendingMembers.length}
                </span>
              )}

          </button>

        ))}

      </nav>

      <div className="am-toolbar">

        <span>
          {loading
            ? "Ajans güncelleniyor..."
            : agency.agency_name + " yönetimi"}
        </span>

        <button
          className="am-secondary"
          disabled={busy || loading}
          onClick={loadAgency}
        >
          ↻ YENİLE
        </button>

      </div>

      {error && (
        <div className="am-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="am-success" role="status">
          ✓ {success}
        </div>
      )}

      {/* GENEL BAKIS */}

      {tab === "overview" && (
        <>

          <h2 className="am-section-title">
            AJANS İSTATİSTİKLERİ
          </h2>

          <div className="am-stat-grid">

            {[
              [
                "👥",
                "TOPLAM YAYINCI",
                numberTR(activeMembers.length),
              ],
              [
                "🔴",
                "CANLI YAYINCILAR",
                numberTR(liveMembers.length),
              ],
              [
                "📩",
                "BEKLEYEN DAVETLER",
                numberTR(pendingMembers.length),
              ],
              [
                "🎁",
                "ALINAN HEDİYE JETONU",
                numberTR(totalCoins),
              ],
              [
                "💰",
                "YAYINCI TEST KAZANÇLARI",
                moneyTR(totalIncome),
              ],
              [
                "🏦",
                "AJANS ÇEKİLEBİLİR KAZANCI",
                "0,00 TL",
              ],
            ].map(([icon, label, value]) => (

              <article
                className="am-stat"
                key={label}
              >

                <div>{icon}</div>

                <span>{label}</span>

                <strong>{value}</strong>

              </article>

            ))}

          </div>

          <section className="am-card">

            <h2>HIZLI İŞLEMLER</h2>

            <div className="am-action-grid">

              {[
                ["invite", "➕ YAYINCI DAVET ET"],
                ["members", "👥 YAYINCILARI YÖNET"],
                ["live", "🔴 CANLI YAYIN TAKİBİ"],
                ["ranking", "🏆 AJANS SIRALAMASI"],
                ...(agency?.is_owner === true ? [["managers", "🛡️ YÖNETİCİLERİ YÖNET"]] : []),
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={
                    value === "invite"
                      ? "am-primary"
                      : "am-secondary"
                  }
                  onClick={() => setTab(value)}
                  disabled={busy}
                >
                  {label}
                </button>
              ))}

            </div>

          </section>

        </>
      )}

      {/* AJANS YONETICILERI */}

      {tab === "managers" && agency?.is_owner === true && (
        <section className="am-card">
          <h2>🛡️ AJANS YÖNETİCİLERİ ({(agency.managers || []).length}/4)</h2>
          <p className="am-muted">Ajans sahibi en fazla 4 ek yönetici atayabilir. Yöneticiler yayıncı davet edebilir ve yayıncı listesini yönetebilir; başka yönetici ekleyemez veya finans ayarlarını değiştiremez.</p>
          <form onSubmit={addManager}>
            <label htmlFor="am-manager-username">Kullanıcı adı</label>
            <input
              id="am-manager-username"
              type="text"
              placeholder="@kullanıcıadı"
              autoComplete="off"
              maxLength={25}
              value={managerUsername}
              disabled={busy || loading || (agency.managers || []).length >= 4}
              onChange={(event) => setManagerUsername(event.target.value)}
            />
            <button type="submit" className="am-primary am-full" disabled={busy || loading || !managerUsername.trim() || (agency.managers || []).length >= 4}>
              {busy ? "İŞLENİYOR..." : "＋ YÖNETİCİ EKLE"}
            </button>
          </form>
          <div className="am-member-list">
            {(agency.managers || []).map((manager) => (
              <article className="am-member" key={manager.id}>
                <div className="am-member-top">
                  <AgencyLogo src={agencyLogo} className="am-small-logo" />
                  <div className="am-member-info">
                    <strong>@{manager.username || "kullanıcı"}</strong>
                    <small>Ajans yöneticisi · {manager.added_at ? dateTR(manager.added_at) : "—"}</small>
                  </div>
                  <span className="am-status active">YÖNETİCİ</span>
                </div>
                <button type="button" className="am-danger am-full" disabled={busy || loading} onClick={() => removeManager(manager)}>YÖNETİCİLİKTEN ÇIKAR</button>
              </article>
            ))}
            {!(agency.managers || []).length && <div className="am-empty"><div>🛡️</div><p>Henüz ek yönetici yok.</p></div>}
          </div>
        </section>
      )}

      {/* AJANSA DAVET ET */}

      {tab === "invite" && (
        <section className="am-card">

          <h2>➕ AJANSA YAYINCI DAVET ET</h2>

          <p className="am-muted">
            Kullanıcı adını girerek
            { " " + agency.agency_name + " " }
            ajansına davet gönderin.
          </p>

          <form onSubmit={inviteCreator}>

            <label htmlFor="am-username">
              Kullanıcı adı
            </label>

            <input
              id="am-username"
              type="text"
              placeholder="@kullanıcıadı"
              autoComplete="off"
              maxLength={25}
              value={username}
              disabled={busy || loading}
              onChange={(event) =>
                setUsername(event.target.value)
              }
            />

            <button
              type="submit"
              className="am-primary am-full"
              disabled={
                busy ||
                loading ||
                !username.trim()
              }
            >
              {busy
                ? "DAVET GÖNDERİLİYOR..."
                : "📩 AJANSA DAVET ET"}
            </button>

          </form>

          <div className="am-information">

            <h3>DAVET KURALLARI</h3>

            <p>• Günlük en fazla 30 davet.</p>

            <p>
              • Bir yayıncı aynı anda yalnızca
              bir ajansa bağlı olabilir.
            </p>

            <p>
              • OTO HESAP profilleri davet edilemez.
            </p>

            <p>
              • Kullanıcı daveti kabul veya
              reddetmekte özgürdür.
            </p>

          </div>

        </section>
      )}

      {/* YAYINCILAR */}

      {tab === "members" && (
        <section className="am-card">

          <h2>
            👥 AJANS YAYINCILARI
            {" "}({activeMembers.length})
          </h2>

          <input
            type="search"
            placeholder="Yayıncı ara..."
            aria-label="Yayıncı ara"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />

          <div className="am-member-list">

            {filteredMembers.length === 0 ? (
              <div className="am-empty">

                <div>👥</div>

                <p>
                  {search.trim()
                    ? "Aranan yayıncı bulunamadı."
                    : "Henüz ajans yayıncınız yok."}
                </p>

              </div>
            ) : (
              filteredMembers.map(renderMember)
            )}

          </div>

        </section>
      )}

      {/* BEKLEYEN DAVETLER */}

      {tab === "pending" && (
        <section className="am-card">

          <h2>
            📩 BEKLEYEN DAVETLER
            {" "}({pendingMembers.length})
          </h2>

          {pendingMembers.length === 0 ? (
            <div className="am-empty">

              <div>📩</div>

              <p>Bekleyen ajans daveti yok.</p>

            </div>
          ) : (
            <div className="am-member-list">

              {pendingMembers.map((member) => (

                <article
                  className="am-member"
                  key={member.membership_id}
                >

                  <div className="am-member-top">

                    <AgencyLogo
                      src={agencyLogo}
                      className="am-small-logo"
                    />

                    <div className="am-member-info">

                      <strong>
                        @{member.username}
                      </strong>

                      <small>
                        Ajans daveti gönderildi
                      </small>

                    </div>

                    <span className="am-status waiting">
                      BEKLİYOR
                    </span>

                  </div>

                  <button
                    className="am-danger am-full"
                    disabled={busy || loading}
                    onClick={() =>
                      removeMember(member)
                    }
                  >
                    DAVETİ İPTAL ET
                  </button>

                </article>

              ))}

            </div>
          )}

        </section>
      )}

      {/* CANLI YAYIN TAKIBI */}

      {tab === "live" && (
        <section className="am-card">

          <h2>
            🔴 CANLI YAYINCILAR
            {" "}({liveMembers.length})
          </h2>

          <p className="am-muted">
            Güncel yayın durumu için
            Yenile butonuna basın.
          </p>

          {liveMembers.length === 0 ? (
            <div className="am-empty">

              <div>📡</div>

              <p>
                Şu anda canlı yayında olan
                ajans üyeniz bulunmuyor.
              </p>

            </div>
          ) : (
            <div className="am-member-list">

              {liveMembers.map((member) => (

                <article
                  className="am-live-member"
                  key={member.membership_id}
                >

                  <AgencyLogo
                    src={agencyLogo}
                    className="am-small-logo"
                  />

                  <div className="am-member-info">

                    <strong>
                      @{member.username}
                    </strong>

                    <small>
                      {agency.agency_name}
                    </small>

                  </div>

                  <span className="am-status live">
                    ● CANLI
                  </span>

                </article>

              ))}

            </div>
          )}

        </section>
      )}

      {/* AJANS SIRALAMASI */}

      {tab === "ranking" && (
        <section className="am-card">

          <h2>🏆 AJANS YAYINCI SIRALAMASI</h2>

          <p className="am-muted">
            Ajansa katıldıkları tarihten itibaren
            en çok test hediyesi alan mevcut yayıncılar.
          </p>

          {rankedWithGifts.length === 0 ? (
            <div className="am-empty">

              <div>🏆</div>

              <p>
                Henüz sıralamaya girecek
                hediye kaydı bulunmuyor.
              </p>

            </div>
          ) : (
            <div className="am-ranking-list">

              {rankedWithGifts.map(
                (member, index) => {

                  const rank =
                    rankedWithGifts.findIndex(
                      (item) =>
                        Number(item.received_coins) ===
                        Number(member.received_coins)
                    ) + 1;

                  return (
                    <article
                      className={"am-rank rank-" + rank}
                      key={member.membership_id}
                    >

                      <div className="am-rank-number">
                        {rank === 1
                          ? "🥇"
                          : rank === 2
                          ? "🥈"
                          : rank === 3
                          ? "🥉"
                          : rank}
                      </div>

                      <AgencyLogo
                        src={agencyLogo}
                        className="am-small-logo"
                      />

                      <div className="am-member-info">

                        <strong>
                          @{member.username}
                        </strong>

                        <small>
                          {agency.agency_name}
                        </small>

                      </div>

                      <div className="am-rank-score">

                        <strong>
                          {numberTR(
                            member.received_coins
                          )} 🪙
                        </strong>

                        <small>
                          {moneyTR(
                            member.creator_test_income_tl
                          )}
                        </small>

                      </div>

                    </article>
                  );
                }
              )}

            </div>
          )}

        </section>
      )}

      {/* AJANS KAZANCLARI */}

      {tab === "finance" && (
        <>

          <section className="am-finance-hero">

            <AgencyLogo
              src={agencyLogo}
              className="am-finance-logo"
            />

            <span>
              YAYINCILARIN TOPLAM TEST KAZANCI
            </span>

            <h1>{moneyTR(totalIncome)}</h1>

            <p>
              Bu tutar yayıncıların toplam
              test kazancıdır.
              Ajansın kendi geliri değildir.
            </p>

          </section>

          <section className="am-card">

            <h2>GELİR PAYLAŞIMI</h2>

            <div className="am-share">

              <div className="am-share-creator">
                %70
              </div>

              <div className="am-share-founder">
                %30
              </div>

            </div>

            {[
              ["Yayıncı payı", "%70"],
              ["Kurucu payı", "%30"],
              ["Ajans komisyonu", "Tanımlanmadı"],
              ["Ajans çekilebilir kazancı", "0,00 TL"],
            ].map(([label, value]) => (

              <div className="am-line" key={label}>

                <span>{label}</span>

                <strong>{value}</strong>

              </div>

            ))}

            <p className="am-muted">
              Ajans komisyonu belirlenene kadar
              yayıncı kazançlarından ek kesinti
              yapılmaz.
            </p>

            <button
              className="am-primary am-full"
              disabled
            >
              AJANS PARA ÇEKME — KAPALI
            </button>

          </section>

          <section className="am-card">

            <h2>YAYINCI KAZANÇ LİSTESİ</h2>

            {rankedMembers.length === 0 ? (
              <p className="am-muted">
                Henüz yayıncı bulunmuyor.
              </p>
            ) : (
              rankedMembers.map((member) => (

                <div
                  className="am-line"
                  key={member.membership_id}
                >

                  <span>@{member.username}</span>

                  <strong>
                    {moneyTR(
                      member.creator_test_income_tl
                    )}
                  </strong>

                </div>

              ))
            )}

          </section>

        </>
      )}

      {/* ALT LOGO */}

      <footer className="am-footer">

        <AgencyLogo
          src={agencyLogo}
          className="am-footer-logo"
        />

        <strong>{agency.agency_name}</strong>

        <span>CAN SOFTWARE OFFICIAL</span>

        <small>
          CAN SOCIAL AGENCY SYSTEM V8.0
        </small>

        <small>🇹🇷 Türkiye'den Dünyaya</small>

      </footer>

    </div>
  );
}

// =====================================
// CAN MEDYA PREMIUM CSS
// =====================================

const agencyCSS = `

.am-root,
.am-root * {
  box-sizing: border-box;
}

.am-root {
  width: 100%;
  max-width: 1150px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 20px;
  background: #09090d;
  color: #ffffff;
  font-family: Arial, sans-serif;
  color-scheme: dark;
}

.am-root button,
.am-root input {
  font-family: inherit;
}

.am-root button {
  cursor: pointer;
}

.am-root button:disabled {
  cursor: not-allowed;
  opacity: .5;
}

.am-root button:focus-visible {
  outline: 2px solid #ffd54a;
  outline-offset: 3px;
}

/* CAN MEDYA LOGOLARI */

.am-header-logo,
.am-hero-logo,
.am-small-logo,
.am-finance-logo,
.am-footer-logo {
  display: block;
  object-fit: contain;
  background: #090909;
  border-radius: 50%;
  border: 2px solid #d4af37;
  flex-shrink: 0;
}

.am-header-logo {
  width: 78px;
  height: 78px;
  box-shadow: 0 0 22px #d4af3744;
}

.am-hero-logo {
  width: 190px;
  height: 190px;
  margin: 0 auto 24px;
  padding: 5px;
  border: 3px solid #d4af37;
  box-shadow:
    0 0 25px #d4af3755,
    0 0 55px #d4af3722;
}

.am-small-logo {
  width: 48px;
  height: 48px;
}

.am-finance-logo {
  width: 95px;
  height: 95px;
  margin-bottom: 20px;
  box-shadow: 0 0 15px #d4af3744;
}

.am-footer-logo {
  width: 75px;
  height: 75px;
}

.am-logo-fallback {
  display: grid;
  place-items: center;
  font-size: 30px;
  color: #ffd54a;
}

.am-hero-logo.am-logo-fallback {
  font-size: 75px;
}

/* UST BOLUM */

.am-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.am-heading {
  flex: 1;
  min-width: 0;
}

.am-heading span {
  color: #aaaaaa;
  font-size: 10px;
  letter-spacing: 2px;
}

.am-heading h1 {
  margin: 6px 0;
  color: #ff3333;
  font-size: clamp(18px, 4vw, 29px);
  overflow-wrap: anywhere;
}

.am-heading p {
  margin: 0;
  color: #bbbbbb;
  font-size: 13px;
}

.am-close {
  width: 42px;
  height: 42px;
  background: #232329;
  border: 1px solid #444;
  border-radius: 10px;
  color: white;
  font-size: 26px;
}

/* BUYUK AJANS KIMLIGI */

.am-hero {
  padding: 38px 20px;
  text-align: center;
  border: 1px solid #9b7529;
  border-radius: 20px;
  background: radial-gradient(
    ellipse at top,
    #48310e,
    #181416 60%,
    #101015
  );
  box-shadow: 0 0 25px #b58b1922;
}

.am-hero h1 {
  color: #ffd54a;
  font-size: clamp(30px, 7vw, 46px);
  letter-spacing: 3px;
  margin: 12px 0;
  overflow-wrap: anywhere;
}

.am-hero p {
  color: #cccccc;
  font-size: 15px;
}

.am-official {
  display: inline-block;
  padding: 9px 15px;
  margin: 10px 0;
  border: 1px solid #9c752b;
  border-radius: 7px;
  background: #362a10;
  color: #ffd54a;
  font-size: 11px;
  font-weight: bold;
  letter-spacing: 1px;
}

.am-owner {
  margin-top: 15px;
  color: #dddddd;
  font-size: 11px;
  font-weight: bold;
}

/* UYARILAR */

.am-warning {
  margin: 20px 0;
  padding: 17px;
  border: 1px solid #806222;
  border-radius: 12px;
  background: #29200f;
  color: #ffe29a;
  font-size: 13px;
  line-height: 1.7;
}

.am-warning p {
  margin: 7px 0 0;
}

/* MENU */

.am-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 24px 0;
}

.am-tab {
  flex: 1;
  min-width: 125px;
  padding: 13px 10px;
  border: 1px solid #363640;
  border-radius: 10px;
  background: #19191f;
  color: #dddddd;
  font-size: 12px;
  font-weight: bold;
}

.am-tab.active {
  background: #371414;
  border-color: #ff3333;
  color: white;
}

.am-count {
  display: inline-block;
  padding: 3px 6px;
  margin-left: 6px;
  border-radius: 20px;
  background: #d02020;
  color: white;
  font-size: 10px;
}

.am-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  color: #aaaaaa;
  font-size: 12px;
  margin-bottom: 20px;
}

/* ISTATISTIKLER */

.am-section-title {
  color: #ffd54a;
  font-size: 18px;
  margin: 23px 0 17px;
}

.am-stat-grid {
  display: grid;
  grid-template-columns:
    repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.am-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  padding: 22px;
  border: 1px solid #34343e;
  border-radius: 15px;
  background: #17171d;
}

.am-stat > div {
  font-size: 32px;
}

.am-stat > span {
  color: #bbbbbb;
  font-size: 10px;
  font-weight: bold;
  line-height: 1.5;
}

.am-stat > strong {
  color: #ffd54a;
  font-size: clamp(17px, 4vw, 27px);
  overflow-wrap: anywhere;
}

/* KARTLAR */

.am-card {
  margin: 22px 0;
  padding: 24px;
  border: 1px solid #34343e;
  border-radius: 16px;
  background: #17171d;
}

.am-card h2 {
  color: #ffd54a;
  font-size: 17px;
  margin: 0 0 20px;
}

.am-card label {
  display: block;
  margin: 20px 0 10px;
  color: #dddddd;
  font-size: 13px;
}

.am-root input {
  width: 100%;
  min-width: 0;
  padding: 15px;
  border: 1px solid #44444d;
  border-radius: 10px;
  background: #0d0d12;
  color: white;
  font-size: 15px;
  outline: none;
}

.am-root input:focus {
  border-color: #ff3333;
  box-shadow: 0 0 12px #ff222222;
}

/* BUTONLAR */

.am-primary,
.am-secondary,
.am-danger {
  padding: 13px 17px;
  border-radius: 10px;
  color: white;
  font-size: 12px;
  font-weight: 800;
}

.am-primary {
  border: 1px solid #ff4444;
  background: linear-gradient(
    135deg,
    #e52323,
    #900000
  );
  box-shadow: 0 0 12px #ff222222;
}

.am-secondary {
  border: 1px solid #44444e;
  background: #25252b;
}

.am-danger {
  border: 1px solid #a12b2b;
  background: #391414;
  color: #ffb4b4;
}

.am-full {
  width: 100%;
  min-height: 45px;
  margin-top: 16px;
}

.am-action-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.am-information {
  padding: 18px;
  margin-top: 25px;
  border: 1px solid #363640;
  border-radius: 12px;
  background: #101015;
}

.am-information h3 {
  color: #ffd54a;
  font-size: 14px;
}

.am-information p {
  color: #cccccc;
  font-size: 13px;
  line-height: 1.6;
}

/* YAYINCILAR */

.am-member-list,
.am-ranking-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 22px;
}

.am-member {
  padding: 20px;
  border: 1px solid #373740;
  border-radius: 14px;
  background: #101015;
}

.am-member-top,
.am-live-member {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 13px;
}

.am-member-info {
  flex: 1;
  min-width: 0;
}

.am-member-info strong {
  font-size: 15px;
  overflow-wrap: anywhere;
}

.am-member-info small {
  display: block;
  color: #bca96f;
  font-size: 11px;
  margin-top: 7px;
  overflow-wrap: anywhere;
}

.am-status {
  padding: 7px 9px;
  border-radius: 6px;
  background: #292930;
  color: #cccccc;
  font-size: 10px;
  font-weight: bold;
}

.am-status.live {
  background: #a50000;
  color: white;
}

.am-status.waiting {
  background: #37290e;
  color: #ffd54a;
}

.am-member-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 18px;
}

.am-member-stats > div {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 15px;
  border-radius: 10px;
  background: #1d1d24;
}

.am-member-stats span {
  color: #bbbbbb;
  font-size: 11px;
}

.am-member-stats strong {
  color: #ffd54a;
  font-size: 18px;
  overflow-wrap: anywhere;
}

.am-live-member {
  padding: 18px;
  border: 1px solid #782323;
  border-radius: 13px;
  background: #221111;
}

/* SIRALAMA */

.am-rank {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  padding: 17px;
  border: 1px solid #34343e;
  border-radius: 12px;
  background: #101015;
}

.am-rank.rank-1 {
  border-color: #c8a035;
  background: #30250e;
}

.am-rank.rank-2 {
  border-color: #777781;
}

.am-rank.rank-3 {
  border-color: #a06c45;
}

.am-rank-number {
  min-width: 37px;
  text-align: center;
  font-size: 29px;
  font-weight: bold;
  color: #ffd54a;
}

.am-rank-score {
  text-align: right;
  min-width: 0;
}

.am-rank-score strong {
  color: #ffd54a;
  font-size: 17px;
  overflow-wrap: anywhere;
}

.am-rank-score small {
  display: block;
  color: #bbbbbb;
  font-size: 11px;
  margin-top: 6px;
}

/* FINANS */

.am-finance-hero {
  padding: 30px 22px;
  border: 1px solid #99732b;
  border-radius: 18px;
  background: linear-gradient(
    135deg,
    #35280e,
    #111116
  );
}

.am-finance-hero > span {
  color: #cccccc;
  font-size: 12px;
  font-weight: bold;
}

.am-finance-hero h1 {
  color: #ffd54a;
  font-size: clamp(28px, 7vw, 44px);
  margin: 12px 0;
  overflow-wrap: anywhere;
}

.am-finance-hero p {
  color: #cccccc;
  font-size: 13px;
  line-height: 1.6;
}

.am-share {
  display: flex;
  height: 34px;
  overflow: hidden;
  border-radius: 9px;
  margin-bottom: 20px;
}

.am-share-creator {
  width: 70%;
  display: grid;
  place-items: center;
  background: #16803b;
  color: white;
  font-weight: bold;
}

.am-share-founder {
  width: 30%;
  display: grid;
  place-items: center;
  background: #bf1919;
  color: white;
  font-weight: bold;
}

.am-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid #35353e;
  font-size: 13px;
}

.am-line span {
  color: #bbbbbb;
  overflow-wrap: anywhere;
}

.am-line strong {
  color: #ffd54a;
  overflow-wrap: anywhere;
}

/* MESAJLAR */

.am-muted {
  color: #aaaaaa;
  font-size: 12px;
  line-height: 1.7;
}

.am-empty {
  padding: 40px 15px;
  text-align: center;
  color: #aaaaaa;
  font-size: 13px;
}

.am-empty > div {
  font-size: 45px;
}

.am-error,
.am-success {
  padding: 17px;
  margin: 15px 0;
  border-radius: 11px;
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.am-error {
  border: 1px solid #922727;
  background: #391414;
  color: #ffb5b5;
}

.am-success {
  border: 1px solid #286e41;
  background: #102d1b;
  color: #98f4b7;
}

.am-access {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 17px;
  padding: 45px 20px;
  text-align: center;
}

.am-access h2,
.am-access h3 {
  color: #ffd54a;
  margin: 0;
}

.am-access p {
  color: #cccccc;
  max-width: 450px;
  font-size: 14px;
  line-height: 1.7;
}

/* ALT LOGO */

.am-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 30px 10px 15px;
}

.am-footer strong {
  color: #ffd54a;
  font-size: 17px;
  letter-spacing: 2px;
}

.am-footer span {
  color: #ff4444;
  font-size: 12px;
  font-weight: bold;
}

.am-footer small {
  color: #aaaaaa;
  font-size: 11px;
}

/* MOBIL TASARIM */

@media (max-width: 850px) {

  .am-stat-grid {
    grid-template-columns:
      repeat(2, minmax(0, 1fr));
  }

}

@media (max-width: 540px) {

  .am-root {
    padding: 12px;
    border-radius: 12px;
  }

  .am-header-logo {
    width: 48px;
    height: 48px;
  }

  .am-hero-logo {
    width: 145px;
    height: 145px;
  }

  .am-header {
    gap: 10px;
  }

  .am-stat-grid {
    gap: 9px;
  }

  .am-stat {
    padding: 15px;
  }

  .am-stat > strong {
    font-size: 18px;
  }

  .am-stat > span {
    font-size: 9px;
  }

  .am-card {
    padding: 15px;
  }

  .am-tab {
    min-width: 105px;
    font-size: 11px;
  }

  .am-action-grid {
    grid-template-columns: 1fr;
  }

  .am-member {
    padding: 15px;
  }

  .am-member-stats strong {
    font-size: 14px;
  }

  .am-rank {
    padding: 12px;
    gap: 9px;
  }

  .am-rank-score strong {
    font-size: 13px;
  }

  .am-rank-score {
    width: 100%;
    text-align: right;
  }

}

@media (prefers-reduced-motion: reduce) {

  .am-root * {
    animation: none !important;
    transition: none !important;
  }

}

`;
