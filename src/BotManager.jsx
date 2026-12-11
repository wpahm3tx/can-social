
import React, { useEffect, useState } from "react";
import "./V7.css";

const DEFAULT = {
  username: "",
  bio: "",
  personality: "",
  interests: "",
  interval_minutes: 120,
  daily_limit: 5,
  auto_post: true,
  auto_story: false,
  auto_like: false,
  auto_comment: false,
  active: false
};

const ACTIONS = {
  post: "Gönderi",
  story: "Hikâye",
  like: "Beğeni",
  comment: "Yorum"
};

const STATUS = {
  success: "Başarılı",
  failed: "Başarısız",
  pending: "Bekliyor",
  skipped: "Atlandı"
};

export default function BotManager({ db }) {
  const [bots, setBots] = useState([]);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState({ ...DEFAULT });
  const [selected, setSelected] = useState("");
  const [contentBot, setContentBot] = useState("");
  const [tab, setTab] = useState("accounts");
  const [kind, setKind] = useState("post");
  const [content, setContent] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(null);

  // YONETICI YETKI KONTROLU

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const result = await db.rpc(
          "social_has_permission",
          { p_permission: "bots" }
        );

        if (!mounted) return;

        if (result.error) throw result.error;

        setAllowed(result.data === true);

        if (result.data !== true) {
          setLoading(false);
        }
      } catch (e) {
        if (!mounted) return;
        setError(e.message);
        setAllowed(false);
        setLoading(false);
      }
    }

    check();

    return () => {
      mounted = false;
    };
  }, [db]);

  // BOTLARI VE ISLEM GECMISINI YUKLE

  async function load() {
    try {
      const result = await db.rpc(
        "social_bot_admin_data"
      );

      if (result.error) throw result.error;

      setBots(result.data?.bots || []);
      setLogs(result.data?.logs || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (allowed !== true) return;

    load();

    const timer = setInterval(load, 30000);

    return () => clearInterval(timer);
  }, [allowed, db]);

  function change(key, value) {
    setForm(old => ({
      ...old,
      [key]: value
    }));
  }

  function reset() {
    setSelected("");
    setForm({ ...DEFAULT });
  }

  function newAccount() {
    reset();
    setNotice("");
    setError("");
    setTab("create");
  }

  function edit(bot) {
    setSelected(bot.user_id);

    setForm({
      ...DEFAULT,
      username: bot.username || "",
      bio: bot.bio || "",
      personality: bot.personality || "",
      interests: bot.interests || "",
      interval_minutes: bot.interval_minutes || 120,
      daily_limit: bot.daily_limit || 5,
      auto_post: Boolean(bot.auto_post),
      auto_story: Boolean(bot.auto_story),
      auto_like: Boolean(bot.auto_like),
      auto_comment: Boolean(bot.auto_comment),
      active: Boolean(bot.active)
    });

    setError("");
    setNotice("");
    setTab("create");
  }

  // BOT YONETIM RPC

  async function action(operation, target, payload = {}) {
    if (busy || allowed !== true) return false;

    setBusy(true);
    setNotice("");
    setError("");

    try {
      const result = await db.rpc(
        "social_bot_admin_action",
        {
          p_operation: operation,
          p_target: target,
          p_payload: payload
        }
      );

      if (result.error) throw result.error;

      setNotice("İşlem başarıyla tamamlandı.");

      await load();

      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  // BOT OLUSTURMA VE DUZENLEME

  async function save(e) {
    e.preventDefault();

    if (busy || allowed !== true) return;

    setError("");
    setNotice("");

    const username = form.username.trim();

    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
      setError("Geçersiz kullanıcı adı.");
      return;
    }

    if (selected) {
      const interval = Number(form.interval_minutes);
      const limit = Number(form.daily_limit);

      if (
        !Number.isInteger(interval) ||
        interval < 30 ||
        interval > 1440
      ) {
        setError("İşlem aralığı 30-1440 dakika olmalıdır.");
        return;
      }

      if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 10
      ) {
        setError("Günlük sınır 1-10 arasında olmalıdır.");
        return;
      }

      const ok = await action(
        "update",
        selected,
        {
          bio: form.bio.trim(),
          personality: form.personality.trim(),
          interests: form.interests.trim(),
          interval_minutes: interval,
          daily_limit: limit,
          auto_post: form.auto_post,
          auto_story: form.auto_story,
          auto_like: form.auto_like,
          auto_comment: form.auto_comment,
          active: form.active
        }
      );

      if (ok) {
        reset();
        setTab("accounts");
      }

      return;
    }

    setBusy(true);

    try {
      const result = await db.functions.invoke(
        "social-bot-create",
        {
          body: {
            username,
            bio: form.bio.trim(),
            personality: form.personality.trim(),
            interests: form.interests.trim()
          }
        }
      );

      if (result.error) {
        let message = result.error.message;

        try {
          const detail =
            await result.error.context?.json();

          if (detail?.error) {
            message = detail.error;
          }
        } catch {}

        throw new Error(message);
      }

      if (!result.data?.success) {
        throw new Error(
          result.data?.error ||
          "Otomatik hesap oluşturulamadı."
        );
      }

      setNotice(
        "OTO HESAP oluşturuldu. İçerik ekleyip hesabı etkinleştirebilirsin."
      );

      reset();
      setTab("accounts");

      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // BOT BASLAT VE DURDUR

  async function toggle(bot) {
    await action(
      "toggle",
      bot.user_id,
      {
        active: !bot.active
      }
    );
  }

  // BOT OTOMASYONUNU DEVRE DISI BIRAK

  async function disableBot(bot) {
    const accepted = window.confirm(
      "@" + bot.username +
      " hesabının otomasyonu durdurulsun ve içerik kuyruğu temizlensin mi?"
    );

    if (!accepted) return;

    await action(
      "delete",
      bot.user_id
    );
  }

  // ICERIK KUTUPHANESI

  async function addContent() {
    if (!contentBot) {
      setError("Önce otomatik hesap seç.");
      return;
    }

    if (!content.trim()) {
      setError("İçerik boş bırakılamaz.");
      return;
    }

    const ok = await action(
      "add_content",
      contentBot,
      {
        kind,
        body: content.trim()
      }
    );

    if (ok) {
      setContent("");
      setNotice("İçerik kütüphanesine eklendi.");
    }
  }

  // ISTATISTIKLER

  const activeCount = bots.filter(
    bot => bot.active
  ).length;

  const passiveCount =
    bots.length - activeCount;

  const successful = logs.filter(
    log => log.status === "success"
  ).length;

  const failed = logs.filter(
    log => log.status === "failed"
  ).length;

  const filtered = bots.filter(bot =>
    (bot.username || "")
      .toLocaleLowerCase("tr")
      .includes(search.toLocaleLowerCase("tr"))
  );

  function formatDate(value) {
    if (!value) return "Henüz yok";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "-";
    }

    return date.toLocaleString("tr-TR");
  }

  if (loading || allowed === null) {
    return (
      <section className="card">
        <h2>CAN SOCIAL BOT MANAGER</h2>
        <p>Yönetim sistemi yükleniyor...</p>
      </section>
    );
  }

  if (allowed !== true) {
    return (
      <section className="card">
        <h2>Yetkisiz Erişim</h2>
        <p className="cs7-error">
          {error || "Bot yönetim yetkiniz yok."}
        </p>
      </section>
    );
  }

  return (
    <section className="cs7-bot-manager">

      {/* BASLIK */}

      <header className="card">
        <small>CAN SOFTWARE OFFICIAL</small>

        <h1>CAN SOCIAL BOT MANAGER</h1>

        <p>V7.0 OTOMATİK HESAP YÖNETİM MERKEZİ</p>

        <div className="actions">
          <button onClick={load} disabled={busy}>
            Yenile
          </button>

          <button onClick={newAccount} disabled={busy}>
            + Yeni OTO HESAP
          </button>
        </div>
      </header>

      {/* ISTATISTIK KARTLARI */}

      <div className="cs7-stats-grid">

        <article className="card">
          <small>Toplam OTO HESAP</small>
          <h2>{bots.length}</h2>
        </article>

        <article className="card">
          <small>Aktif Hesap</small>
          <h2 style={{ color: "#22c55e" }}>
            {activeCount}
          </h2>
        </article>

        <article className="card">
          <small>Pasif Hesap</small>
          <h2 style={{ color: "#ef4444" }}>
            {passiveCount}
          </h2>
        </article>

        <article className="card">
          <small>Başarılı Son İşlemler</small>
          <h2>{successful}</h2>
        </article>

        <article className="card">
          <small>Başarısız Son İşlemler</small>
          <h2>{failed}</h2>
        </article>

      </div>

      {/* MENU */}

      <div className="card actions">

        {[
          ["accounts", "Hesaplar"],
          ["create", "Oluştur / Düzenle"],
          ["content", "İçerik Kütüphanesi"],
          ["logs", "İşlem Geçmişi"]
        ].map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "" : "ghost"}
            disabled={busy}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}

      </div>

      {/* BILDIRIMLER */}

      {notice && (
        <div className="cs7-success">
          {notice}

          <button
            className="plain"
            onClick={() => setNotice("")}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="cs7-error">
          {error}

          <button
            className="plain"
            onClick={() => setError("")}
          >
            ✕
          </button>
        </div>
      )}

      {/* BOT HESAPLARI */}

      {tab === "accounts" && (
        <>
          <section className="card">
            <h2>Otomatik Hesaplar</h2>

            <input
              value={search}
              placeholder="Otomatik hesap ara..."
              onChange={e => setSearch(e.target.value)}
            />
          </section>

          {!filtered.length && (
            <div className="card cs7-empty">
              Otomatik hesap bulunamadı.
            </div>
          )}

          <div className="cs7-bot-grid">

            {filtered.map(bot => (
              <article
                className="cs7-bot-card"
                key={bot.user_id}
              >

                {bot.avatar_url ? (
                  <img
                    className="cs7-bot-avatar"
                    src={bot.avatar_url}
                    alt=""
                  />
                ) : (
                  <div
                    className="cs7-bot-avatar"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      background: "#24242e",
                      fontSize: 28
                    }}
                  >
                    👤
                  </div>
                )}

                <h3>
                  @{bot.username || "oto_hesap"}

                  <span className="cs7-bot-badge">
                    OTO HESAP
                  </span>
                </h3>

                <p>{bot.bio || "Biyografi yok"}</p>

                <span
                  className={
                    bot.active
                      ? "cs7-bot-status-active"
                      : "cs7-bot-status-passive"
                  }
                >
                  {bot.active ? "● AKTİF" : "● PASİF"}
                </span>

                <hr />

                <p>
                  Karakter: {bot.personality || "-"}
                </p>

                <p>
                  İlgi alanları: {bot.interests || "-"}
                </p>

                <p>
                  İşlem aralığı: {bot.interval_minutes} dakika
                </p>

                <p>
                  Günlük sınır: {bot.daily_limit}
                </p>

                <p>
                  {bot.auto_post ? "✅" : "❌"} Otomatik gönderi
                </p>

                <p>
                  {bot.auto_story ? "✅" : "❌"} Otomatik hikâye
                </p>

                <p>
                  {bot.auto_like ? "✅" : "❌"} Otomatik beğeni
                </p>

                <p>
                  {bot.auto_comment ? "✅" : "❌"} Otomatik yorum
                </p>

                <small>
                  Son işlem: {formatDate(bot.last_action_at)}
                </small>

                <br />

                <small>
                  Gönderi kontrolü: {formatDate(bot.next_run_at)}
                </small>

                <br />

                <small>
                  Etkileşim kontrolü:
                  {" "}
                  {formatDate(bot.next_interaction_at)}
                </small>

                <div className="cs7-bot-actions">

                  <button
                    disabled={busy}
                    onClick={() => edit(bot)}
                  >
                    Düzenle
                  </button>

                  <button
                    disabled={busy}
                    onClick={() => toggle(bot)}
                    style={{
                      background: bot.active
                        ? "#991b1b"
                        : "#15803d"
                    }}
                  >
                    {bot.active ? "Durdur" : "Başlat"}
                  </button>

                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => {
                      setContentBot(bot.user_id);
                      setTab("content");
                    }}
                  >
                    İçerik Ekle
                  </button>

                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => disableBot(bot)}
                  >
                    Devre Dışı Bırak
                  </button>

                </div>

              </article>
            ))}

          </div>
        </>
      )}

      {/* HESAP OLUSTURMA VE DUZENLEME */}

      {tab === "create" && (
        <form
          className="card cs7-settings"
          onSubmit={save}
        >

          <h2>
            {selected
              ? "OTO HESAP Düzenle"
              : "Yeni OTO HESAP Oluştur"}
          </h2>

          <label>
            Kullanıcı Adı

            <input
              value={form.username}
              minLength={3}
              maxLength={30}
              pattern="[a-zA-Z0-9_.]+"
              placeholder="ornek.kullanici"
              readOnly={Boolean(selected)}
              required
              onChange={e =>
                change("username", e.target.value)
              }
            />
          </label>

          <label>
            Biyografi

            <textarea
              value={form.bio}
              maxLength={300}
              placeholder="Profil biyografisi..."
              onChange={e =>
                change("bio", e.target.value)
              }
            />
          </label>

          <label>
            Karakter Özellikleri

            <textarea
              value={form.personality}
              maxLength={500}
              placeholder="Karakter özelliklerini yaz..."
              onChange={e =>
                change("personality", e.target.value)
              }
            />
          </label>

          <label>
            İlgi Alanları

            <input
              value={form.interests}
              maxLength={500}
              placeholder="Oyun, müzik, teknoloji..."
              onChange={e =>
                change("interests", e.target.value)
              }
            />
          </label>

          {selected && (
            <>

              <label>
                İşlem Aralığı (Dakika)

                <input
                  type="number"
                  min={30}
                  max={1440}
                  step={1}
                  required
                  value={form.interval_minutes}
                  onChange={e =>
                    change(
                      "interval_minutes",
                      Number(e.target.value)
                    )
                  }
                />
              </label>

              <label>
                Günlük İşlem Sınırı

                <input
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  required
                  value={form.daily_limit}
                  onChange={e =>
                    change(
                      "daily_limit",
                      Number(e.target.value)
                    )
                  }
                />
              </label>

              {[
                ["active", "Hesabı Etkinleştir"],
                ["auto_post", "Otomatik Gönderi"],
                ["auto_story", "Otomatik Hikâye"],
                ["auto_like", "Otomatik Beğeni"],
                ["auto_comment", "Otomatik Yorum"]
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="cs7-switch"
                >

                  <div>
                    <strong>{label}</strong>

                    {(
                      key === "auto_like" ||
                      key === "auto_comment"
                    ) && (
                      <p>
                        Yalnızca otomatik etkileşime
                        izin veren kullanıcılar için çalışır.
                      </p>
                    )}
                  </div>

                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    disabled={busy}
                    onChange={e =>
                      change(key, e.target.checked)
                    }
                  />

                </label>
              ))}

            </>
          )}

          {!selected && (
            <div className="cs7-warning">
              Yeni hesap pasif olarak oluşturulur.
              Oluşturduktan sonra otomasyon ayarlarını
              düzenleyebilirsin.
            </div>
          )}

          <div className="cs7-success">
            Kullanıcı adının yanında OTO HESAP
            etiketi bulunacaktır.
          </div>

          <button type="submit" disabled={busy}>
            {busy
              ? "İşleniyor..."
              : selected
                ? "Değişiklikleri Kaydet"
                : "OTO HESAP Oluştur"}
          </button>

          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={() => {
              reset();
              setTab("accounts");
            }}
          >
            Vazgeç
          </button>

        </form>
      )}

      {/* ICERIK KUTUPHANESI */}

      {tab === "content" && (
        <section className="card cs7-settings">

          <h2>Otomatik İçerik Kütüphanesi</h2>

          <p>
            Hazırlanan içerikler otomasyon motoru
            tarafından kullanılır.
          </p>

          <label>
            Otomatik Hesap

            <select
              value={contentBot}
              onChange={e => setContentBot(e.target.value)}
            >
              <option value="">Hesap seç...</option>

              {bots.map(bot => (
                <option
                  key={bot.user_id}
                  value={bot.user_id}
                >
                  @{bot.username} - OTO HESAP
                </option>
              ))}
            </select>
          </label>

          <label>
            İçerik Türü

            <select
              value={kind}
              onChange={e => setKind(e.target.value)}
            >
              <option value="post">Gönderi</option>
              <option value="story">Hikâye</option>
              <option value="comment">Yorum</option>
            </select>
          </label>

          <label>
            İçerik Metni

            <textarea
              value={content}
              maxLength={1000}
              placeholder="İçeriği yaz..."
              onChange={e => setContent(e.target.value)}
            />
          </label>

          <small>{content.length}/1000 karakter</small>

          {kind === "comment" && (
            <div className="cs7-warning">
              Yorum taslağı yalnızca otomatik yoruma
              izin veren kullanıcıların uygun gönderilerinde
              kullanılabilir.
            </div>
          )}

          <button
            disabled={
              busy ||
              !contentBot ||
              !content.trim()
            }
            onClick={addContent}
          >
            İçerik Kütüphanesine Ekle
          </button>

        </section>
      )}

      {/* ISLEM GECMISI */}

      {tab === "logs" && (
        <section className="card">

          <h2>Bot İşlem Geçmişi</h2>

          <p>Son 100 işlem gösterilir.</p>

          <button
            className="ghost"
            disabled={busy}
            onClick={load}
          >
            Geçmişi Yenile
          </button>

          {!logs.length && (
            <p>Henüz işlem kaydı bulunmuyor.</p>
          )}

          <div className="cs7-admin-table-wrapper">

            <table className="cs7-admin-table">

              <thead>
                <tr>
                  <th>Hesap</th>
                  <th>İşlem</th>
                  <th>Durum</th>
                  <th>Açıklama</th>
                  <th>Tarih</th>
                </tr>
              </thead>

              <tbody>

                {logs.map(log => {
                  const bot = bots.find(
                    item => item.user_id === log.bot_id
                  );

                  return (
                    <tr key={log.id}>

                      <td>
                        @{bot?.username || "oto_hesap"}

                        <span className="cs7-bot-badge">
                          OTO HESAP
                        </span>
                      </td>

                      <td>
                        {ACTIONS[log.action] || log.action}
                      </td>

                      <td
                        style={{
                          color:
                            log.status === "success"
                              ? "#22c55e"
                              : log.status === "failed"
                                ? "#ef4444"
                                : "#eab308"
                        }}
                      >
                        {STATUS[log.status] || log.status}
                      </td>

                      <td>
                        {typeof log.details === "object"
                          ? JSON.stringify(log.details)
                          : log.details || "-"}
                      </td>

                      <td>
                        {formatDate(log.created_at)}
                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>

        </section>
      )}

      {/* ALT BILGI */}

      <footer
        style={{
          textAlign: "center",
          opacity: 0.7,
          padding: "25px"
        }}
      >
        CAN SOCIAL V7.0

        <br />

        CAN SOFTWARE OFFICIAL

        <br />

        Kurucu ve Geliştirici: Ahmet Utku Can

        <br />

        YERLİ YAZILIM — GLOBAL HEDEF
      </footer>

    </section>
  );
}
