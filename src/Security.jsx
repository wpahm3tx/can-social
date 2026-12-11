
import React, {
  useEffect,
  useState
} from "react";

import "./V7.css";


// CAN SOCIAL V7.0
// SECURITY AND TWO FACTOR AUTHENTICATION


export default function Security({ db }) {

  const [factors, setFactors] = useState([]);
  const [enrollment, setEnrollment] = useState(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {

    setLoading(true);

    try {

      const result =
        await db.auth.mfa.listFactors();

      if (result.error) {
        throw result.error;
      }

      setFactors(result.data?.all || []);

    } catch (e) {

      setError(e.message);

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {
    load();
  }, [db]);


  // IKI ASAMALI DOGRULAMA OLUSTUR

  async function enroll() {

    if (busy || enrollment) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const result =
        await db.auth.mfa.enroll({

          factorType: "totp",

          friendlyName:
            "CAN SOCIAL " + Date.now()

        });

      if (result.error) {
        throw result.error;
      }

      setEnrollment(result.data);
      setCode("");

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }


  // DOGRULAMA KODUNU KONTROL ET

  async function verify(e) {

    e.preventDefault();

    if (busy || !enrollment) return;

    if (!/^\d{6}$/.test(code)) {

      setError(
        "6 haneli doğrulama kodunu gir."
      );

      return;

    }

    setBusy(true);
    setError("");

    try {

      const result =
        await db.auth.mfa.challengeAndVerify({

          factorId: enrollment.id,
          code

        });

      if (result.error) {
        throw result.error;
      }

      setEnrollment(null);
      setCode("");

      setNotice(
        "İki aşamalı doğrulama etkinleştirildi."
      );

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }


  // DOGRULAMA CIHAZINI KALDIR

  async function remove(factor) {

    if (busy) return;

    if (!window.confirm(
      "Bu doğrulama cihazı kaldırılsın mı?"
    )) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {

      const result =
        await db.auth.mfa.unenroll({

          factorId: factor.id

        });

      if (result.error) {
        throw result.error;
      }

      if (enrollment?.id === factor.id) {

        setEnrollment(null);
        setCode("");

      }

      const refreshed =
        await db.auth.refreshSession();

      if (refreshed.error) {
        throw refreshed.error;
      }

      setNotice(
        "Doğrulama cihazı kaldırıldı."
      );

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }


  const enabled = factors.some(
    item => item.status === "verified"
  );


  return (

    <section className="card cs7-settings">

      <header>

        <small>CAN SOCIAL SECURITY</small>

        <h2>🔐 Hesap Güvenliği</h2>

        <p>
          İki aşamalı doğrulama ile
          hesabını koruma altına al.
        </p>

      </header>


      <div
        className={
          enabled
            ? "cs7-success"
            : "cs7-warning"
        }
      >

        {enabled
          ? "İki aşamalı doğrulama etkin."
          : "İki aşamalı doğrulama kapalı."}

      </div>


      {error && (

        <div className="cs7-error">
          {error}
        </div>

      )}


      {notice && (

        <div className="cs7-success">
          {notice}
        </div>

      )}


      {loading && (

        <p>
          Güvenlik ayarları yükleniyor...
        </p>

      )}


      {!loading && !enrollment && (

        <button
          disabled={busy}
          onClick={enroll}
        >

          {busy
            ? "İşleniyor..."
            : "Doğrulama Cihazı Ekle"}

        </button>

      )}


      {/* QR KOD KURULUMU */}

      {enrollment && (

        <form
          className="card cs7-settings"
          onSubmit={verify}
        >

          <h3>Authenticator Kurulumu</h3>

          <p>
            Google Authenticator veya
            Microsoft Authenticator
            uygulamasını aç.
          </p>

          <p>
            Aşağıdaki QR kodu okut.
          </p>

          {enrollment.totp?.qr_code && (

            <img

              src={enrollment.totp.qr_code}

              alt="Authenticator QR kodu"

              style={{
                width: 220,
                height: 220,
                background: "#ffffff",
                padding: 10,
                borderRadius: 12,
                alignSelf: "center"
              }}

            />

          )}


          <details>

            <summary>
              QR kod okutamıyorum
            </summary>

            <p>
              Bu kurulum anahtarını
              Authenticator uygulamana gir.
            </p>

            <code
              style={{
                overflowWrap: "anywhere",
                userSelect: "all"
              }}
            >

              {enrollment.totp?.secret}

            </code>

            <p>
              Kurulum anahtarını kimseyle paylaşma.
            </p>

          </details>


          <label>

            6 Haneli Doğrulama Kodu

            <input

              value={code}

              inputMode="numeric"

              autoComplete="one-time-code"

              maxLength={6}

              placeholder="000000"

              required

              onChange={e =>

                setCode(
                  e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6)
                )

              }

            />

          </label>


          <button
            type="submit"
            disabled={busy || code.length !== 6}
          >

            {busy
              ? "Doğrulanıyor..."
              : "Doğrula ve Etkinleştir"}

          </button>


          <button

            type="button"

            className="ghost"

            disabled={busy}

            onClick={() => remove(enrollment)}

          >

            Kurulumu İptal Et

          </button>

        </form>

      )}


      {/* KAYITLI CIHAZLAR */}

      <section className="card">

        <h3>Kayıtlı Doğrulama Cihazları</h3>

        {!loading && !factors.length && (

          <p>
            Kayıtlı cihaz bulunamadı.
          </p>

        )}


        {factors.map(factor => (

          <div

            key={factor.id}

            style={{
              padding: 15,
              borderBottom:
                "1px solid rgba(255,255,255,.10)"
            }}

          >

            <strong>

              {factor.friendly_name ||
                "Authenticator"}

            </strong>

            <p>

              {factor.status === "verified"
                ? "✅ Doğrulanmış"
                : "Doğrulama bekliyor"}

            </p>


            <button

              className="ghost"

              disabled={busy}

              onClick={() => remove(factor)}

            >

              Cihazı Kaldır

            </button>

          </div>

        ))}

      </section>


      <footer>

        <small>

          CAN SOCIAL V7.0 — SECURITY SYSTEM

        </small>

      </footer>

    </section>

  );

}



// GIRIS SIRASINDA MFA KONTROLU

export function MFAGate({
  db,
  children,
  logo
}) {

  const [status, setStatus] =
    useState("loading");

  const [factors, setFactors] =
    useState([]);

  const [factorId, setFactorId] =
    useState("");

  const [code, setCode] =
    useState("");

  const [error, setError] =
    useState("");

  const [busy, setBusy] =
    useState(false);


  async function check() {

    setStatus("loading");
    setError("");

    try {

      const result =
        await db.auth.mfa
          .getAuthenticatorAssuranceLevel();

      if (result.error) {
        throw result.error;
      }

      const current =
        result.data?.currentLevel;

      const next =
        result.data?.nextLevel;

      if (
        next === "aal2" &&
        current !== "aal2"
      ) {

        const list =
          await db.auth.mfa.listFactors();

        if (list.error) {
          throw list.error;
        }

        const verified = (
          list.data?.totp || []
        ).filter(

          factor =>
            factor.status === "verified"

        );

        if (!verified.length) {

          throw new Error(
            "Doğrulama cihazı bulunamadı."
          );

        }

        setFactors(verified);

        setFactorId(verified[0].id);

        setStatus("verify");

        return;

      }

      setStatus("ready");

    } catch (e) {

      setError(e.message);

      setStatus("error");

    }

  }


  useEffect(() => {

    check();

  }, [db]);


  async function verify(e) {

    e.preventDefault();

    if (
      busy ||
      !factorId ||
      !/^\d{6}$/.test(code)
    ) return;

    setBusy(true);
    setError("");

    try {

      const result =
        await db.auth.mfa.challengeAndVerify({

          factorId,
          code

        });

      if (result.error) {
        throw result.error;
      }

      const assurance =
        await db.auth.mfa
          .getAuthenticatorAssuranceLevel();

      if (assurance.error) {
        throw assurance.error;
      }

      if (
        assurance.data?.currentLevel !== "aal2"
      ) {

        throw new Error(
          "Güvenli oturum doğrulanamadı."
        );

      }

      setCode("");

      setStatus("ready");

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }


  async function logout() {

    setBusy(true);

    try {

      const result = await db.auth.signOut();

      if (result.error) {
        throw result.error;
      }

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }


  if (status === "ready") {

    return children;

  }


  return (

    <main
      className="cs7-mfa-screen"

      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 20
      }}

    >

      <section

        className="card cs7-settings"

        style={{
          width: "100%",
          maxWidth: 430,
          padding: 30
        }}

      >

        {logo && (

          <img

            src={logo}

            alt="CAN SOCIAL"

            style={{
              width: 90,
              height: 90,
              borderRadius: "50%",
              objectFit: "cover",
              margin: "0 auto"
            }}

          />

        )}


        <h2>CAN SOCIAL SECURITY</h2>


        {status === "loading" && (

          <p>
            Güvenli oturum kontrol ediliyor...
          </p>

        )}


        {error && (

          <div className="cs7-error">
            {error}
          </div>

        )}


        {status === "error" && (

          <button
            onClick={check}
            disabled={busy}
          >

            Tekrar Dene

          </button>

        )}


        {status === "verify" && (

          <form
            className="cs7-settings"
            onSubmit={verify}
          >

            <h3>
              🔐 İki Aşamalı Doğrulama
            </h3>

            <p>
              Authenticator uygulamandaki
              6 haneli kodu gir.
            </p>


            {factors.length > 1 && (

              <select

                value={factorId}

                onChange={e =>
                  setFactorId(e.target.value)
                }

              >

                {factors.map(factor => (

                  <option
                    key={factor.id}
                    value={factor.id}
                  >

                    {factor.friendly_name ||
                      "Authenticator"}

                  </option>

                ))}

              </select>

            )}


            <input

              value={code}

              autoComplete="one-time-code"

              inputMode="numeric"

              maxLength={6}

              placeholder="000000"

              required

              style={{
                textAlign: "center",
                fontSize: 28,
                letterSpacing: 8
              }}

              onChange={e =>

                setCode(

                  e.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6)

                )

              }

            />


            <button

              type="submit"

              disabled={
                busy || code.length !== 6
              }

            >

              {busy
                ? "Doğrulanıyor..."
                : "Güvenli Giriş Yap"}

            </button>

          </form>

        )}


        <button

          className="ghost"

          disabled={busy}

          onClick={logout}

        >

          Çıkış Yap

        </button>


        <small>

          CAN SOFTWARE OFFICIAL — V7.0

        </small>

      </section>

    </main>

  );

}
