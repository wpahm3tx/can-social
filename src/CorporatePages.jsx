
import React, {
  useState,
  useEffect
} from "react";

import RoleBadge from "./RoleBadge.jsx";

export default function CorporatePages({
  db,
  logo,
  onBack,
  onProfile
}) {

  const [tab, setTab] = useState("about");
  const [team, setTeam] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {

    let active = true;

    async function load() {

      try {

        const roles = await db.rpc(
          "social_public_roles"
        );

        if (roles.error) throw roles.error;

        const managers = (roles.data || []).filter(
          r => ["owner", "admin"].includes(r.role)
        );

        if (!managers.length) return;

        const profiles = await db
          .from("profiles")
          .select("id,username,full_name,avatar_url")
          .in(
            "id",
            managers.map(r => r.user_id)
          );

        if (profiles.error) throw profiles.error;

        if (!active) return;

        setTeam(
          (profiles.data || [])
            .map(p => ({
              ...p,
              role: managers.find(
                r => r.user_id === p.id
              )?.role
            }))
            .sort((a, b) =>
              Number(b.role === "owner") -
              Number(a.role === "owner")
            )
        );

      } catch (e) {

        if (active) setError(e.message);

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [db]);

  const pages = [

    ["about", "Hakkımızda"],
    ["team", "Yönetim Ekibi"],
    ["rules", "Topluluk Kuralları"],
    ["help", "Yardım Merkezi"],
    ["contact", "İletişim"]

  ];

  return (

    <section className="corporate-page">

      <div className="corporate-hero">

        <img
          src={logo}
          className="corporate-logo"
          alt="CAN SOCIAL"
        />

        <span className="eyebrow">
          CAN SOFTWARE TECHNOLOGIES
        </span>

        <h1>CAN <span>SOCIAL</span></h1>

        <p>Türkiye'den dünyaya.</p>

        <small>
          Paylaş · Keşfet · Bağlan
        </small>

        <button
          className="ghost"
          onClick={onBack}
        >
          Ana Sayfaya Dön
        </button>

      </div>

      <nav className="corporate-nav">

        {pages.map(([id, name]) => (

          <button
            key={id}
            className={tab === id ? "" : "ghost"}
            onClick={() => setTab(id)}
          >
            {name}
          </button>

        ))}

      </nav>

      {tab === "about" && (

        <article className="card">

          <span className="eyebrow">
            BİZ KİMİZ?
          </span>

          <h2>Sosyalleşmenin yeni nesli</h2>

          <p>
            CAN SOCIAL, CAN SOFTWARE tarafından
            geliştirilen bir sosyal medya platformudur.
          </p>

          <p>
            İnsanların içerik paylaşabileceği,
            yeni bağlantılar kurabileceği ve
            kendilerini ifade edebileceği modern
            bir dijital topluluk oluşturmayı
            hedefliyoruz.
          </p>

          <div className="corporate-features">

            {[
              ["01", "Paylaş", "Fotoğraf, video ve hikâyeler"],
              ["02", "Keşfet", "Yeni içerikler ve insanlar"],
              ["03", "Bağlan", "Mesajlaşma ve arkadaşlık"],
              ["04", "Dinle", "CAN SOCIAL MUSIC"]
            ].map(([number, title, body]) => (

              <div key={number}>

                <strong>{number}</strong>

                <h3>{title}</h3>

                <p>{body}</p>

              </div>

            ))}

          </div>

        </article>

      )}

      {tab === "team" && (

        <article className="card">

          <h2>Yönetim Ekibi</h2>

          <p>
            CAN SOCIAL yönetim kadrosu.
          </p>

          {error && (
            <p className="message">{error}</p>
          )}

          <div className="team-grid">

            {team.map(p => (

              <button
                className="team-card"
                key={p.id}
                onClick={() => onProfile?.(p.id)}
              >

                <img
                  src={p.avatar_url || logo}
                  alt="Yönetici"
                />

                <h3>{p.full_name || p.username}</h3>

                <small>@{p.username}</small>

                <RoleBadge
                  db={db}
                  userId={p.id}
                  role={p.role}
                />

              </button>

            ))}

          </div>

        </article>

      )}

      {tab === "rules" && (

        <article className="card">

          <h2>Topluluk Kuralları</h2>

          <p>
            Saygılı ve güvenli bir topluluk
            oluşturmak için aşağıdaki kurallara uyunuz.
          </p>

          <ol className="corporate-rules">

            <li>Diğer kullanıcılara saygılı davranın.</li>
            <li>Tehdit ve taciz içeren paylaşımlar yapmayın.</li>
            <li>İzinsiz kişisel bilgi paylaşmayın.</li>
            <li>Spam ve dolandırıcılıktan kaçının.</li>
            <li>Telif haklarına uygun içerik paylaşın.</li>
            <li>Başka kişilerin kimliğine bürünmeyin.</li>
            <li>Platformun güvenliğini tehdit etmeyin.</li>

          </ol>

        </article>

      )}

      {tab === "help" && (

        <article className="card">

          <h2>Yardım Merkezi</h2>

          {[
            [
              "Nasıl paylaşım yapabilirim?",
              "Oluştur bölümünden fotoğraf veya video seçerek paylaşım yapabilirsin."
            ],
            [
              "Nasıl kişi etiketlerim?",
              "Paylaşım hazırlarken Kişi Etiketle butonuna bas."
            ],
            [
              "Hikâyeler ne kadar görünür?",
              "Hikâyeler 24 saat boyunca görünür."
            ],
            [
              "Bir içeriği nasıl şikâyet ederim?",
              "Gönderinin menüsünden Şikâyet Et seçeneğini kullan."
            ],
            [
              "Profilimi nasıl düzenlerim?",
              "Profilim bölümünden Profili Düzenle butonuna bas."
            ]
          ].map(([question, answer]) => (

            <details key={question}>

              <summary>{question}</summary>

              <p>{answer}</p>

            </details>

          ))}

        </article>

      )}

      {tab === "contact" && (

        <article className="card">

          <h2>İletişim ve Destek</h2>

          <p>
            Sorun, öneri veya geri bildirimleriniz
            için CAN SOFTWARE ile iletişime geçin.
          </p>

          <a
            className="corporate-link"
            href="mailto:ahmet.utku.can1@gmail.com"
          >
            E-posta ile iletişim kur
          </a>

        </article>

      )}

      <footer className="corporate-footer">

        <strong>CAN SOCIAL</strong>

        <p>
          CAN SOFTWARE tarafından geliştirilmiştir.
        </p>

        <small>
          © 2026 CAN SOFTWARE · V6.0
        </small>

      </footer>

    </section>

  );

}
