
import React, { useEffect, useState } from "react";
import "./LegalCenter.css";

const REQUEST_TYPES = [
  ["access", "Kişisel verilerime erişim"],
  ["correction", "Kişisel verilerimi düzeltme"],
  ["deletion", "Kişisel verilerimi silme"],
  ["account_deletion", "Hesabımı silme"],
  ["transfer_information", "Veri aktarımı hakkında bilgi"],
  ["objection", "Veri işleme işlemine itiraz"],
  ["consent_withdrawal", "Açık rızamı geri çekme"],
  ["other", "Diğer başvurular"]
];

const STATUS = {
  pending: "Bekliyor",
  reviewing: "İnceleniyor",
  completed: "Tamamlandı",
  rejected: "Reddedildi"
};

export default function LegalCenter({
  db,
  user,
  onClose
}) {

  const [tab, setTab] = useState("documents");
  const [docs, setDocs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [requests, setRequests] = useState([]);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [type, setType] = useState("access");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const result = await db
        .from("social_legal_documents")
        .select("*")
        .eq("active", true)
        .order("title");

      if (result.error) throw result.error;

      setDocs(result.data || []);

      if (!user?.id) return;

      const consent = await db
        .from("social_privacy_consents")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (consent.error) throw consent.error;

      setAnalytics(consent.data?.analytics === true);
      setMarketing(consent.data?.marketing === true);

      const history = await db
        .from("social_data_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", {
          ascending: false
        });

      if (history.error) throw history.error;

      setRequests(history.data || []);

    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setRequests([]);
    setAnalytics(false);
    setMarketing(false);
    load();
  }, [db, user?.id]);

  async function savePrivacy(
    nextAnalytics = analytics,
    nextMarketing = marketing
  ) {

    if (busy || !user?.id) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const result = await db.rpc(
        "social_save_privacy_consents",
        {
          p_analytics: nextAnalytics,
          p_marketing: nextMarketing
        }
      );

      if (result.error) throw result.error;

      setAnalytics(nextAnalytics);
      setMarketing(nextMarketing);

      setNotice(
        "Gizlilik tercihleriniz kaydedildi."
      );

    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendRequest(e) {

    e.preventDefault();

    if (
      busy ||
      !user?.id ||
      !message.trim()
    ) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const result = await db.rpc(
        "social_create_data_request",
        {
          p_type: type,
          p_message: message.trim()
        }
      );

      if (result.error) throw result.error;

      setMessage("");

      setNotice(
        "Başvurunuz kaydedildi. Başvuru numarası: "
        + result.data
      );

      setTab("history");

      await load();

    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (

    <section className="legal-center">

      <header className="legal-header">

        <small>CAN SOFTWARE OFFICIAL</small>

        <h1>CAN SOCIAL LEGAL CENTER</h1>

        <p>
          Yasal Bilgilendirme ve Gizlilik Merkezi
        </p>

        {onClose && (
          <button onClick={onClose}>
            Kapat
          </button>
        )}

      </header>

      <nav className="legal-nav">

        <button
          className={tab === "documents" ? "active" : ""}
          onClick={() => {
            setSelected(null);
            setTab("documents");
          }}
        >
          Yasal Belgeler
        </button>

        {user?.id && (
          <>
            <button
              className={tab === "privacy" ? "active" : ""}
              onClick={() => setTab("privacy")}
            >
              Gizlilik
            </button>

            <button
              className={tab === "request" ? "active" : ""}
              onClick={() => setTab("request")}
            >
              KVKK Başvurusu
            </button>

            <button
              className={tab === "history" ? "active" : ""}
              onClick={() => setTab("history")}
            >
              Başvurularım
            </button>
          </>
        )}

      </nav>

      {error && (
        <div className="legal-error">
          {error}
        </div>
      )}

      {notice && (
        <div className="legal-success">
          {notice}
        </div>
      )}

      {loading && (
        <p>Yükleniyor...</p>
      )}

      {tab === "documents" && (

        <section className="legal-card">

          {selected ? (

            <>

              <button onClick={() => setSelected(null)}>
                ← Geri Dön
              </button>

              <h2>{selected.title}</h2>

              <small>
                Belge sürümü: {selected.version}
              </small>

              <article className="legal-document">
                {selected.content}
              </article>

            </>

          ) : (

            <>

              <h2>Yasal Belgeler</h2>

              {!loading && !docs.length && (
                <p>
                  Yasal belgeler henüz yayımlanmamıştır.
                </p>
              )}

              {docs.map(doc => (

                <button
                  key={doc.id}
                  className="legal-document-button"
                  onClick={() => setSelected(doc)}
                >
                  {doc.title}
                </button>

              ))}

            </>

          )}

        </section>

      )}

      {tab === "privacy" && user?.id && (

        <section className="legal-card">

          <h2>Gizlilik Tercihleri</h2>

          <p>
            İsteğe bağlı analiz izinlerinizi
            istediğiniz zaman değiştirebilirsiniz.
          </p>

          <label className="legal-switch">

            <span>
              İsteğe bağlı ziyaret analizi
            </span>

            <input
              type="checkbox"
              disabled={loading || busy}
              checked={analytics}
              onChange={e =>
                setAnalytics(e.target.checked)
              }
            />

          </label>

          <button
            disabled={busy || loading}
            onClick={() => savePrivacy(analytics, false)}
          >
            Tercihlerimi Kaydet
          </button>

          <button
            disabled={busy || loading}
            onClick={() => savePrivacy(false, false)}
          >
            İsteğe Bağlı İzinleri Reddet
          </button>

          <p className="legal-muted">
            Pazarlama amaçlı izinler bu sürümde
            kullanılmamaktadır.
          </p>

        </section>

      )}

      {tab === "request" && user?.id && (

        <form
          className="legal-card"
          onSubmit={sendRequest}
        >

          <h2>Kişisel Veri Başvurusu</h2>

          <label>Başvuru Türü</label>

          <select
            value={type}
            onChange={e =>
              setType(e.target.value)
            }
          >

            {REQUEST_TYPES.map(([id, title]) => (

              <option key={id} value={id}>
                {title}
              </option>

            ))}

          </select>

          {type === "account_deletion" && (

            <div className="legal-warning">
              Bu işlem hesap silme başvurusu
              oluşturur. Hesabınız anında silinmez.
            </div>

          )}

          <textarea
            required
            maxLength={3000}
            placeholder="Başvurunuzu açıklayın..."
            value={message}
            onChange={e =>
              setMessage(e.target.value)
            }
          />

          <small>
            {message.length}/3000
          </small>

          <p className="legal-muted">
            Parolanızı veya gereksiz hassas
            kişisel bilgilerinizi yazmayın.
          </p>

          <button
            type="submit"
            disabled={busy || !message.trim()}
          >
            {busy
              ? "Gönderiliyor..."
              : "Başvuruyu Gönder"}
          </button>

        </form>

      )}

      {tab === "history" && user?.id && (

        <section className="legal-card">

          <h2>Başvurularım</h2>

          {!requests.length && (
            <p>Henüz başvurunuz bulunmuyor.</p>
          )}

          {requests.map(request => (

            <article
              className="legal-request"
              key={request.id}
            >

              <h3>
                {
                  REQUEST_TYPES.find(
                    item => item[0] === request.request_type
                  )?.[1] || request.request_type
                }
              </h3>

              <small>
                {new Date(request.created_at)
                  .toLocaleString("tr-TR")}
              </small>

              <p>
                Durum: {STATUS[request.status]}
              </p>

              <p>{request.message}</p>

              {request.response && (

                <div className="legal-response">

                  <strong>Yönetici Cevabı</strong>

                  <p>{request.response}</p>

                </div>

              )}

            </article>

          ))}

        </section>

      )}

      <footer className="legal-footer">

        CAN SOCIAL V7.0
        <br />
        CAN SOFTWARE OFFICIAL
        <br />
        Kurucu: Ahmet Utku Can

      </footer>

    </section>

  );

}
