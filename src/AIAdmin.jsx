
import React, {
  useEffect,
  useState,
  useRef
} from "react";

import "./AIAdmin.css";

// ==========================================
// CAN SOCIAL AI ADMIN V1.0
// CAN SOCIAL V7.0
// POWERED BY OPENAI
// CAN SOFTWARE OFFICIAL
// FOUNDER: AHMET UTKU CAN
// ==========================================

const EMPTY_KNOWLEDGE = {
  id: null,
  title: "",
  content: "",
  active: true
};

function check(result) {

  if (result.error) {
    throw result.error;
  }

  return result.data;

}

function formatNumber(value) {

  return Number(value || 0)
    .toLocaleString("tr-TR");

}


// ==========================================
// ISTATISTIK KARTI
// ==========================================

function StatCard({
  icon,
  title,
  value,
  description
}) {

  return (

    <article className="aiadmin-stat">

      <div className="aiadmin-stat-icon">
        {icon}
      </div>

      <small>{title}</small>

      <strong>
        {formatNumber(value)}
      </strong>

      <span>{description}</span>

    </article>

  );

}


// ==========================================
// 30 GUNLUK KULLANIM GRAFIGI
// ==========================================

function UsageChart({ history = [] }) {

  const values = Array.from(
    { length: 30 },
    (_, index) => {

      const date = new Date();

      date.setUTCDate(
        date.getUTCDate() - (29 - index)
      );

      const key = date
        .toISOString()
        .slice(0, 10);

      const item = history.find(
        row => row.usage_date === key
      );

      return {
        date: key,
        count: Number(item?.message_count || 0)
      };

    }
  );

  const maximum = Math.max(
    1,
    ...values.map(item => item.count)
  );

  const total = values.reduce(
    (sum, item) => sum + item.count,
    0
  );

  return (

    <section className="aiadmin-card">

      <div className="aiadmin-section-heading">

        <div>

          <h2>📊 Kullanım Grafiği</h2>

          <p>Son 30 günlük API istekleri</p>

        </div>

        <strong className="aiadmin-red-text">

          {formatNumber(total)} istek

        </strong>

      </div>

      <div className="aiadmin-chart">

        <div className="aiadmin-chart-axis">

          <span>{maximum}</span>

          <span>{Math.round(maximum / 2)}</span>

          <span>0</span>

        </div>

        <div className="aiadmin-chart-content">

          {values.map(item => (

            <div
              key={item.date}
              className="aiadmin-chart-column"
              title={`${item.date}: ${item.count} istek`}
            >

              <div

                className="aiadmin-chart-bar"

                style={{
                  height: `${item.count / maximum * 100}%`
                }}

                aria-label={`${item.date}: ${item.count} istek`}

              />

            </div>

          ))}

        </div>

      </div>

      <div className="aiadmin-chart-dates">

        <span>{values[0].date}</span>

        <span>{values[29].date}</span>

      </div>

      <p className="aiadmin-muted">

        Başarısız API denemeleri de kullanım
        sayacına dahil olabilir.
        Bu grafik parasal maliyet göstermez.

      </p>

    </section>

  );

}


// ==========================================
// ANA YONETIM PANELI
// ==========================================

