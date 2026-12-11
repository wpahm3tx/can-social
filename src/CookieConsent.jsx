
import React, {
  useEffect,
  useState
} from "react";

import "./LegalCenter.css";

// CAN SOCIAL V7.0
// PRIVACY CONSENT SYSTEM

export default function CookieConsent({
  db,
  user,
  onLegal
}) {

  const [visible, setVisible] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {

    let active = true;

    setVisible(false);
    setAnalytics(false);
    setSettings(false);
    setError("");

    if (!user?.id) return;

    async function load() {

      try {

        const result = await db
          .from("social_privacy_consents")
          .select("analytics")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;

        if (result.error) {
          throw result.error;
        }

        if (!result.data) {

          setVisible(true);

        } else {

          setAnalytics(
            result.data.analytics === true
          );

        }

      } catch (e) {

        if (!active) return;

        setError(e.message);
        setVisible(true);

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [db, user?.id]);

  async function save(allowAnalytics) {

    if (busy || !user?.id) return;

    setBusy(true);
    setError("");

    try {

      const result = await db.rpc(
        "social_save_privacy_consents",
        {

          p_analytics: allowAnalytics === true,

          p_marketing: false

        }
      );

      if (result.error) throw result.error;

      setAnalytics(allowAnalytics === true);
      setVisible(false);
      setSettings(false);

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }

  if (!visible || !user?.id) return null;

  return (

    <section
      className="legal-cookie-banner"
      role="region"
      aria-label="Gizlilik tercihleri"
    >

      <small>CAN SOCIAL PRIVACY</small>

      <h2>Gizlilik Tercihleriniz</h2>

      <p>
        Oturum açma ve hesap güvenliği için
        gerekli tarayıcı depolama işlemlerini
        kullanıyoruz.
      </p>

      <p>
        Site içindeki isteğe bağlı ziyaret
        analizlerine izin verebilir veya
        bunları reddedebilirsiniz.
      </p>

      <p>
        Tercihinizi daha sonra Yasal
        Bilgilendirme Merkezi üzerinden
        değiştirebilirsiniz.
      </p>

      {error && (

        <div className="legal-error">
          {error}
        </div>

      )}

      {settings && (

        <div className="legal-card">

          <label className="legal-switch">

            <span>
              Gerekli oturum işlemleri
            </span>

            <input
              type="checkbox"
              checked
              disabled
            />

          </label>

          <label className="legal-switch">

            <span>
              İsteğe bağlı ziyaret analizi
            </span>

            <input
              type="checkbox"
              checked={analytics}
              disabled={busy}
              onChange={e =>
                setAnalytics(e.target.checked)
              }
            />

          </label>

          <button
            disabled={busy}
            onClick={() => save(analytics)}
          >

            Tercihlerimi Kaydet

          </button>

        </div>

      )}

      <div className="legal-cookie-actions">

        <button
          disabled={busy}
          onClick={() => save(false)}
        >

          İsteğe Bağlı İzinleri Reddet

        </button>

        <button
          disabled={busy}
          onClick={() => save(true)}
        >

          Analizlere İzin Ver

        </button>

        <button
          disabled={busy}
          onClick={() => setSettings(!settings)}
        >

          Tercihleri Yönet

        </button>

        {onLegal && (

          <button
            disabled={busy}
            onClick={onLegal}
          >

            Yasal Bilgilendirme Merkezi

          </button>

        )}

      </div>

    </section>

  );

}
