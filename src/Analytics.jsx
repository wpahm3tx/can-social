
import React, { useState, useEffect } from "react";
import "./V7.css";

const metrics = [
  ["users", "Gerçek Üyeler"],
  ["bots", "Otomatik Hesaplar"],
  ["new_users", "Yeni Üyeler"],
  ["visits", "Sayfa Görüntülemeleri"],
  ["visitors", "Benzersiz Üyeler"],
  ["recent_users", "Son 5 Dakikada Aktif"],
  ["posts", "Gönderiler"],
  ["stories", "Aktif Hikâyeler"],
  ["reels", "Reels"],
  ["messages", "Mesajlar"],
  ["music", "Müzikler"],
  ["mobile", "Mobil Görüntüleme"],
  ["desktop", "Bilgisayar Görüntüleme"]
];

export default function Analytics({ db }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      const result = await db.rpc(
        "social_site_stats",
        { p_days: days }
      );

      if (!active) return;

      if (result.error) {
        setData(null);
        setError(result.error.message);
      } else {
        setData(result.data);
        setError("");
      }

      setLoading(false);
    }

    setLoading(true);
    load();

    const timer = setInterval(load, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [db, days]);

  function download() {
    if (!data) return;

    const csv = metrics.map(([key, label]) =>
      label + ";" + Number(data[key] || 0)
    ).join("\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8"
      })
    );

    const a = document.createElement("a");
    a.href = url;
    a.download = "CAN-SOCIAL-ANALYTICS.csv";
    a.click();

    setTimeout(() =>
      URL.revokeObjectURL(url), 1000
    );
  }

  return (
    <section className="cs7-analytics">
      <h1>CAN SOCIAL ANALYTICS</h1>
      <small>YETKİLİ YÖNETİM MERKEZİ</small>

      <div className="actions">
        {[1, 7, 30, 365].map(d => (
          <button
            key={d}
            className={days === d ? "" : "ghost"}
            onClick={() => setDays(d)}
          >
            {d} Gün
          </button>
        ))}
      </div>

      {loading && <p>Yükleniyor...</p>}
      {error && <p className="message">{error}</p>}

      {data && (
        <>
          <div className="cs7-stats-grid">
            {metrics.map(([key, label]) => (
              <article key={key} className="card">
                <small>{label}</small>
                <h2>
                  {Number(data[key] || 0)
                    .toLocaleString("tr-TR")}
                </h2>
              </article>
            ))}
          </div>

          <section className="card">
            <h2>En Çok Ziyaret Edilen Sayfalar</h2>

            {(data.pages || []).map(p => (
              <div key={p.page}>
                <strong>{p.page}</strong>

                <progress
                  max={Math.max(1, data.visits)}
                  value={p.total}
                />

                <small>{p.total} görüntüleme</small>
              </div>
            ))}
          </section>

          <button onClick={download}>
            CSV Raporu İndir
          </button>
        </>
      )}
    </section>
  );
}
