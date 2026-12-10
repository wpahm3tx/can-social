
import React, {
  useState,
  useEffect
} from "react";

import "./Professional.css";

const metrics = [

  ["followers", "Takipçiler", "♙", false],
  ["following", "Takip Edilenler", "＋", false],
  ["posts", "Toplam Gönderi", "▣", false],
  ["reels", "Reels", "▶", false],
  ["likes", "Toplam Beğeni", "♥", false],
  ["comments", "Toplam Yorum", "✉", false],
  ["reposts", "Toplam Repost", "↻", false],
  ["profile_visits", "Profil Ziyaretleri", "◉", true],
  ["unique_visitors", "Benzersiz Ziyaretçi", "♟", true],
  ["live_count", "Canlı Yayınlar", "●", true]

];

function number(value) {

  return Number(value || 0)
    .toLocaleString("tr-TR");

}

export default function CreatorStudio({
  db,
  user,
  logo,
  onBusiness
}) {

  const [days, setDays] =
    useState(30);

  const [data, setData] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [reload, setReload] =
    useState(0);

  useEffect(() => {

    let active = true;

    async function load() {

      setLoading(true);
      setError("");
      setData(null);

      try {

        const result = await db.rpc(

          "social_creator_stats",

          {
            p_days: days
          }

        );

        if (result.error) {
          throw result.error;
        }

        if (active) {
          setData(result.data);
        }

      } catch (e) {

        if (active) {
          setError(e.message);
        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [db, user.id, days, reload]);

  function exportReport() {

    if (!data) return;

    const lines = [

      ["CAN SOCIAL CREATOR STUDIO", ""],

      ["Tarih aralığı", days + " gün"],

      ...metrics.map(([key, label]) => [

        label,

        Number(data[key] || 0)

      ])

    ];

    const csv = lines.map(row =>

      row.map(value =>

        '"' +
        String(value).replace(/"/g, '""') +
        '"'

      ).join(";")

    ).join("\n");

    const blob = new Blob(

      ["\uFEFF", csv],

      {
        type: "text/csv;charset=utf-8"
      }

    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;

    a.download =

      "CAN-SOCIAL-STUDIO-" +
      days + "-GUN.csv";

    a.click();

    setTimeout(() =>
      URL.revokeObjectURL(url),
      1000
    );

  }

  const visitRows = data?.daily_visits || [];

  const maxVisits = Math.max(

    1,

    ...visitRows.map(
      v => Number(v.count)
    )

  );

  return (

    <section className="cs-professional">

      <header className="cs-pro-hero">

        <img src={logo} alt="CAN SOCIAL"/>

        <div>

          <small>

            PROFESSIONAL ANALYTICS

          </small>

          <h1>

            CAN SOCIAL <span>STUDIO</span>

          </h1>

          <p>

            İçerik performansını analiz et.

          </p>

        </div>

      </header>

      <div className="cs-pro-toolbar">

        <div className="actions">

          {[7, 30, 90].map(d => (

            <button
              key={d}
              className={
                days === d
                  ? "cs-pro-selected"
                  : "ghost"
              }
              onClick={() => setDays(d)}
            >

              {d} Gün

            </button>

          ))}

        </div>

        <button
          className="ghost"
          onClick={() =>
            setReload(n => n + 1)
          }
        >

          Yenile

        </button>

        <button
          className="ghost"
          disabled={!data}
          onClick={exportReport}
        >

          CSV Raporu İndir

        </button>

      </div>

      {loading && (

        <p>İstatistikler yükleniyor...</p>

      )}

      {error && (

        <section className="card">

          <p className="message">

            {error}

          </p>

          <button onClick={onBusiness}>

            Profesyonel Hesap Ayarları

          </button>

        </section>

      )}

      {data && (

        <>

          <div className="cs-pro-grid">

            {metrics.map(
              ([key, label, icon, period]) => (

              <article
                className="cs-pro-stat"
                key={key}
              >

                <span className="cs-pro-stat-icon">

                  {icon}

                </span>

                <small>{label}</small>

                <strong>

                  {number(data[key])}

                </strong>

                <small>

                  {period
                    ? `Son ${days} gün`
                    : "Mevcut toplam"}

                </small>

              </article>

            ))}

          </div>

          <section className="cs-pro-chart">

            <h2>Profil Ziyaretleri</h2>

            <p>

              Son {days} günlük ziyaret dağılımı.

            </p>

            {!visitRows.length && (

              <p>

                Henüz profil ziyaret kaydı yok.

              </p>

            )}

            <div className="cs-pro-bars">

              {visitRows.map(v => (

                <div
                  key={v.day}
                  className="cs-pro-bar-row"
                >

                  <small>

                    {new Date(
                      v.day + "T00:00:00"
                    ).toLocaleDateString(
                      "tr-TR",
                      {
                        day: "numeric",
                        month: "short"
                      }
                    )}

                  </small>

                  <div className="cs-pro-bar-track">

                    <div
                      className="cs-pro-bar-fill"
                      style={{
                        width:
                          Number(v.count) /
                          maxVisits * 100 + "%"
                      }}
                    />

                  </div>

                  <strong>

                    {number(v.count)}

                  </strong>

                </div>

              ))}

            </div>

          </section>

          <section className="cs-pro-studio-link">

            <h2>Toplam Etkileşim</h2>

            <div className="cs-pro-total">

              {number(

                Number(data.likes || 0) +

                Number(data.comments || 0) +

                Number(data.reposts || 0)

              )}

            </div>

            <p>

              Mevcut beğeni, yorum ve repost
              kayıtlarının toplamı.

            </p>

          </section>

        </>

      )}

      <small>

        İstatistikler gerçek CAN SOCIAL
        veritabanı kayıtlarından hesaplanır.

      </small>

    </section>

  );

}
