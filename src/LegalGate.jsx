
import React, {
  useEffect,
  useState
} from "react";

import "./LegalCenter.css";

// CAN SOCIAL V7.0
// LEGAL ACCEPTANCE SYSTEM

export default function LegalGate({
  db,
  user,
  children,
  logo
}) {

  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState([]);
  const [accepted, setAccepted] = useState([]);
  const [termsChecked, setTermsChecked] = useState(false);
  const [noticeChecked, setNoticeChecked] = useState(false);
  const [opened, setOpened] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {

    setLoading(true);
    setError("");

    try {

      if (!user?.id) return;

      const result = await db
        .from("social_legal_documents")
        .select("id,document_type,title,version,content")
        .eq("active", true)
        .in("document_type", ["terms", "kvkk"]);

      if (result.error) throw result.error;

      setDocuments(result.data || []);

      const history = await db
        .from("social_legal_acceptances")
        .select("document_id,acceptance_type")
        .eq("user_id", user.id);

      if (history.error) throw history.error;

      setAccepted(history.data || []);

    } catch (e) {

      setError(e.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {

    setDocuments([]);
    setAccepted([]);
    setTermsChecked(false);
    setNoticeChecked(false);
    setOpened(null);

    load();

  }, [db, user?.id]);

  const terms = documents.find(
    item => item.document_type === "terms"
  );

  const notice = documents.find(
    item => item.document_type === "kvkk"
  );

  const termsRequired = Boolean(
    terms &&
    !accepted.some(
      item =>
        item.document_id === terms.id &&
        item.acceptance_type === "terms_acceptance"
    )
  );

  const noticePending = Boolean(
    notice &&
    !accepted.some(
      item =>
        item.document_id === notice.id &&
        item.acceptance_type === "notice_acknowledgement"
    )
  );

  async function accept() {

    if (busy || !user?.id) return;

    if (termsRequired && !termsChecked) return;

    setBusy(true);
    setError("");

    try {

      if (termsRequired) {

        const result = await db.rpc(
          "social_accept_legal",
          {
            p_document: terms.id
          }
        );

        if (result.error) throw result.error;

      }

      if (noticePending && noticeChecked) {

        const result = await db.rpc(
          "social_accept_legal",
          {
            p_document: notice.id
          }
        );

        if (result.error) throw result.error;

      }

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }

  if (!user?.id) return children;

  if (!loading && !error && !termsRequired) {

    return children;

  }

  return (

    <main
      className="legal-center"
      style={{
        minHeight: "100vh",
        maxWidth: 720,
        paddingTop: 30
      }}
    >

      <header className="legal-header">

        {logo && (
          <img
            src={logo}
            alt="CAN SOCIAL"
            style={{
              width: 90,
              height: 90,
              borderRadius: "50%"
            }}
          />
        )}

        <h1>CAN SOCIAL LEGAL CENTER</h1>

        <p>Yasal Bilgilendirme Merkezi</p>

      </header>

      {loading && (
        <p>Yasal belgeler kontrol ediliyor...</p>
      )}

      {error && (

        <section className="legal-card">

          <div className="legal-error">
            {error}
          </div>

          <button onClick={load} disabled={busy}>
            Tekrar Dene
          </button>

        </section>

      )}

      {!loading && termsRequired && (

        <section className="legal-card">

          <h2>Kullanım Koşulları</h2>

          <p>
            CAN SOCIAL kullanım koşullarını
            inceleyin.
          </p>

          {documents.map(doc => (

            <button
              key={doc.id}
              onClick={() => setOpened(doc)}
            >

              {doc.title} — V{doc.version}

            </button>

          ))}

          {opened && (

            <article className="legal-card">

              <h2>{opened.title}</h2>

              <div className="legal-document">
                {opened.content}
              </div>

              <button onClick={() => setOpened(null)}>
                Belgeyi Kapat
              </button>

            </article>

          )}

          {notice && (

            <article className="legal-document">

              <h3>KVKK Aydınlatma Metni</h3>

              {notice.content}

            </article>

          )}

          <label className="legal-switch">

            <span>
              Kullanım Koşullarını kabul ediyorum.
            </span>

            <input
              type="checkbox"
              checked={termsChecked}
              onChange={e =>
                setTermsChecked(e.target.checked)
              }
            />

          </label>

          {noticePending && (

            <label className="legal-switch">

              <span>
                KVKK Aydınlatma Metnini okudum.
                Bu işaretleme açık rıza değildir.
              </span>

              <input
                type="checkbox"
                checked={noticeChecked}
                onChange={e =>
                  setNoticeChecked(e.target.checked)
                }
              />

            </label>

          )}

          <button
            disabled={
              busy ||
              loading ||
              !termsChecked
            }
            onClick={accept}
          >

            {busy
              ? "Kaydediliyor..."
              : "Kabul Et ve Devam Et"}

          </button>

        </section>

      )}

      <button
        disabled={busy}
        onClick={async () => {

          const result = await db.auth.signOut();

          if (result.error) {
            setError(result.error.message);
          }

        }}
      >
        Çıkış Yap
      </button>

      <footer className="legal-footer">

        CAN SOCIAL V7.0
        <br />
        CAN SOFTWARE OFFICIAL

      </footer>

    </main>

  );

}
