
import React, { useState, useEffect } from "react";
import RoleBadge from "./RoleBadge.jsx";
import BadgeManager from "./BadgeManager.jsx";

export default function Admin({ db, close }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("users");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const [myRole, setMyRole] = useState(null);
  const [myId, setMyId] = useState(null);
  const [canManageBadges, setCanManageBadges] = useState(false);

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function load() {
    try {
      const account = check(
        await db.auth.getUser()
      ).user;

      setMyId(account.id);

      const [roleResult, badgeResult, adminResult] =
        await Promise.all([
          db.rpc("social_public_roles"),
          db.rpc("social_can_manage_badges"),
          db.rpc("social_admin_data")
        ]);

      const roles = roleResult.data || [];

      setMyRole(
        roles.find(r => r.user_id === account.id)?.role || null
      );

      setCanManageBadges(
        !badgeResult.error && badgeResult.data === true
      );

      const result = check(adminResult);

      setData({
        ...result,
        users: (result.users || []).map(u => ({
          ...u,
          role: roles.find(r => r.user_id === u.id)?.role || null
        }))
      });

      if (badgeResult.error) {
        setMessage(
          "Rozet sistemi: " + badgeResult.error.message
        );
      }

    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function rpc(op, target = null, payload = {}) {
    return check(
      await db.rpc("social_admin_action", {
        op,
        target,
        payload
      })
    );
  }

  async function action(op, target = null, payload = {}) {
    setBusy(true);
    setMessage("");

    try {
      await rpc(op, target, payload);
      await load();

      setMessage("İşlem başarıyla tamamlandı.");

      return true;

    } catch (e) {
      setMessage(e.message);
      return false;

    } finally {
      setBusy(false);
    }
  }

  function protectedUser(user) {
    return (
      user.id === myId ||
      user.role === "owner" ||
      (
        user.role === "admin" &&
        myRole !== "owner"
      )
    );
  }

  async function ban(user) {
    if (protectedUser(user)) return;

    if (
      !user.banned &&
      !confirm(user.email + " yasaklansın mı?")
    ) return;

    await action(
      user.banned ? "unban" : "ban",
      user.id
    );
  }

  async function deleteUser(user) {
    if (protectedUser(user)) return;

    if (!confirm(
      user.email + " hesabı kalıcı olarak silinsin mi?"
    )) return;

    setBusy(true);
    setMessage("");

    try {
      await rpc("ban", user.id);

      const files = check(
        await db.rpc("social_user_files", {
          target_id: user.id
        })
      );

      for (const bucket of ["avatars", "social-media"]) {

        const paths = (files || [])
          .filter(f => f.bucket === bucket)
          .map(f => f.path);

        for (let i = 0; i < paths.length; i += 100) {
          check(
            await db.storage
              .from(bucket)
              .remove(paths.slice(i, i + 100))
          );
        }
      }

      await rpc("delete_user", user.id);

      setMessage("Kullanıcı silindi.");

    } catch (e) {
      setMessage("Silme hatası: " + e.message);

    } finally {
      await load();
      setBusy(false);
    }
  }

  async function deletePost(post) {

    if (!post) return;

    if (!confirm("İçerik kalıcı olarak silinsin mi?")) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await rpc("delete_post", post.id);

      const paths = [
        post.media_path,
        post.music_path
      ].filter(Boolean);

      if (paths.length) {
        check(
          await db.storage
            .from("social-media")
            .remove([...new Set(paths)])
        );
      }

      setMessage("İçerik silindi.");

    } catch (e) {
      setMessage(e.message);

    } finally {
      await load();
      setBusy(false);
    }
  }

  // MANUEL ROZET YONETIMI

  if (tab === "badges" && canManageBadges) {
    return (
      <BadgeManager
        db={db}
        onClose={() => {
          setTab("users");
          load();
        }}
      />
    );
  }

  if (!data) {
    return (
      <section className="admin">

        <h2>CAN SOCIAL ADMIN</h2>

        <p>{message || "Yükleniyor..."}</p>

        <div className="actions">

          <button onClick={load}>
            Tekrar Dene
          </button>

          {canManageBadges && (
            <button
              className="badge-manager-button"
              onClick={() => setTab("badges")}
            >
              👑 Rozet Yönetimi
            </button>
          )}

          <button onClick={close}>
            Siteye Dön
          </button>

        </div>

      </section>
    );
  }

  const users = data.users || [];
  const posts = data.posts || [];
  const reports = data.reports || [];
  const audit = data.audit || [];

  const filtered = users.filter(u =>
    [
      u.email,
      u.username,
      u.full_name
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR")
      .includes(query.toLocaleLowerCase("tr-TR"))
  );

  const tabs = [
    ["users", "Kullanıcılar"],
    ["posts", "Gönderiler"],
    ["stories", "Hikâyeler"],
    ["reels", "Reels"],
    ["reports", "Şikâyetler"],
    ["announcement", "Duyurular"],
    ["settings", "Ayarlar"],
    ["audit", "İşlem Kayıtları"]
  ];

  return (

    <section className="admin">

      <div className="adminhead">

        <div>

          <h2>CAN SOCIAL V5.3 ADMIN</h2>

          <RoleBadge
            db={db}
            userId={myId}
            role={myRole}
            verified={myRole === "owner"}
          />

        </div>

        <button onClick={close}>
          Siteye Dön
        </button>

      </div>

      {message && (
        <p className="message">{message}</p>
      )}

      <div className="stats">

        {[
          ["Kullanıcı", users.length],

          ["Kurucu", users.filter(
            u => u.role === "owner"
          ).length],

          ["Admin", users.filter(
            u => u.role === "admin"
          ).length],

          ["Yasaklı", users.filter(
            u => u.banned
          ).length],

          ["Gönderiler", posts.filter(
            p => !p.kind || p.kind === "post"
          ).length],

          ["Reels", posts.filter(
            p => p.kind === "reel"
          ).length],

          ["Hikâyeler", posts.filter(
            p => p.kind === "story" &&
            new Date(p.expires_at) > new Date()
          ).length],

          ["Şikâyetler", reports.length]

        ].map(([label, value]) => (

          <div key={label}>
            <b>{value}</b>
            <p>{label}</p>
          </div>

        ))}

      </div>

      <nav>

        {canManageBadges && (

          <button
            className="badge-manager-button"
            onClick={() => setTab("badges")}
          >
            👑 Rozet Yönetimi
          </button>

        )}

        {tabs.map(([id, label]) => (

          <button
            key={id}
            className={tab === id ? "" : "ghost"}
            onClick={() => {
              setEditing(null);
              setTab(id);
            }}
          >
            {label}
          </button>

        ))}

      </nav>

      {tab === "users" && (

        <>

          <h2>Kullanıcı Yönetimi</h2>

          <input
            placeholder="Kullanıcı adı veya e-posta ara..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          {filtered.map(u => (

            <article
              key={u.id}
              className={
                u.role === "owner"
                  ? "founder-card"
                  : u.role === "admin"
                    ? "admin-user-card"
                    : ""
              }
            >

              <div className="account-name">

                <h3>
                  {u.full_name || u.email}
                </h3>

                <RoleBadge
                  db={db}
                  userId={u.id}
                  role={u.role}
                  verified={u.verified}
                />

              </div>

              <p>@{u.username || "profil-yok"}</p>

              <p>{u.email}</p>

              <p>
                Durum: {u.banned ? "YASAKLI" : "AKTİF"}
              </p>

              {canManageBadges && (

                <button
                  className="badge-manager-button"
                  onClick={() => setTab("badges")}
                >
                  👑 Rozetleri Yönet
                </button>

              )}

              {protectedUser(u) ? (

                <p className={
                  u.role === "owner"
                    ? "founder-title"
                    : "muted"
                }>
                  {u.role === "owner"
                    ? "👑 CAN SOCIAL Kurucusu"
                    : "Korunan hesap"}
                </p>

              ) : (

                <div className="actions">

                  <button
                    disabled={busy}
                    onClick={() => setEditing({ ...u })}
                  >
                    Profili Düzenle
                  </button>

                  {myRole === "owner" && (

                    <button
                      className="admin-role-button"
                      disabled={busy}
                      onClick={() => action(
                        u.role === "admin"
                          ? "revoke_admin"
                          : "grant_admin",
                        u.id
                      )}
                    >
                      {u.role === "admin"
                        ? "Admin Yetkisini Kaldır"
                        : "Admin Yetkisi Ver"}
                    </button>

                  )}

                  <button
                    disabled={busy}
                    onClick={() => ban(u)}
                  >
                    {u.banned
                      ? "Yasağı Kaldır"
                      : "Yasakla"}
                  </button>

                  <button
                    disabled={busy}
                    onClick={() => deleteUser(u)}
                  >
                    Hesabı Sil
                  </button>

                </div>

              )}

            </article>

          ))}

          {!filtered.length && (
            <p>Kullanıcı bulunamadı.</p>
          )}

        </>

      )}

      {editing && (

        <article>

          <h2>Profil Düzenle</h2>

          <form onSubmit={async e => {

            e.preventDefault();

            const ok = await action(
              "edit",
              editing.id,
              {
                full_name: editing.full_name || "",
                username: editing.username || "",
                bio: editing.bio || "",
                website: editing.website || ""
              }
            );

            if (ok) setEditing(null);

          }}>

            {[
              ["full_name", "Ad Soyad", 80],
              ["username", "Kullanıcı Adı", 24],
              ["bio", "Biyografi", 150],
              ["website", "Web Sitesi", 250]
            ].map(([key, label, max]) => (

              <label key={key}>

                {label}

                <input
                  maxLength={max}
                  value={editing[key] || ""}
                  onChange={e => setEditing(old => ({
                    ...old,
                    [key]: e.target.value
                  }))}
                />

              </label>

            ))}

            <button disabled={busy}>
              Kaydet
            </button>

            <button
              type="button"
              className="ghost"
              onClick={() => setEditing(null)}
            >
              İptal
            </button>

          </form>

        </article>

      )}

      {["posts", "stories", "reels"].includes(tab) && (

        <>

          <h2>
            {tab === "posts"
              ? "Gönderiler"
              : tab === "stories"
                ? "Hikâyeler"
                : "Reels"}
          </h2>

          {posts.filter(p =>
            (p.kind || "post") === (
              tab === "stories" ? "story" :
              tab === "reels" ? "reel" : "post"
            )
          ).map(p => {

            const owner = users.find(
              u => u.id === p.user_id
            );

            return (

              <article key={p.id}>

                <div className="account-name">

                  <strong>
                    @{owner?.username || "kullanıcı"}
                  </strong>

                  <RoleBadge
                    db={db}
                    userId={p.user_id}
                    role={owner?.role}
                    verified={owner?.verified}
                  />

                </div>

                <p>{p.body}</p>

                <small>
                  {new Date(p.created_at)
                    .toLocaleString("tr-TR")}
                </small>

                <div className="actions">

                  <button
                    disabled={busy}
                    onClick={() => deletePost(p)}
                  >
                    İçeriği Sil
                  </button>

                </div>

              </article>

            );

          })}

        </>

      )}

      {tab === "reports" && (

        <>

          <h2>Şikâyetler</h2>

          {reports.map(r => (

            <article key={r.id}>

              <p>{r.reason}</p>

              <small>Durum: {r.status}</small>

              <div className="actions">

                <button
                  disabled={
                    busy || r.status === "resolved"
                  }
                  onClick={() =>
                    action("resolve_report", r.id)
                  }
                >
                  Çözüldü
                </button>

                {posts.some(
                  p => p.id === r.post_id
                ) && (

                  <button
                    disabled={busy}
                    onClick={() => deletePost(
                      posts.find(p => p.id === r.post_id)
                    )}
                  >
                    İçeriği Sil
                  </button>

                )}

              </div>

            </article>

          ))}

          {!reports.length && <p>Şikâyet yok.</p>}

        </>

      )}

      {tab === "announcement" && (

        <form onSubmit={async e => {

          e.preventDefault();

          if (!announcement.trim()) return;

          const ok = await action(
            "announce",
            null,
            { body: announcement.trim() }
          );

          if (ok) setAnnouncement("");

        }}>

          <h2>Site Geneline Duyuru</h2>

          <textarea
            required
            maxLength={1000}
            value={announcement}
            onChange={e =>
              setAnnouncement(e.target.value)
            }
            placeholder="Duyuru yaz..."
          />

          <button disabled={busy}>
            Duyuruyu Yayınla
          </button>

        </form>

      )}

      {tab === "settings" && (

        <article>

          <h2>Sistem Ayarları</h2>

          <button
            disabled={busy}
            onClick={() => action(
              "posting",
              null,
              {
                value: !data.settings?.posting_enabled
              }
            )}
          >
            Gönderi paylaşımı:
            {data.settings?.posting_enabled
              ? " AÇIK — Kapat"
              : " KAPALI — Aç"}
          </button>

        </article>

      )}

      {tab === "audit" && (

        <>

          <h2>İşlem Kayıtları</h2>

          {audit.map(a => (

            <article key={a.id}>

              <b>{a.action}</b>

              <p>Yönetici: {a.actor}</p>

              <p>Hedef: {a.target || "—"}</p>

              <small>
                {new Date(a.created_at)
                  .toLocaleString("tr-TR")}
              </small>

            </article>

          ))}

        </>

      )}

    </section>

  );
}
