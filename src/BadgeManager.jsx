
import React, { useState, useEffect } from "react";

export default function BadgeManager({ db, onClose }) {

  const [users, setUsers] = useState([]);
  const [badges, setBadges] = useState({});
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {

    try {

      setLoading(true);

      const permission = await db.rpc(
        "social_can_manage_badges"
      );

      if (permission.error) throw permission.error;

      if (!permission.data) {
        setAllowed(false);
        return;
      }

      setAllowed(true);

      const [profiles, result] = await Promise.all([

        db.from("profiles")
          .select("*")
          .order("username"),

        db.from("social_badges")
          .select("*")

      ]);

      if (profiles.error) throw profiles.error;
      if (result.error) throw result.error;

      const map = {};

      for (const item of result.data || []) {
        map[item.user_id] = item;
      }

      setUsers(profiles.data || []);
      setBadges(map);

    } catch (error) {

      setMessage(error.message);

    } finally {

      setLoading(false);

    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveBadge(userId, field) {

    setBusy(true);
    setMessage("");

    const old = badges[userId] || {
      founder_badge: false,
      admin_badge: false,
      blue_tick: false
    };

    const next = {
      ...old,
      user_id: userId,
      [field]: !old[field]
    };

    try {

      const result = await db.rpc(
        "social_set_badge",
        {
          p_user_id: userId,
          p_founder: next.founder_badge,
          p_admin: next.admin_badge,
          p_blue: next.blue_tick
        }
      );

      if (result.error) throw result.error;

      setBadges(previous => ({
        ...previous,
        [userId]: next
      }));

      window.dispatchEvent(
        new Event("social-badges-updated")
      );

      setMessage("Rozet başarıyla güncellendi.");

    } catch (error) {

      setMessage(error.message);

    } finally {

      setBusy(false);

    }
  }

  const filtered = users.filter(user =>

    [
      user.username,
      user.full_name
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR")
      .includes(
        query.toLocaleLowerCase("tr-TR")
      )

  );

  if (loading) {
    return <p>Rozetler yükleniyor...</p>;
  }

  if (!allowed) {
    return (
      <section className="card">
        <h2>Rozet Yönetimi</h2>
        <p>{message || "Bu alan sadece kurucuya özeldir."}</p>
        <button onClick={onClose}>Geri Dön</button>
      </section>
    );
  }

  return (

    <section className="badge-manager">

      <div className="heading">

        <h2>CAN SOCIAL ROZET YÖNETİMİ</h2>

        <button
          className="ghost"
          onClick={onClose}
        >
          Geri Dön
        </button>

      </div>

      <p>
        Kullanıcılara manuel olarak rozet ver
        veya mevcut rozetlerini kaldır.
      </p>

      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Kullanıcı adı veya isim ara..."
      />

      {message && (
        <p className="message">{message}</p>
      )}

      <div className="badge-stats">

        <div>
          <strong>
            {Object.values(badges)
              .filter(b => b.founder_badge).length}
          </strong>
          <small>👑 Kurucu</small>
        </div>

        <div>
          <strong>
            {Object.values(badges)
              .filter(b => b.admin_badge).length}
          </strong>
          <small>🛡️ Admin</small>
        </div>

        <div>
          <strong>
            {Object.values(badges)
              .filter(b => b.blue_tick).length}
          </strong>
          <small>Mavi Tik</small>
        </div>

      </div>

      {filtered.map(user => {

        const badge = badges[user.id] || {};

        return (

          <article
            className="badge-user"
            key={user.id}
          >

            <div className="badge-user-info">

              {user.avatar_url ? (

                <img
                  src={user.avatar_url}
                  alt="Profil"
                />

              ) : (

                <div className="badge-avatar">
                  👤
                </div>

              )}

              <div>

                <h3>
                  {user.full_name || user.username}
                </h3>

                <small>@{user.username}</small>

                <div className="badge-preview">

                  {badge.founder_badge && (
                    <span className="role-badge founder-badge">
                      👑 KURUCU
                    </span>
                  )}

                  {badge.admin_badge && (
                    <span className="role-badge admin-badge">
                      🛡️ ADMİN
                    </span>
                  )}

                  {badge.blue_tick && (
                    <span className="blue-preview">
                      ✓ MAVİ TİK
                    </span>
                  )}

                </div>

              </div>

            </div>

            <div className="badge-buttons">

              <button
                disabled={busy}
                className="give-founder"
                onClick={() => saveBadge(
                  user.id,
                  "founder_badge"
                )}
              >
                👑 {badge.founder_badge
                  ? "Kurucu Rozetini Kaldır"
                  : "Kurucu Rozeti Ver"}
              </button>

              <button
                disabled={busy}
                className="give-admin"
                onClick={() => saveBadge(
                  user.id,
                  "admin_badge"
                )}
              >
                🛡️ {badge.admin_badge
                  ? "Admin Rozetini Kaldır"
                  : "Admin Rozeti Ver"}
              </button>

              <button
                disabled={busy}
                className="give-blue"
                onClick={() => saveBadge(
                  user.id,
                  "blue_tick"
                )}
              >
                ✓ {badge.blue_tick
                  ? "Mavi Tiki Kaldır"
                  : "Mavi Tik Ver"}
              </button>

            </div>

          </article>

        );

      })}

      {!filtered.length && (
        <p>Kullanıcı bulunamadı.</p>
      )}

    </section>

  );

}
