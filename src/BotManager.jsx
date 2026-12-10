
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";

const DEFAULT = {
  username: "",
  full_name: "",
  bio: "",
  avatar_url: "",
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

export default function BotManager({ db }) {
  const [bots, setBots] = useState([]);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState(DEFAULT);
  const [selected, setSelected] = useState("");
  const [kind, setKind] = useState("post");
  const [content, setContent] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const result = await db.rpc(
      "social_bot_admin_data"
    );

    if (result.error) {
      setNotice(result.error.message);
      return;
    }

    setBots(result.data?.bots || []);
    setLogs(result.data?.logs || []);
  }

  useEffect(() => {
    load();
  }, [db]);

  function change(key, value) {
    setForm(old => ({
      ...old,
      [key]: value
    }));
  }

  async function action(
    operation,
    target = null,
    payload = {}
  ) {
    if (busy) return false;

    setBusy(true);
    setNotice("");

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
      setNotice(e.message);
      return false;

    } finally {
      setBusy(false);
    }
  }

  async function save(e) {
    e.preventDefault();

    const ok = await action(
      selected ? "update" : "create",
      selected || null,
      form
    );

    if (ok) {
      setSelected("");
      setForm(DEFAULT);
    }
  }

  function edit(bot) {
    setSelected(bot.user_id);

    setForm({
      ...DEFAULT,
      ...bot
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  async function addContent() {
    if (!selected || !content.trim()) return;

    const ok = await action(
      "add_content",
      selected,
      {
        kind,
        body: content.trim()
      }
    );

    if (ok) setContent("");
  }

  return (
    <section className="cs7-bot-manager">

      <h1>CAN SOCIAL BOT MANAGER</h1>

      <p>
        OTO HESAP etiketli sanal
        kullanıcıları yönet.
      </p>

      {notice && (
        <p className="message">{notice}</p>
      )}

      <form
        className="card cs7-settings"
        onSubmit={save}
      >

        <h2>
          {selected
            ? "Otomatik Hesabı Düzenle"
            : "Yeni Otomatik Hesap"}
        </h2>

        {[
          ["username", "Kullanıcı adı"],
          ["full_name", "Ad Soyad"],
          ["bio", "Biyografi"],
          ["avatar_url", "Profil fotoğrafı URL"],
          ["personality", "Karakter"],
          ["interests", "İlgi alanları"]
        ].map(([key, label]) => (

          <label key={key}>

            {label}

            <input
              value={form[key] || ""}
              required={
                key === "username" ||
                key === "full_name"
              }
              onChange={e =>
                change(key, e.target.value)
              }
            />

          </label>

        ))}

        <label>

          İşlem aralığı (dakika)

          <input
            type="number"
            min={30}
            max={1440}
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

          Günlük işlem sınırı

          <input
            type="number"
            min={1}
            max={10}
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
          ["active", "Hesabı etkinleştir"],
          ["auto_post", "Otomatik gönderi"],
          ["auto_story", "Otomatik hikâye"],
          ["auto_like", "Otomatik beğeni"],
          ["auto_comment", "Otomatik yorum"]
        ].map(([key, label]) => (

          <label
            key={key}
            className="cs7-switch"
          >

            {label}

            <input
              type="checkbox"
              checked={Boolean(form[key])}
              onChange={e =>
                change(key, e.target.checked)
              }
            />

          </label>

        ))}

        <button disabled={busy}>

          {selected
            ? "Değişiklikleri Kaydet"
            : "OTO HESAP Oluştur"}

        </button>

        {selected && (

          <button
            type="button"
            className="ghost"
            onClick={() => {
              setSelected("");
              setForm(DEFAULT);
            }}
          >

            Vazgeç

          </button>

        )}

      </form>

      {selected && (

        <div className="card cs7-settings">

          <h2>Otomatik İçerik Ekle</h2>

          <select
            value={kind}
            onChange={e =>
              setKind(e.target.value)
            }
          >

            <option value="post">Gönderi</option>
            <option value="story">Hikâye</option>
            <option value="comment">Yorum</option>

          </select>

          <textarea
            value={content}
            maxLength={1000}
            placeholder="İçerik yaz..."
            onChange={e =>
              setContent(e.target.value)
            }
          />

          <button
            disabled={busy}
            onClick={addContent}
          >

            İçerik Kütüphanesine Ekle

          </button>

        </div>

      )}

      <h2>Otomatik Hesaplar ({bots.length})</h2>

      <div className="cs7-bot-grid">

        {bots.map(bot => (

          <article
            className="cs7-bot-card"
            key={bot.user_id}
          >

            {bot.avatar_url && (

              <img
                className="cs7-bot-avatar"
                src={bot.avatar_url}
                alt=""
              />

            )}

            <h3>
              @{bot.username}

              <span className="cs7-bot-badge">
                OTO HESAP
              </span>
            </h3>

            <p>{bot.full_name}</p>
            <p>{bot.bio}</p>

            <span className={
              bot.active
                ? "cs7-bot-status-active"
                : "cs7-bot-status-passive"
            }>

              {bot.active ? "AKTİF" : "PASİF"}

            </span>

            <p>
              İşlem aralığı:
              {bot.interval_minutes} dakika
            </p>

            <div className="cs7-bot-actions">

              <button
                disabled={busy}
                onClick={() => edit(bot)}
              >

                Düzenle

              </button>

              <button
                disabled={busy}
                onClick={() =>
                  action("toggle", bot.user_id, {
                    active: !bot.active
                  })
                }
              >

                {bot.active
                  ? "Durdur"
                  : "Başlat"}

              </button>

              <button
                disabled={busy}
                className="ghost"
                onClick={() => {
                  if (confirm(
                    "Otomatik hesap silinsin mi?"
                  )) {
                    action("delete", bot.user_id);
                  }
                }}
              >

                Sil

              </button>

            </div>

          </article>

        ))}

      </div>

      <section className="card">

        <h2>Otomatik Hesap İşlem Geçmişi</h2>

        {logs.map(log => (

          <article
            className="cs7-support-ticket"
            key={log.id}
          >

            <strong>{log.action}</strong>

            <p>{log.status}</p>
            <p>{log.details}</p>

            <small>
              {new Date(log.created_at)
                .toLocaleString("tr-TR")}
            </small>

          </article>

        ))}

      </section>

    </section>
  );
}