export default function AIAdmin({
  db,
  user,
  logo,
  onClose
}) {

  const [allowed, setAllowed] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [tab, setTab] =
    useState("dashboard");

  const [data, setData] =
    useState(null);

  const [settings, setSettings] =
    useState({

      enabled: false,

      assistant_name: "CAN SOCIAL AI",

      daily_limit: 20,

      global_daily_limit: 200

    });

  const [knowledge, setKnowledge] =
    useState([]);

  const [editor, setEditor] =
    useState({ ...EMPTY_KNOWLEDGE });

  const [editorOpen, setEditorOpen] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState("all");

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const busyRef = useRef(false);

  const userId = user?.id;


  // ========================================
  // YONETIM VERILERI
  // ========================================

  function applyData(result) {

    setData(result);

    if (result?.settings) {

      setSettings(result.settings);

    }

    setKnowledge(
      Array.isArray(result?.knowledge)
        ? result.knowledge
        : []
    );

  }


  async function load() {

    const result = check(

      await db.rpc(
        "social_ai_admin_data"
      )

    );

    applyData(result);

  }


  // ========================================
  // YETKI KONTROLU
  // ========================================

  useEffect(() => {

    let active = true;

    setAllowed(null);

    setLoading(true);

    setError("");

    setNotice("");

    setData(null);

    setKnowledge([]);

    setEditorOpen(false);

    async function initialize() {

      try {

        const permission = check(

          await db.rpc(
            "social_has_permission",
            {
              p_permission: "ai"
            }
          )

        );

        if (!active) return;

        if (permission !== true) {

          setAllowed(false);

          return;

        }

        const result = check(

          await db.rpc(
            "social_ai_admin_data"
          )

        );

        if (!active) return;

        applyData(result);

        setAllowed(true);

      } catch (e) {

        if (active) {

          setError(
            e.message ||
            "Yönetim paneli yüklenemedi."
          );

          setAllowed(false);

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    initialize();

    return () => {

      active = false;

    };

  }, [db, userId]);


  // ========================================
  // PANELI YENILE
  // ========================================

  async function refresh() {

    if (busyRef.current) return;

    busyRef.current = true;

    setBusy(true);

    setError("");

    setNotice("");

    try {

      await load();

      setNotice("Panel güncellendi.");

    } catch (e) {

      setError(e.message);

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }


  // ========================================
  // YAPAY ZEKA AYARLARINI KAYDET
  // ========================================

  async function saveSettings(e) {

    e.preventDefault();

    if (busyRef.current) return;

    const name =
      settings.assistant_name.trim();

    const daily =
      Number(settings.daily_limit);

    const global =
      Number(settings.global_daily_limit);

    if (

      !name ||

      name.length > 80 ||

      !Number.isInteger(daily) ||

      daily < 1 ||

      daily > 100 ||

      !Number.isInteger(global) ||

      global < 1 ||

      global > 1000

    ) {

      setError(
        "Asistan adı veya kullanım limitleri geçersiz."
      );

      return;

    }

    if (

      settings.enabled &&

      !data?.settings?.enabled &&

      !window.confirm(

        "Yapay zekâyı etkinleştirmek istiyor musunuz? " +

        "OpenAI API kullanımı ücret oluşturabilir. " +

        "Sunucudaki test modu ayrı olarak geçerli kalır."

      )

    ) return;


    busyRef.current = true;

    setBusy(true);

    setError("");

    setNotice("");

    try {

      check(

        await db.rpc(

          "social_ai_admin_settings",

          {

            p_enabled:
              settings.enabled,

            p_name:
              name,

            p_daily_limit:
              daily,

            p_global_daily_limit:
              global

          }

        )

      );

      setNotice(
        "Yapay zekâ ayarları kaydedildi."
      );

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }


  // ========================================
  // YENI BILGI EKLE
  // ========================================

  function newKnowledge() {

    if (busy) return;

    setEditor({
      ...EMPTY_KNOWLEDGE
    });

    setEditorOpen(true);

    setError("");

    setNotice("");

  }


  // ========================================
  // BILGI DUZENLE
  // ========================================

  function editKnowledge(item) {

    if (busy) return;

    setEditor({

      id: item.id,

      title: item.title,

      content: item.content,

      active: item.active

    });

    setEditorOpen(true);

    setError("");

    setNotice("");

  }


  // ========================================
  // BILGIYI KAYDET
  // ========================================

  async function saveKnowledge(e) {

    e.preventDefault();

    if (busyRef.current) return;

    const title =
      editor.title.trim();

    const content =
      editor.content.trim();

    if (

      !title ||

      title.length > 150 ||

      !content ||

      content.length > 5000

    ) {

      setError(
        "Başlık veya bilgi içeriği geçersiz."
      );

      return;

    }

    busyRef.current = true;

    setBusy(true);

    setError("");

    setNotice("");

    try {

      check(

        await db.rpc(

          "social_ai_admin_knowledge",

          {

            p_action:
              editor.id ? "update" : "create",

            p_id:
              editor.id || null,

            p_title:
              title,

            p_content:
              content,

            p_active:
              editor.active

          }

        )

      );

      setEditorOpen(false);

      setEditor({
        ...EMPTY_KNOWLEDGE
      });

      setNotice(

        "Yapay zekâ bilgi kütüphanesi güncellendi."

      );

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }


  // ========================================
  // BILGI AKTIF PASIF
  // ========================================

  async function toggleKnowledge(item) {

    if (busyRef.current) return;

    busyRef.current = true;

    setBusy(true);

    setError("");

    setNotice("");

    try {

      check(

        await db.rpc(

          "social_ai_admin_knowledge",

          {

            p_action: "update",

            p_id: item.id,

            p_title: item.title,

            p_content: item.content,

            p_active: !item.active

          }

        )

      );

      setNotice(

        item.active

          ? "Bilgi pasif hale getirildi."

          : "Bilgi etkinleştirildi."

      );

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }


  // ========================================
  // BILGI SIL
  // ========================================

  async function deleteKnowledge(item) {

    if (busyRef.current) return;

    if (!window.confirm(

      `"${item.title}" bilgi kaydı silinsin mi?`

    )) return;

    busyRef.current = true;

    setBusy(true);

    setError("");

    setNotice("");

    try {

      check(

        await db.rpc(

          "social_ai_admin_knowledge",

          {

            p_action: "delete",

            p_id: item.id,

            p_title: null,

            p_content: null,

            p_active: false

          }

        )

      );

      setNotice("Bilgi kaydı silindi.");

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      busyRef.current = false;

      setBusy(false);

    }

  }


  // ========================================
  // ERISIM KONTROLU
  // ========================================

  if (loading || allowed === null) {

    return (

      <section className="aiadmin-app">

        <div className="aiadmin-loading">

          <div className="aiadmin-spinner" />

          <p>

            Yapay zekâ yönetim yetkileri
            kontrol ediliyor...

          </p>

        </div>

      </section>

    );

  }


  if (!allowed) {

    return (

      <section className="aiadmin-app">

        <div className="aiadmin-denied">

          <span>🔒</span>

          <h2>Yönetim Paneli Açılamadı</h2>

          <p>

            {error ||
              "Bu yönetim paneline erişim yetkiniz yok."}

          </p>

          {onClose && (

            <button onClick={onClose}>
              Geri Dön
            </button>

          )}

        </div>

      </section>

    );

  }


  const activeKnowledge = knowledge.filter(

    item => item.active

  ).length;


  const filteredKnowledge = knowledge

    .filter(item => {

      if (filter === "active") {

        return item.active;

      }

      if (filter === "inactive") {

        return !item.active;

      }

      return true;

    })

    .filter(item =>

      `${item.title} ${item.content}`

        .toLocaleLowerCase("tr-TR")

        .includes(

          search.toLocaleLowerCase("tr-TR")

        )

    )

    .sort((a, b) =>

      a.title.localeCompare(
        b.title,
        "tr"
      )

    );


  const usagePercent = Math.min(

    100,

    Math.max(

      0,

      Number(data?.today_usage || 0) /

      Math.max(

        1,

        Number(
          data?.settings?.global_daily_limit || 200
        )

      ) * 100

    )

  );


  // ========================================
  // ANA YONETIM TASARIMI
  // ========================================

  return (

    <section className="aiadmin-app">


      {/* BASLIK */}

      <header className="aiadmin-header">

        <div className="aiadmin-brand">

          {logo ? (

            <img
              src={logo}
              alt="CAN SOCIAL"
            />

          ) : (

            <div className="aiadmin-logo">

              🤖

            </div>

          )}

          <div>

            <small>

              CAN SOFTWARE OFFICIAL

            </small>

            <h1>

              CAN SOCIAL AI ADMIN

            </h1>

            <p>

              Yapay Zekâ Yönetim Merkezi

            </p>

          </div>

        </div>


        <div className="aiadmin-header-actions">

          <span className={

            "aiadmin-status " +

            (

              data?.settings?.enabled

                ? "online"

                : "offline"

            )

          }>

            ● {

              data?.settings?.enabled

                ? "AKTİF"

                : "PASİF"

            }

          </span>

          <button

            disabled={busy}

            onClick={refresh}

          >

            ↻ Yenile

          </button>

          {onClose && (

            <button onClick={onClose}>

              ✕ Kapat

            </button>

          )}

        </div>

      </header>


      {/* SEKME MENUSU */}

      <nav className="aiadmin-nav">

        {[

          ["dashboard", "📊 Genel Bakış"],

          ["settings", "⚙️ AI Ayarları"],

          ["knowledge", "🧠 Bilgi Kütüphanesi"],

          ["usage", "📈 Kullanım İstatistikleri"]

        ].map(([id, label]) => (

          <button

            key={id}

            disabled={busy}

            className={
              tab === id ? "active" : ""
            }

            onClick={() => {

              setTab(id);

              setEditorOpen(false);

              setError("");

              setNotice("");

            }}

          >

            {label}

          </button>

        ))}

      </nav>


      {/* BILDIRIMLER */}

      {error && (

        <div

          className="aiadmin-error"

          role="alert"

        >

          <span>{error}</span>

          <button onClick={() => setError("")}>

            ✕

          </button>

        </div>

      )}


      {notice && (

        <div

          className="aiadmin-success"

          role="status"

        >

          <span>{notice}</span>

          <button onClick={() => setNotice("")}>

            ✕

          </button>

        </div>

      )}


      {/* GENEL BAKIS */}

      {tab === "dashboard" && (

        <>

          <div className="aiadmin-stats">

            <StatCard

              icon="👥"

              title="AI Kullanıcıları"

              value={data?.total_users}

              description="Sohbet kaydı olan kullanıcılar"

            />

            <StatCard

              icon="💬"

              title="Toplam Sohbet"

              value={data?.total_conversations}

              description="Kayıtlı sohbetler"

            />

            <StatCard

              icon="✉️"

              title="Toplam Mesaj"

              value={data?.total_messages}

              description="Kullanıcı ve AI mesajları"

            />

            <StatCard

              icon="⚡"

              title="Bugünkü Kullanım"

              value={data?.today_usage}

              description="API istek denemeleri"

            />

            <StatCard

              icon="🧠"

              title="Bilgi Kütüphanesi"

              value={knowledge.length}

              description={`${activeKnowledge} aktif bilgi`}

            />

            <StatCard

              icon="🛡️"

              title="Günlük Kullanıcı Hakkı"

              value={data?.settings?.daily_limit}

              description="Kullanıcı başına limit"

            />

          </div>


          <section className="aiadmin-card">

            <h2>Sistem Durumu</h2>

            <div className="aiadmin-system-row">

              <span>Asistan adı</span>

              <strong>

                {data?.settings?.assistant_name}

              </strong>

            </div>

            <div className="aiadmin-system-row">

              <span>Yapay zekâ sağlayıcısı</span>

              <strong>OpenAI</strong>

            </div>

            <div className="aiadmin-system-row">

              <span>Platform sürümü</span>

              <strong>V7.0</strong>

            </div>

            <div className="aiadmin-system-row">

              <span>WhatsApp AI</span>

              <strong>V10.0 — Planlanıyor</strong>

            </div>

            <div className="aiadmin-system-row">

              <span>Veritabanı ayarı</span>

              <strong>

                {

                  data?.settings?.enabled

                    ? "Aktif"

                    : "Pasif"

                }

              </strong>

            </div>

            <div className="aiadmin-warning">

              OpenAI bağlantısı bu panelden
              doğrulanmaz. Edge Function test modu
              ve API erişimi ayrı olarak kontrol edilir.

            </div>

          </section>


          <section className="aiadmin-card">

            <h2>Günlük Site Kullanımı</h2>

            <div className="aiadmin-usage-number">

              {formatNumber(data?.today_usage)}

              <small>

                / {

                  formatNumber(
                    data?.settings?.global_daily_limit
                  )

                }

              </small>

            </div>

            <div className="aiadmin-progress">

              <div style={{

                width: `${usagePercent}%`

              }} />

            </div>

            <p className="aiadmin-muted">

              Günlük kullanım: %{usagePercent.toFixed(1)}

              — UTC saatine göre hesaplanır.

            </p>

          </section>


          <UsageChart

            history={data?.usage_history || []}

          />

        </>

      )}


      {/* AI AYARLARI */}

      {tab === "settings" && (

        <form

          className="aiadmin-card"

          onSubmit={saveSettings}

        >

          <h2>⚙️ Yapay Zekâ Ayarları</h2>

          <p className="aiadmin-muted">

            Buradan site içindeki yapay zekâ
            asistanını yönetebilirsiniz.

          </p>

          <label className="aiadmin-switch">

            <div>

              <strong>

                Yapay Zekâ Asistanı

              </strong>

              <small>

                CAN SOCIAL AI sistemini aç veya kapat.

              </small>

            </div>

            <input

              type="checkbox"

              checked={settings.enabled}

              disabled={busy}

              onChange={e =>

                setSettings(old => ({

                  ...old,

                  enabled: e.target.checked

                }))

              }

            />

          </label>


          <label>Asistan Adı</label>

          <input

            required

            maxLength={80}

            disabled={busy}

            value={settings.assistant_name}

            onChange={e =>

              setSettings(old => ({

                ...old,

                assistant_name: e.target.value

              }))

            }

          />


          <label>

            Kullanıcı Başına Günlük Mesaj Limiti

          </label>

          <input

            type="number"

            required

            min={1}

            max={100}

            disabled={busy}

            value={settings.daily_limit}

            onChange={e =>

              setSettings(old => ({

                ...old,

                daily_limit: e.target.value

              }))

            }

          />

          <small className="aiadmin-muted">

            İzin verilen aralık: 1–100 mesaj.

          </small>


          <label>

            Site Geneli Günlük İstek Limiti

          </label>

          <input

            type="number"

            required

            min={1}

            max={1000}

            disabled={busy}

            value={settings.global_daily_limit}

            onChange={e =>

              setSettings(old => ({

                ...old,

                global_daily_limit:
                  e.target.value

              }))

            }

          />

          <small className="aiadmin-muted">

            İzin verilen aralık: 1–1000 istek.

          </small>


          <div className="aiadmin-warning">

            OpenAI API kullanımının ücretli
            olabileceğini unutmayın.
            Günlük istek sınırı aylık
            harcama garantisi değildir.

          </div>


          <button

            type="submit"

            className="aiadmin-primary"

            disabled={busy}

          >

            {

              busy

                ? "Kaydediliyor..."

                : "💾 AI Ayarlarını Kaydet"

            }

          </button>

        </form>

      )}


      {/* BILGI KUTUPHANESI */}

      {tab === "knowledge" && (

        <>

          <section className="aiadmin-card">

            <div className="aiadmin-section-heading">

              <div>

                <h2>🧠 Bilgi Kütüphanesi</h2>

                <p>

                  {knowledge.length} kayıt —

                  {activeKnowledge} aktif

                </p>

              </div>

              <button

                className="aiadmin-primary"

                disabled={busy}

                onClick={newKnowledge}

              >

                ＋ Yeni Bilgi

              </button>

            </div>

            <p className="aiadmin-muted">

              Buradaki aktif bilgiler yapay zekâya
              destek bilgisi olarak gönderilir.
              Parola, API anahtarı veya kişisel
              kullanıcı bilgileri eklemeyin.

            </p>

            <div className="aiadmin-filter">

              <input

                placeholder="Bilgi kütüphanesinde ara..."

                value={search}

                onChange={e => setSearch(e.target.value)}

              />

              <select

                value={filter}

                onChange={e => setFilter(e.target.value)}

              >

                <option value="all">

                  Bütün Bilgiler

                </option>

                <option value="active">

                  Aktif Bilgiler

                </option>

                <option value="inactive">

                  Pasif Bilgiler

                </option>

              </select>

            </div>

          </section>


          <div className="aiadmin-knowledge-list">

            {!filteredKnowledge.length && (

              <section className="aiadmin-card">

                Bilgi kaydı bulunamadı.

              </section>

            )}


            {filteredKnowledge.map(item => (

              <article

                key={item.id}

                className="aiadmin-knowledge-item"

              >

                <div className="aiadmin-section-heading">

                  <h3>{item.title}</h3>

                  <span className={

                    "aiadmin-status " +

                    (item.active ? "online" : "offline")

                  }>

                    {

                      item.active

                        ? "AKTİF"

                        : "PASİF"

                    }

                  </span>

                </div>


                <div className="aiadmin-knowledge-content">

                  {item.content}

                </div>


                <small className="aiadmin-muted">

                  {item.content.length} karakter

                </small>


                <div className="aiadmin-actions">

                  <button

                    disabled={busy}

                    onClick={() => editKnowledge(item)}

                  >

                    ✎ Düzenle

                  </button>


                  <button

                    disabled={busy}

                    onClick={() => toggleKnowledge(item)}

                  >

                    {

                      item.active

                        ? "Pasifleştir"

                        : "Etkinleştir"

                    }

                  </button>


                  <button

                    className="aiadmin-danger"

                    disabled={busy}

                    onClick={() => deleteKnowledge(item)}

                  >

                    🗑 Sil

                  </button>

                </div>

              </article>

            ))}

          </div>

        </>

      )}


      {/* KULLANIM ISTATISTIKLERI */}

      {tab === "usage" && (

        <>

          <div className="aiadmin-stats">

            <StatCard

              icon="⚡"

              title="Bugünkü İstek"

              value={data?.today_usage}

              description="UTC günlük kullanım"

            />

            <StatCard

              icon="🎯"

              title="Kalan Site Hakkı"

              value={Math.max(

                0,

                Number(
                  data?.settings?.global_daily_limit || 0
                ) -

                Number(data?.today_usage || 0)

              )}

              description="Bugün kalan istek"

            />

            <StatCard

              icon="✉️"

              title="Toplam Mesaj"

              value={data?.total_messages}

              description="Veritabanında kayıtlı mesajlar"

            />

          </div>


          <UsageChart

            history={data?.usage_history || []}

          />


          <section className="aiadmin-card">

            <h2>Günlük Kullanım Kayıtları</h2>

            <div className="aiadmin-table-wrap">

              <table className="aiadmin-table">

                <thead>

                  <tr>

                    <th>Tarih (UTC)</th>

                    <th>İstek Sayısı</th>

                  </tr>

                </thead>

                <tbody>

                  {

                    [...(data?.usage_history || [])]

                      .reverse()

                      .map(item => (

                        <tr key={item.usage_date}>

                          <td>{item.usage_date}</td>

                          <td>

                            {formatNumber(item.message_count)}

                          </td>

                        </tr>

                      ))

                  }

                </tbody>

              </table>

            </div>

            {!data?.usage_history?.length && (

              <p className="aiadmin-muted">

                Henüz kullanım kaydı bulunmuyor.

              </p>

            )}

            <a

              className="aiadmin-link"

              href="https://platform.openai.com/usage"

              target="_blank"

              rel="noopener noreferrer"

            >

              OpenAI gerçek API maliyetlerini görüntüle ↗

            </a>

          </section>

        </>

      )}


      {/* BILGI DUZENLEME MODALI */}

      {editorOpen && (

        <div className="aiadmin-modal-backdrop">

          <form

            className="aiadmin-modal"

            onSubmit={saveKnowledge}

            role="dialog"

            aria-modal="true"

            aria-label="Yapay zekâ bilgi düzenleyicisi"

          >

            <div className="aiadmin-section-heading">

              <h2>

                {

                  editor.id

                    ? "Bilgiyi Düzenle"

                    : "Yapay Zekâya Yeni Bilgi Öğret"

                }

              </h2>

              <button

                type="button"

                disabled={busy}

                onClick={() => setEditorOpen(false)}

              >

                ✕

              </button>

            </div>


            {error && (

              <div className="aiadmin-error">

                {error}

              </div>

            )}


            <label>Bilgi Başlığı</label>

            <input

              required

              maxLength={150}

              disabled={busy}

              value={editor.title}

              placeholder="Örnek: CAN SOCIAL Müzik Sistemi"

              onChange={e =>

                setEditor(old => ({

                  ...old,

                  title: e.target.value

                }))

              }

            />


            <label>Bilgi İçeriği</label>

            <textarea

              required

              maxLength={5000}

              disabled={busy}

              value={editor.content}

              placeholder="Asistanın bilmesini istediğiniz doğrulanmış bilgileri yazın..."

              onChange={e =>

                setEditor(old => ({

                  ...old,

                  content: e.target.value

                }))

              }

            />


            <small className="aiadmin-muted">

              {editor.content.length}/5000 karakter

            </small>


            <label className="aiadmin-switch">

              <div>

                <strong>Bilgiyi Etkinleştir</strong>

                <small>

                  Asistan bu bilgiyi kullanabilsin.

                </small>

              </div>

              <input

                type="checkbox"

                checked={editor.active}

                disabled={busy}

                onChange={e =>

                  setEditor(old => ({

                    ...old,

                    active: e.target.checked

                  }))

                }

              />

            </label>


            <button

              type="submit"

              className="aiadmin-primary"

              disabled={

                busy ||

                !editor.title.trim() ||

                !editor.content.trim()

              }

            >

              {

                busy

                  ? "Kaydediliyor..."

                  : "💾 Bilgiyi Kaydet"

              }

            </button>


            <button

              type="button"

              disabled={busy}

              onClick={() => setEditorOpen(false)}

            >

              Vazgeç

            </button>

          </form>

        </div>

      )}


      <footer className="aiadmin-footer">

        <strong>CAN SOCIAL AI ADMIN V1.0</strong>

        <br />

        CAN SOFTWARE OFFICIAL

        <br />

        POWERED BY OPENAI

        <br />

        Kurucu: Ahmet Utku Can

      </footer>

    </section>

  );

}

// ==========================================
// CAN SOCIAL AI ADMIN V1.0
// END OF FILE
// ==========================================
