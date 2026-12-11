
import React, { useEffect, useState } from "react";
import "./LegalCenter.css";

const STATUSES = [
  ["pending", "Bekliyor"],
  ["reviewing", "İnceleniyor"],
  ["completed", "Tamamlandı"],
  ["rejected", "Reddedildi"]
];

export default function LegalAdmin({ db }) {

  const [allowed, setAllowed] = useState(null);
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("reviewing");
  const [response, setResponse] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {

    try {

      const result = await db.rpc(
        "social_legal_admin_requests"
      );

      if (result.error) throw result.error;

      setRequests(result.data || []);

    } catch (e) {

      setError(e.message);

    }

  }

  useEffect(() => {

    let active = true;

    async function checkPermission() {

      try {

        const result = await db.rpc(
          "social_has_permission",
          { p_permission: "legal" }
        );

        if (!active) return;

        if (result.error) throw result.error;

        setAllowed(result.data === true);

        if (result.data === true) {
          await load();
        }

      } catch (e) {

        if (active) {
          setError(e.message);
          setAllowed(false);
        }

      }

    }

    checkPermission();

    return () => {
      active = false;
    };

  }, [db]);

  function open(request) {

    setSelected(request);
    setStatus(request.status);
    setResponse(request.response || "");
    setNotice("");
    setError("");

  }

  async function reply(e) {

    e.preventDefault();

    if (
      busy ||
      !selected ||
      !response.trim()
    ) return;

    setBusy(true);
    setNotice("");
    setError("");

    try {

      const result = await db.rpc(
        "social_legal_admin_reply",
        {
          p_request: selected.id,
          p_status: status,
          p_response: response.trim()
        }
      );

      if (result.error) throw result.error;

      setSelected(null);
      setResponse("");
      setNotice("Başvuru cevabı kaydedildi.");

      await load();

    } catch (e) {

      setError(e.message);

    } finally {

      setBusy(false);

    }

  }

  if (allowed === null) {
    return <p>Yetkiler kontrol ediliyor...</p>;
  }

  if (!allowed) {

    return (

      <section className="legal-card">

        <h2>Yetkisiz Erişim</h2>

        <p>{error || "Yönetim yetkiniz bulunmuyor."}</p>

      </section>

    );

  }

  const filtered = requests.filter(
    request =>
      filter === "all" ||
      request.status === filter
  );

  return (

    <section className="legal-center">

      <header className="legal-header">

        <small>CAN SOFTWARE OFFICIAL</small>

        <h1>LEGAL ADMIN PANEL</h1>

        <p>KVKK Başvuru Yönetim Merkezi</p>

      </header>

      <div className="legal-stats">

        {STATUSES.map(([id, title]) => (

          <article className="legal-card" key={id}>

            <small>{title}</small>

            <h2>
              {requests.filter(
                request => request.status === id
              ).length}
            </h2>

          </article>

        ))}

      </div>

      {error && (
        <div className="legal-error">{error}</div>
      )}

      {notice && (
        <div className="legal-success">{notice}</div>
      )}

      <section className="legal-card">

        <h2>Başvurular</h2>

        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
        >

          <option value="all">Bütün Başvurular</option>

          {STATUSES.map(([id, title]) => (

            <option key={id} value={id}>
              {title}
            </option>

          ))}

        </select>

        <button disabled={busy} onClick={load}>
          Yenile
        </button>

        {!filtered.length && (
          <p>Başvuru bulunamadı.</p>
        )}

        {filtered.map(request => (

          <article
            className="legal-request"
            key={request.id}
          >

            <h3>
              @{request.username || "hesap"}
            </h3>

            <p>Tür: {request.request_type}</p>

            <p>
              Durum: {
                STATUSES.find(
                  item => item[0] === request.status
                )?.[1]
              }
            </p>

            <small>

              {new Date(request.created_at)
                .toLocaleString("tr-TR")}

            </small>

            <p>{request.message}</p>

            <button
              disabled={busy}
              onClick={() => open(request)}
            >
              İncele ve Cevapla
            </button>

          </article>

        ))}

      </section>

      {selected && (

        <form
          className="legal-card"
          onSubmit={reply}
        >

          <h2>Başvuru Cevaplama</h2>

          <p>
            Kullanıcı: @{selected.username}
          </p>

          <p>{selected.message}</p>

          <label>Başvuru Durumu</label>

          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
          >

            {STATUSES.map(([id, title]) => (

              <option key={id} value={id}>
                {title}
              </option>

            ))}

          </select>

          <textarea
            required
            maxLength={5000}
            placeholder="Başvuruya cevabınızı yazın..."
            value={response}
            onChange={e => setResponse(e.target.value)}
          />

          <p className="legal-muted">
            Tamamlandı durumunu yalnızca gerekli
            işlem gerçekten gerçekleştirildiyse seçin.
          </p>

          <button type="submit" disabled={busy}>
            Cevabı Kaydet
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => setSelected(null)}
          >
            Vazgeç
          </button>

        </form>

      )}

    </section>

  );

}
