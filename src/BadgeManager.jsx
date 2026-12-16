
import React, { useState, useEffect } from "react";
import {readBadgeRows, notifyBadgesUpdated} from "./RoleBadge.jsx";

export default function BadgeManager({ db, onClose }) {
  const [users, setUsers] = useState([]);
  const [badges, setBadges] = useState({});
  const [founderId, setFounderId] = useState(null);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function load() {
    setLoading(true);

    try {
      const permission = check(
        await db.rpc("social_can_manage_badges")
      );

      if (!permission) {
        setAllowed(false);
        return;
      }

      setAllowed(true);

      const [adminResult, roleResult, badgeResult] =
        await Promise.all([
          db.rpc("social_admin_data"),
          db.rpc("social_public_roles"),
          readBadgeRows(db)
        ]);

      const adminData = check(adminResult);
      const roles = check(roleResult);
      const badgeData = badgeResult;

      const allUsers = adminData.users || [];

      const ownerId = (roles || []).find(r => r.role === "owner")?.user_id;
      const founder = allUsers.find(u => u.id === ownerId);

      setFounderId(founder?.id || null);

      const roleMap = {};

      for (const r of roles || []) {
        roleMap[r.user_id] = r.role;
      }

      const managers = allUsers
        .map(u => ({
          ...u,
          role: roleMap[u.id] || null
        }))

        .sort((a, b) =>
          Number(b.id === founder?.id) -
          Number(a.id === founder?.id)
        );

      setUsers(managers);

      setBadges(badgeData);

    } catch (e) {
      setMessage(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(userId, field, value) {
    if (userId === founderId) return;
    const target = users.find(u => u.id === userId);
    if (!target || (field !== "blue_tick" && !["admin","owner"].includes(target.role))) return;
    setBusy(true);
    setMessage("");
    try {
      const current = (await readBadgeRows(db))[userId] || {};
      const next = {...current,[field]:value};
      if (field === "blue_tick") {
        check(await db.rpc("social_admin_action",{op:"verify",target:userId,payload:{value}}));
      } else {
        check(await db.rpc("social_set_badge",{
          p_user_id:userId,p_founder:next.founder_badge === true,
          p_admin:next.admin_badge === true,p_blue:next.blue_tick === true
        }));
      }
      notifyBadgesUpdated();
      const updated = await readBadgeRows(db);
      setBadges(updated);
      if ((updated[userId]?.[field] === true) !== value) throw new Error("Rozet kaydı doğrulanamadı. Tekrar deneyin.");
      setMessage("Rozet başarıyla güncellendi.");
    } catch (e) {
      setMessage(e.message);
    } finally { setBusy(false); }
  }

  async function removeAll(userId) {
    if (userId === founderId) return;
    setBusy(true);
    setMessage("");
    try {
      check(await db.rpc("social_admin_action",{op:"verify",target:userId,payload:{value:false}}));
      notifyBadgesUpdated();
      check(await db.rpc("social_set_badge",{
        p_user_id:userId,p_founder:false,p_admin:false,p_blue:false
      }));
      notifyBadgesUpdated();
      const updated = await readBadgeRows(db);
      setBadges(updated);
      const row = updated[userId];
      if (row?.blue_tick || row?.founder_badge || row?.admin_badge) throw new Error("Rozetlerin kaldırılması doğrulanamadı.");
      setMessage("Tüm rozetler kaldırıldı.");
    } catch (e) {
      setMessage(e.message);
      try { setBadges(await readBadgeRows(db)); } catch {}
    } finally { setBusy(false); }
  }

  if (loading) {
    return <p>Yöneticiler yükleniyor...</p>;
  }

  if (!allowed) {
    return (
      <section className="card">
        <h2>Yönetici Ayarları</h2>
        <p>{message || "Bu alan kurucuya özeldir."}</p>
        <button onClick={onClose}>Geri Dön</button>
      </section>
    );
  }

  const filtered = users.filter(u =>
    [u.email, u.username, u.full_name]
      .join(" ")
      .toLocaleLowerCase("tr-TR")
      .includes(query.toLocaleLowerCase("tr-TR"))
  );

  return (
    <section className="badge-manager">

      <div className="heading">
        <h2>⚙ Yönetici Ayarları</h2>

        <button
          className="ghost"
          onClick={onClose}
        >
          Geri Dön
        </button>
      </div>

      <p>
        Yönetici rozetlerini ve tüm kullanıcıların doğrulama rozetlerini buradan yönetebilirsiniz.
      </p>

      <div className="badge-stats">

        <div>
          <strong>{founderId ? 1 : 0}</strong>
          <small>Ana Kurucu</small>
        </div>

        <div>
          <strong>
            {users.filter(
              u => u.id !== founderId && u.role === "admin"
            ).length}
          </strong>
          <small>Yöneticiler</small>
        </div>

        <div>
          <strong>
            {users.filter(u =>
              u.id === founderId ||
              badges[u.id]?.blue_tick
            ).length}
          </strong>
          <small>Mavi Tikli</small>
        </div>

      </div>

      <input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Kullanıcı ara..."
      />

      <button
        className="ghost"
        onClick={load}
        disabled={busy}
        style={{ marginTop: 12 }}
      >
        ↻ Yönetici Listesini Yenile
      </button>

      {message && (
        <p className="message">{message}</p>
      )}

      {filtered.map(user => {

        const founder = user.id === founderId;
        const badge = badges[user.id] || {};

        return (
          <article
            key={user.id}
            className={
              founder
                ? "badge-user founder-card"
                : "badge-user"
            }
          >

            <div className="badge-user-info">

              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt="Profil"
                />
              ) : (
                <div className="badge-avatar">
                  {founder ? "👑" : "👤"}
                </div>
              )}

              <div className="grow">

                <h3>
                  {user.full_name ||
                   user.username ||
                   user.email}
                </h3>

                <small>{user.email}</small>

                <p>@{user.username}</p>

                <div className="badge-preview">

                  {(founder || badge.founder_badge) && (
                    <span className="role-badge founder-badge">
                      👑 KURUCU
                    </span>
                  )}

                  {!founder && badge.admin_badge && (
                    <span className="role-badge admin-badge">
                      🛡 ADMİN
                    </span>
                  )}

                  {(founder || badge.blue_tick) && (
                    <span className="blue-preview">
                      ✓ MAVİ TİK
                    </span>
                  )}

                  {!founder &&
                   !badge.founder_badge &&
                   !badge.admin_badge &&
                   !badge.blue_tick && (
                    <small>Rozet verilmemiş</small>
                  )}

                </div>

              </div>

            </div>

            {founder ? (

              <p className="founder-title">
                👑 Ana kurucu hesabı.
                Kurucu rozeti ve mavi tik otomatiktir.
              </p>

            ) : (

              <>

                <h3 style={{ marginTop: 20 }}>
                  Rozet Seç
                </h3>

                <div className="badge-buttons">

                  {["admin","owner"].includes(user.role) && <>
                  <button
                    className="give-founder"
                    disabled={busy}
                    onClick={() => save(
                      user.id,
                      "founder_badge",
                      !badge.founder_badge
                    )}
                  >
                    👑 {badge.founder_badge
                      ? "Kurucu Rozetini Kaldır"
                      : "Kurucu Rozeti Ver"}
                  </button>

                  <button
                    className="give-admin"
                    disabled={busy}
                    onClick={() => save(
                      user.id,
                      "admin_badge",
                      !badge.admin_badge
                    )}
                  >
                    🛡 {badge.admin_badge
                      ? "Admin Rozetini Kaldır"
                      : "Admin Rozeti Ver"}
                  </button>

                  </>}
                  <button
                    className="give-blue"
                    disabled={busy}
                    onClick={() => save(
                      user.id,
                      "blue_tick",
                      !badge.blue_tick
                    )}
                  >
                    ✓ {badge.blue_tick
                      ? "Mavi Tiki Kaldır"
                      : "Mavi Tik Ver"}
                  </button>

                  <button
                    className="ghost"
                    disabled={busy}
                    onClick={() => removeAll(user.id)}
                  >
                    Tüm Rozetleri Kaldır
                  </button>

                </div>

              </>

            )}

          </article>
        );

      })}

      {!filtered.length && (
        <p>Kullanıcı bulunamadı.</p>
      )}

    </section>
  );
}
