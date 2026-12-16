
import React, { useState, useEffect } from "react";
import BadgeManager from "./BadgeManager.jsx";
import RoleBadge, {readBadgeRows, notifyBadgesUpdated} from "./RoleBadge.jsx";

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
  const [canManage, setCanManage] = useState(false);

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function load() {
    try {
      const account = check(
        await db.auth.getUser()
      ).user;

      const [a, b, c, badgeRows] = await Promise.all([
        db.rpc("social_admin_data"),
        db.rpc("social_public_roles"),
        db.rpc("social_can_manage_badges"),
        readBadgeRows(db)
      ]);

      const result = check(a);
      const roles = check(b);

      setMyId(account.id);

      setMyRole(
        roles.find(
          r => r.user_id === account.id
        )?.role || null
      );

      setCanManage(
        !c.error && c.data === true
      );

      setData({
        ...result,
        users: (result.users || []).map(u => ({
          ...u,
          verified: badgeRows[u.id]?.blue_tick === true,
          role: roles.find(
            r => r.user_id === u.id
          )?.role || null
        }))
      });

      if (c.error) setMessage(c.error.message);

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
      if (op === "verify") notifyBadgesUpdated();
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

  function protectedUser(u) {
    return (
      u.id === myId ||
      u.role === "owner" ||
      u.email?.toLowerCase() === "admin@admin.com" ||
      (u.role === "admin" && myRole !== "owner")
    );
  }

  async function changeAdmin(u) {

    if (myRole !== "owner" || !canManage) return;
    if (protectedUser(u)) return;

    setBusy(true);
    setMessage("");

    try {

      if (u.role === "admin") {

        if (!confirm("Admin yetkisi kaldırılsın mı?")) {
          return;
        }

        await rpc("revoke_admin", u.id);

        check(await db.rpc("social_set_badge", {
          p_user_id: u.id,
          p_founder: false,
          p_admin: false,
          p_blue: u.verified === true
        }));

        setMessage(
          "Admin yetkisi ve yönetici rozetleri kaldırıldı. Mavi tik korundu."
        );

      } else {

        check(await db.rpc("social_set_badge", {
          p_user_id: u.id,
          p_founder: false,
          p_admin: false,
          p_blue: u.verified === true
        }));

        await rpc("grant_admin", u.id);

        setMessage(
          "Admin yetkisi verildi. " +
          "Yönetici Ayarları bölümünden rozet verebilirsiniz."
        );

      }

      notifyBadgesUpdated();

    } catch (e) {
      setMessage(e.message);
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function ban(u) {
    if (protectedUser(u)) return;

    if (!u.banned && !confirm("Hesap yasaklansın mı?")) {
      return;
    }

    await action(
      u.banned ? "unban" : "ban",
      u.id
    );
  }

  async function deleteUser(u) {

    if (protectedUser(u)) return;

    if (!confirm("Hesap kalıcı olarak silinsin mi?")) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      await rpc("ban", u.id);

      const files = check(
        await db.rpc("social_user_files", {
          target_id: u.id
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

      await rpc("delete_user", u.id);

      setMessage("Kullanıcı hesabı silindi.");

    } catch (e) {
      setMessage(e.message);
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function deletePost(p) {

    if (!p || !confirm("İçerik silinsin mi?")) return;

    setBusy(true);
    setMessage("");

    try {
      await rpc("delete_post", p.id);

      const paths = [
        p.media_path,
        p.music_path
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

  if (tab === "managers" && canManage) {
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
        <button onClick={load}>Tekrar Dene</button>
        <button onClick={close}>Siteye Dön</button>
      </section>
    );
  }

  const users = data.users || [];
  const posts = data.posts || [];
  const reports = data.reports || [];
  const audit = data.audit || [];

  const managers = users.filter(
    u => u.role === "admin" || u.role === "owner"
  );

  const filtered = users.filter(u =>
    [u.email, u.username, u.full_name]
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
    ["settings", "Site Ayarları"],
    ["audit", "İşlem Kayıtları"]
  ];

  return (
    <section className="admin">

      <div className="adminhead">

        <div>
          <h2>CAN SOCIAL V9 ADMIN</h2>

          <RoleBadge
            db={db}
            userId={myId}
            role={myRole}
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
          ["Yönetici", managers.length],
          ["Yasaklı", users.filter(u => u.banned).length],
          ["Gönderi", posts.filter(p =>
            !p.kind || p.kind === "post"
          ).length],
          ["Reels", posts.filter(
            p => p.kind === "reel"
          ).length],
          ["Hikâye", posts.filter(p =>
            p.kind === "story" &&
            new Date(p.expires_at) > new Date()
          ).length],
          ["Şikâyet", reports.length]
        ].map(([label, value]) => (

          <div key={label}>
            <b>{value}</b>
            <p>{label}</p>
          </div>

        ))}

      </div>

      <nav>

        {canManage && (
          <button
            className="badge-manager-button"
            onClick={() => setTab("managers")}
          >
            ⚙ Yönetici Ayarları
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

            <article key={u.id}>

              <div className="account-name">

                <h3>{u.full_name || u.email}</h3>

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
                Yetki: {
                  u.role === "owner"
                    ? "Kurucu"
                    : u.role === "admin"
                      ? "Yönetici"
                      : "Normal Üye"
                }
              </p>

              <p>
                Durum: {u.banned ? "YASAKLI" : "AKTİF"}
              </p>

              {protectedUser(u) ? (

                <p className="muted">Korunan hesap</p>

              ) : (

                <div className="actions">

                  <button
                    disabled={busy}
                    onClick={() => setEditing({ ...u })}
                  >
                    Profili Düzenle
                  </button>

                  {myRole === "owner" && canManage && (

                    <button
                      className="admin-role-button"
                      disabled={busy}
                      onClick={() => changeAdmin(u)}
                    >
                      {u.role === "admin"
                        ? "Admin Yetkisini Kaldır"
                        : "Admin Yap"}
                    </button>

                  )}

                  {u.role === "admin" && canManage && (

                    <button
                      className="badge-manager-button"
                      onClick={() => setTab("managers")}
                    >
                      Yönetici Ayarları
                    </button>

                  )}

                  {u.role !== "admin" && (

                    <button
                      disabled={busy}
                      onClick={() => action(
                        "verify",
                        u.id,
                        { value: !u.verified }
                      )}
                    >
                      {u.verified
                        ? "Mavi Tiki Kaldır"
                        : "Mavi Tik Ver"}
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

            const ok = await action("edit", editing.id, {
              full_name: editing.full_name || "",
              username: editing.username || "",
              bio: editing.bio || "",
              website: editing.website || ""
            });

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

            <button disabled={busy}>Kaydet</button>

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
                  disabled={busy || r.status === "resolved"}
                  onClick={() => action(
                    "resolve_report", r.id
                  )}
                >
                  Çözüldü
                </button>

                {posts.some(p => p.id === r.post_id) && (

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

          const ok = await action("announce", null, {
            body: announcement.trim()
          });

          if (ok) setAnnouncement("");

        }}>

          <h2>Site Geneline Duyuru</h2>

          <textarea
            maxLength={1000}
            required
            value={announcement}
            onChange={e => setAnnouncement(e.target.value)}
            placeholder="Duyuru yaz..."
          />

          <button disabled={busy}>
            Duyuruyu Yayınla
          </button>

        </form>

      )}

      {tab === "settings" && (

        <article>

          <h2>Site Ayarları</h2>

          <button
            disabled={busy}
            onClick={() => action("posting", null, {
              value: !data.settings?.posting_enabled
            })}
          >
            Gönderi Paylaşımı:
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
