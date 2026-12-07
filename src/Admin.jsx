
import React, { useState, useEffect } from "react";

export default function Admin({ db, close }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("users");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [announcement, setAnnouncement] = useState("");

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function load() {
    try {
      setData(check(
        await db.rpc("social_admin_data")
      ));
    } catch (e) {
      setMessage(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function rpc(op, target = null, payload = {}) {
    return check(await db.rpc("social_admin_action", {
      op,
      target,
      payload
    }));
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

  async function ban(user) {
    if (user.role === "owner") return;

    if (!user.banned && !window.confirm(
      user.email + " hesabı yasaklansın mı?"
    )) return;

    await action(
      user.banned ? "unban" : "ban",
      user.id
    );
  }

  async function deleteUser(user) {
    if (user.role === "owner") return;

    if (!window.confirm(
      user.email +
      " hesabı ve kişisel medya dosyaları kalıcı olarak silinsin mi?"
    )) return;

    setBusy(true);
    setMessage("");

    try {
      await rpc("ban", user.id);

      const files = check(await db.rpc(
        "social_user_files",
        { target_id: user.id }
      ));

      for (const bucket of ["avatars", "social-media"]) {
        const paths = files
          .filter(f => f.bucket === bucket)
          .map(f => f.path);

        for (let i = 0; i < paths.length; i += 100) {
          check(await db.storage
            .from(bucket)
            .remove(paths.slice(i, i + 100)));
        }
      }

      await rpc("delete_user", user.id);

      setMessage("Kullanıcı hesabı silindi.");

    } catch (e) {
      setMessage(
        "Silme işlemi tamamlanamadı: " + e.message
      );
    } finally {
      await load();
      setBusy(false);
    }
  }

  async function deletePost(post) {
    if (!window.confirm(
      "Bu içerik kalıcı olarak silinsin mi?"
    )) return;

    setBusy(true);
    setMessage("");

    try {
      await rpc("delete_post", post.id);

      const files = [
        post.media_path,
        post.music_path
      ].filter(Boolean);

      if (files.length) {
        check(await db.storage
          .from("social-media")
          .remove([...new Set(files)]));
      }

      setMessage("İçerik silindi.");
    } catch (e) {
      setMessage(e.message);
    } finally {
      await load();
      setBusy(false);
    }
  }

  function Badge({ verified }) {
    if (!verified) return null;

    return (
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        style={{
          verticalAlign: "middle",
          marginLeft: 5
        }}
        aria-label="Doğrulanmış hesap"
      >
        <path
          fill="#3897E9"
          d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z"
        />
        <path
          d="M6 12L10 16L18 8"
          stroke="white"
          strokeWidth="2.8"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (!data) {
    return (
      <section className="admin">
        <h2>CAN SOCIAL ADMIN</h2>
        <p>{message || "Veriler yükleniyor..."}</p>
        <button onClick={load}>Tekrar Dene</button>
        <button onClick={close}>Siteye Dön</button>
      </section>
    );
  }

  const users = data.users || [];
  const posts = data.posts || [];
  const reports = data.reports || [];
  const audit = data.audit || [];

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
    ["settings", "Ayarlar"],
    ["audit", "İşlem Kayıtları"]
  ];

  return (
    <section className="admin">
      <div className="adminhead">
        <h2>CAN SOCIAL • V4 ADMIN</h2>
        <button onClick={close}>Siteye Dön</button>
      </div>

      {message && (
        <p className="message" role="status">
          {message}
        </p>
      )}

      <div className="stats">
        {[
          ["Kullanıcı", users.length],
          ["Yasaklı", users.filter(u => u.banned).length],
          ["Mavi Tik", users.filter(u => u.verified).length],
          ["Gönderiler", posts.filter(p =>
            !p.kind || p.kind === "post").length],
          ["Reels", posts.filter(p =>
            p.kind === "reel").length],
          ["Hikâyeler", posts.filter(p =>
            p.kind === "story" &&
            new Date(p.expires_at) > new Date()).length]
        ].map(([title, number]) => (
          <div key={title}>
            <b>{number}</b>
            <p>{title}</p>
          </div>
        ))}
      </div>

      <nav>
        {tabs.map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? "" : "ghost"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "users" && (
        <>
          <input
            placeholder="İsim, kullanıcı adı veya e-posta ara..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          {filtered.map(u => (
            <article key={u.id}>
              <h3>
                {u.full_name || u.email}
                <Badge verified={u.verified} />
              </h3>

              <p>@{u.username || "profil-yok"}</p>
              <p>{u.email}</p>

              <p>
                Yetki: {u.role || "Üye"} ·
                {u.banned ? " YASAKLI" : " AKTİF"}
              </p>

              {u.role === "owner" ? (
                <p>Ana yönetici — korunan hesap</p>
              ) : (
                <div className="actions">
                  <button disabled={busy}
                    onClick={() => setEditing({ ...u })}>
                    Profili Düzenle
                  </button>

                  <button disabled={busy}
                    onClick={() => action(
                      "verify", u.id,
                      { value: !u.verified }
                    )}>
                    {u.verified
                      ? "Mavi Tiki Kaldır"
                      : "Mavi Tik Ver"}
                  </button>

                  <button disabled={busy}
                    onClick={() => ban(u)}>
                    {u.banned
                      ? "Yasağı Kaldır"
                      : "Yasakla"}
                  </button>

                  <button disabled={busy}
                    onClick={() => action(
                      u.role
                        ? "revoke_admin"
                        : "grant_admin",
                      u.id
                    )}>
                    {u.role
                      ? "Admin Yetkisini Kaldır"
                      : "Admin Yap"}
                  </button>

                  <button disabled={busy}
                    onClick={() => deleteUser(u)}>
                    Hesabı Kalıcı Sil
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

            <button disabled={busy}>Kaydet</button>

            <button type="button"
              className="ghost"
              onClick={() => setEditing(null)}>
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
          ).map(p => (
            <article key={p.id}>
              <strong>
                @{users.find(u =>
                  u.id === p.user_id
                )?.username || "kullanıcı"}
              </strong>

              <p>{p.body}</p>
              <small>
                {new Date(p.created_at)
                  .toLocaleString("tr-TR")}
              </small>

              <p>
                {p.kind === "story"
                  ? "Hikâye"
                  : p.kind === "reel"
                  ? "Reels"
                  : "Gönderi"}
              </p>

              <button disabled={busy}
                onClick={() => deletePost(p)}>
                İçeriği Sil
              </button>
            </article>
          ))}
        </>
      )}

      {tab === "reports" && (
        <>
          {reports.map(r => (
            <article key={r.id}>
              <p>{r.reason}</p>
              <small>Durum: {r.status}</small>

              <div className="actions">
                <button
                  disabled={busy || r.status === "resolved"}
                  onClick={() => action(
                    "resolve_report", r.id
                  )}>
                  Çözüldü
                </button>

                {posts.some(p => p.id === r.post_id) && (
                  <button disabled={busy}
                    onClick={() => deletePost(
                      posts.find(p => p.id === r.post_id)
                    )}>
                    Şikâyet Edilen İçeriği Sil
                  </button>
                )}
              </div>
            </article>
          ))}

          {!reports.length && <p>Şikâyet bulunmuyor.</p>}
        </>
      )}

      {tab === "announcement" && (
        <form onSubmit={async e => {
          e.preventDefault();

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

          <button disabled={busy}
            onClick={() => action(
              "posting",
              null,
              {
                value: !data.settings?.posting_enabled
              }
            )}>
            Gönderi paylaşımı:
            {data.settings?.posting_enabled
              ? " AÇIK — Kapat"
              : " KAPALI — Aç"}
          </button>
        </article>
      )}

      {tab === "audit" && audit.map(a => (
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
    </section>
  );
}
