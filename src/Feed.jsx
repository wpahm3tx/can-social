
import React, { useState, useEffect } from "react";
import Badge from "./Badge";

export default function Feed({
  db, user, profile, page, setPage, logo
}) {
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [likes, setLikes] = useState([]);
  const [follows, setFollows] = useState([]);
  const [comments, setComments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [messages, setMessages] = useState([]);
  const [target, setTarget] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [story, setStory] = useState(null);
  const [query, setQuery] = useState("");
  const [body, setBody] = useState("");
  const [chat, setChat] = useState("");
  const [kind, setKind] = useState("post");
  const [media, setMedia] = useState(null);
  const [music, setMusic] = useState(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  function check(result) {
    if (result.error) throw result.error;
    return result.data;
  }

  async function run(fn) {
    try {
      await fn();
    } catch (e) {
      setNotice(e.message || "Bir hata oluştu.");
    }
  }

  function person(id) {
    return people.find(p => p.id === id) || {};
  }

  function Avatar({ id, size = 42 }) {
    return (
      <img
        className="user-avatar"
        src={person(id).avatar_url || logo}
        width={size}
        height={size}
        alt="Profil"
      />
    );
  }

  function Name({ id }) {
    const p = person(id);

    return (
      <strong>
        {p.username ? "@" + p.username : "CAN SOCIAL üyesi"}
        <Badge verified={p.verified} />
      </strong>
    );
  }

  async function signed(path, seconds = 3600) {
    if (!path) return null;

    const result = await db.storage
      .from("social-media")
      .createSignedUrl(path, seconds);

    return result.data?.signedUrl || null;
  }

  async function load() {
    const results = await Promise.all([
      db.from("social_posts").select("*")
        .order("created_at", { ascending: false }).limit(100),

      db.from("profiles").select("*").limit(500),

      db.from("social_status").select("*"),

      db.from("social_likes").select("*"),

      db.from("social_follows").select("*"),

      db.from("social_comments").select("*")
        .order("created_at"),

      db.from("social_announcements").select("*")
        .order("created_at", { ascending: false }).limit(5)
    ]);

    const [p, u, v, l, f, c, a] = results.map(check);

    setPeople(u.map(x => ({
      ...x,
      verified: v.some(
        s => s.user_id === x.id && s.verified
      )
    })));

    setLikes(l);
    setFollows(f);
    setComments(c);
    setAnnouncements(a);

    const prepared = await Promise.all(
      p.map(async item => {
        const seconds = item.kind === "story"
          ? Math.max(1, Math.min(
              3600,
              Math.floor(
                (new Date(item.expires_at) - Date.now()) / 1000
              )
            ))
          : 3600;

        return {
          ...item,
          mediaUrl: await signed(item.media_path, seconds),
          musicUrl: await signed(item.music_path, seconds)
        };
      })
    );

    setPosts(prepared);
  }

  useEffect(() => {
    run(load);

    const clock = setInterval(
      () => setNow(Date.now()), 1000
    );

    const refresh = setInterval(
      () => run(load), 60000
    );

    return () => {
      clearInterval(clock);
      clearInterval(refresh);
    };
  }, []);

  useEffect(() => {
    if (page === "search") setSelectedProfile(null);
  }, [page]);

  async function upload(file) {
    if (!file) return null;

    const formats = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "video/mp4": "mp4",
      "video/webm": "webm",
      "audio/mpeg": "mp3",
      "audio/mp4": "m4a",
      "audio/wav": "wav",
      "audio/ogg": "ogg"
    };

    if (!formats[file.type]) {
      throw new Error("Bu dosya biçimi desteklenmiyor.");
    }

    if (file.size > 20971520) {
      throw new Error("Dosya en fazla 20 MB olabilir.");
    }

    const path =
      user.id + "/" +
      crypto.randomUUID() +
      "." + formats[file.type];

    check(await db.storage
      .from("social-media")
      .upload(path, file, {
        contentType: file.type
      }));

    return path;
  }

  async function publish(e) {
    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setNotice("");

    const uploaded = [];
    let published = false;

    try {
      if (!body.trim() && !media) {
        throw new Error("Bir açıklama veya medya ekleyin.");
      }

      if (kind !== "post" && !media) {
        throw new Error("Fotoğraf veya video ekleyin.");
      }

      if (media && !/^(image|video)\//.test(media.type)) {
        throw new Error("Geçerli fotoğraf veya video seçin.");
      }

      if (kind === "reel" &&
          !media?.type.startsWith("video/")) {
        throw new Error("Reels için video seçmelisin.");
      }

      if (music && !music.type.startsWith("audio/")) {
        throw new Error("Geçerli müzik dosyası seçin.");
      }

      const mediaPath = await upload(media);
      if (mediaPath) uploaded.push(mediaPath);

      const musicPath = await upload(music);
      if (musicPath) uploaded.push(musicPath);

      check(await db.from("social_posts").insert({
        user_id: user.id,
        body: body.trim() || (
          kind === "story" ? "Hikâye" :
          kind === "reel" ? "Reels" : "Fotoğraf"
        ),
        kind,
        media_path: mediaPath,
        media_type: media
          ? media.type.startsWith("video/")
            ? "video" : "image"
          : null,
        music_path: musicPath
      }));

      published = true;

      setBody("");
      setMedia(null);
      setMusic(null);

      e.target.reset();

      setNotice("Başarıyla paylaşıldı.");
      setPage(
        kind === "reel" ? "reels" :
        kind === "story" ? "stories" : "home"
      );

      await load();

    } catch (error) {
      if (!published && uploaded.length) {
        await db.storage
          .from("social-media")
          .remove(uploaded);
      }

      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function like(postId) {
    await run(async () => {
      const exists = likes.some(
        l => l.post_id === postId &&
             l.user_id === user.id
      );

      if (exists) {
        check(await db.from("social_likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", user.id));
      } else {
        check(await db.from("social_likes").insert({
          user_id: user.id,
          post_id: postId
        }));
      }

      await load();
    });
  }

  async function follow(id) {
    await run(async () => {
      const exists = follows.some(
        f => f.follower_id === user.id &&
             f.following_id === id
      );

      if (exists) {
        check(await db.from("social_follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("following_id", id));
      } else {
        check(await db.from("social_follows").insert({
          follower_id: user.id,
          following_id: id
        }));
      }

      await load();
    });
  }

  async function comment(e, postId) {
    e.preventDefault();

    const form = e.currentTarget;
    const text = new FormData(form)
      .get("comment")?.trim();

    if (!text) return;

    await run(async () => {
      check(await db.from("social_comments").insert({
        user_id: user.id,
        post_id: postId,
        body: text
      }));

      form.reset();
      await load();
    });
  }

  async function report(postId) {
    const reason = prompt("Şikâyet nedeninizi yazın:");

    if (!reason?.trim()) return;

    await run(async () => {
      check(await db.from("social_reports").insert({
        reporter: user.id,
        post_id: postId,
        reason: reason.trim().slice(0, 500)
      }));

      setNotice("Şikâyetiniz yöneticilere iletildi.");
    });
  }

  async function loadMessages() {
    const data = check(await db
      .from("social_messages")
      .select("*")
      .or(
        "sender_id.eq." + user.id +
        ",receiver_id.eq." + user.id
      )
      .order("created_at", { ascending: false })
      .limit(500));

    setMessages([...data].reverse());

    if (target) {
      check(await db.from("social_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("receiver_id", user.id)
        .eq("sender_id", target)
        .is("read_at", null));
    }
  }

  useEffect(() => {
    if (page !== "messages") return;

    run(loadMessages);

    const timer = setInterval(
      () => run(loadMessages), 2000
    );

    return () => clearInterval(timer);
  }, [page, target]);

  async function sendMessage(e) {
    e.preventDefault();

    if (!target || !chat.trim() || busy) return;

    setBusy(true);

    try {
      check(await db.from("social_messages").insert({
        sender_id: user.id,
        receiver_id: target,
        message: chat.trim()
      }));

      setChat("");
      await loadMessages();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  function openChat(id) {
    setTarget(id);
    setPage("messages");
  }

  function openProfile(id) {
    if (id === user.id) {
      setPage("profile");
      return;
    }

    setPage("search");
    setSelectedProfile(id);
  }

  function Media({ post }) {
    return (
      <>
        {post.mediaUrl && (
          post.media_type === "video" ? (
            <video
              className="post-media"
              src={post.mediaUrl}
              controls
              playsInline
              preload="metadata"
              loop={post.kind === "reel"}
            />
          ) : (
            <img
              className="post-media"
              src={post.mediaUrl}
              alt="Gönderi"
              loading="lazy"
            />
          )
        )}

        {post.musicUrl && (
          <div className="music-player">
            <small>♫ Gönderi müziği</small>
            <audio
              src={post.musicUrl}
              controls
              preload="none"
            />
          </div>
        )}
      </>
    );
  }

  function Post({ post }) {
    const liked = likes.some(
      l => l.post_id === post.id &&
           l.user_id === user.id
    );

    return (
      <article className="social-post">
        <div className="post-header">
          <Avatar id={post.user_id} />

          <button className="name-button"
            onClick={() => openProfile(post.user_id)}>
            <Name id={post.user_id} />
          </button>

          <button className="ghost"
            onClick={() => report(post.id)}>
            ⋯
          </button>
        </div>

        <Media post={post} />

        <div className="post-actions">
          <button className={liked ? "liked" : "ghost"}
            onClick={() => like(post.id)}>
            {liked ? "♥" : "♡"} {
              likes.filter(
                l => l.post_id === post.id
              ).length
            }
          </button>

          <span>
            💬 {comments.filter(
              c => c.post_id === post.id
            ).length}
          </span>
        </div>

        <p>{post.body}</p>

        <small>
          {new Date(post.created_at)
            .toLocaleString("tr-TR")}
        </small>

        <div className="comments-list">
          {comments.filter(c => c.post_id === post.id)
            .map(c => (
              <div key={c.id} className="comment-line">
                <Name id={c.user_id} />
                <p>{c.body}</p>
              </div>
            ))}
        </div>

        <form className="inline-form"
          onSubmit={e => comment(e, post.id)}>
          <input
            name="comment"
            maxLength="1000"
            placeholder="Yorum yaz..."
            required
          />
          <button>Gönder</button>
        </form>
      </article>
    );
  }

  const stories = posts.filter(p =>
    p.kind === "story" &&
    new Date(p.expires_at).getTime() > now
  );

  const reels = posts.filter(p => p.kind === "reel");

  const normalPosts = posts.filter(
    p => !p.kind || p.kind === "post"
  );

  const found = people.filter(p =>
    p.id !== user.id &&
    (
      (p.username || "") + " " +
      (p.full_name || "")
    ).toLocaleLowerCase("tr-TR")
      .includes(
        query.trim().replace(/^@/, "")
          .toLocaleLowerCase("tr-TR")
      )
  );

  function StoryBar() {
    return (
      <div className="story-bar">
        <button className="story-item" onClick={() => {
          setKind("story");
          setPage("create");
        }}>
          <div className="story-add">+</div>
          <small>Hikâye ekle</small>
        </button>

        {stories.map(s => (
          <button key={s.id}
            className="story-item"
            onClick={() => setStory(s)}>
            <img src={avatarFor(s.user_id)}
              alt="Hikâye" />
            <small>
              {person(s.user_id).username}
              <Badge verified={person(s.user_id).verified} />
            </small>
          </button>
        ))}
      </div>
    );
  }

  function avatarFor(id) {
    return person(id).avatar_url || logo;
  }

  function UserRow({ p }) {
    return (
      <div className="user-row">
        <Avatar id={p.id} />

        <div className="user-details">
          <button className="name-button"
            onClick={() => openProfile(p.id)}>
            <Name id={p.id} />
          </button>

          <small>{p.full_name}</small>
        </div>

        <button onClick={() => follow(p.id)}>
          {follows.some(f =>
            f.follower_id === user.id &&
            f.following_id === p.id
          ) ? "Takiptesin" : "Takip Et"}
        </button>

        <button className="ghost"
          onClick={() => openChat(p.id)}>
          Mesaj
        </button>
      </div>
    );
  }

  return (
    <div className="feed-v3">
      {notice && (
        <p className="message" role="status">
          {notice}
          <button className="ghost"
            onClick={() => setNotice("")}>×</button>
        </p>
      )}

      {page === "home" && <>
        <StoryBar />

        {announcements.map(a => (
          <div className="social-card" key={a.id}>
            <b>📢 CAN SOCIAL DUYURU</b>
            <p>{a.body}</p>
          </div>
        ))}

        <div className="social-card">
          <h2>Ana Sayfa</h2>
          <button onClick={() => {
            setKind("post");
            setPage("create");
          }}>
            + Yeni Gönderi
          </button>
        </div>

        {!normalPosts.length && (
          <p>Henüz gönderi paylaşılmamış.</p>
        )}

        {normalPosts.map(p => (
          <Post key={p.id} post={p} />
        ))}
      </>}

      {page === "create" && (
        <section className="social-card">
          <h2>Yeni Paylaşım</h2>

          <form onSubmit={publish}>
            <label>Paylaşım Türü
              <select value={kind}
                onChange={e => setKind(e.target.value)}>
                <option value="post">Gönderi</option>
                <option value="story">Hikâye</option>
                <option value="reel">Reels</option>
              </select>
            </label>

            <label>Açıklama
              <textarea
                maxLength="2000"
                placeholder="Neler düşünüyorsun?"
                value={body}
                onChange={e => setBody(e.target.value)}
              />
            </label>

            <label>Fotoğraf veya Video
              <input type="file"
                accept={kind === "reel"
                  ? "video/mp4,video/webm"
                  : "image/jpeg,image/png,image/webp,video/mp4,video/webm"}
                onChange={e =>
                  setMedia(e.target.files[0] || null)
                }
              />
            </label>

            <label>♫ Müzik Ekle
              <input type="file"
                accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg"
                onChange={e =>
                  setMusic(e.target.files[0] || null)
                }
              />
            </label>

            <small>
              Her dosya en fazla 20 MB.
              Yalnızca paylaşma hakkınız olan
              medya ve müzikleri kullanın.
            </small>

            <button disabled={busy}>
              {busy ? "Yükleniyor..." : "Paylaş"}
            </button>
          </form>
        </section>
      )}

      {page === "stories" && (
        <section className="social-card">
          <h2>Hikâyeler</h2>
          <StoryBar />
          <p>Hikâyeler 24 saat boyunca görünür.</p>
        </section>
      )}

      {page === "reels" && <>
        <div className="social-card">
          <h2>Reels</h2>

          <button onClick={() => {
            setKind("reel");
            setPage("create");
          }}>
            + Reels Paylaş
          </button>
        </div>

        {!reels.length && <p>Henüz Reels yok.</p>}

        <div className="reels-list">
          {reels.map(p => (
            <Post key={p.id} post={p} />
          ))}
        </div>
      </>}

      {page === "search" && (
        <section className="social-card">
          <h2>Profil Ara</h2>

          <input
            value={query}
            placeholder="Kullanıcı adı veya isim..."
            onChange={e => {
              setQuery(e.target.value);
              setSelectedProfile(null);
            }}
          />

          {selectedProfile ? (
            <div className="public-profile">
              <button className="ghost"
                onClick={() => setSelectedProfile(null)}>
                ← Arama sonuçları
              </button>

              <Avatar id={selectedProfile} size={100} />

              <h2><Name id={selectedProfile} /></h2>

              <p>{person(selectedProfile).full_name}</p>
              <p>{person(selectedProfile).bio}</p>

              <div className="profile-stats">
                <span>
                  {follows.filter(f =>
                    f.following_id === selectedProfile
                  ).length} Takipçi
                </span>

                <span>
                  {follows.filter(f =>
                    f.follower_id === selectedProfile
                  ).length} Takip
                </span>
              </div>

              <button onClick={() => follow(selectedProfile)}>
                {follows.some(f =>
                  f.follower_id === user.id &&
                  f.following_id === selectedProfile
                ) ? "Takibi Bırak" : "Takip Et"}
              </button>

              <button className="ghost"
                onClick={() => openChat(selectedProfile)}>
                Mesaj Gönder
              </button>

              {posts.filter(p =>
                p.user_id === selectedProfile &&
                p.kind !== "story"
              ).map(p => (
                <Post key={p.id} post={p} />
              ))}
            </div>
          ) : (
            <div>
              {found.map(p => (
                <UserRow key={p.id} p={p} />
              ))}

              {!found.length && (
                <p>Kullanıcı bulunamadı.</p>
              )}
            </div>
          )}
        </section>
      )}

      {page === "messages" && (
        <section className="social-card">
          <h2>Mesajlar</h2>

          <div className="chat-layout">
            <div className="chat-contacts">
              {people.filter(p => p.id !== user.id)
                .map(p => (
                  <button key={p.id}
                    className={
                      target === p.id ? "nav-active" : "ghost"
                    }
                    onClick={() => setTarget(p.id)}>
                    <Avatar id={p.id} />
                    <Name id={p.id} />

                    {messages.filter(m =>
                      m.sender_id === p.id &&
                      m.receiver_id === user.id &&
                      !m.read_at
                    ).length > 0 && (
                      <b className="unread-dot">●</b>
                    )}
                  </button>
                ))}
            </div>

            <div className="chat-panel">
              {target ? <>
                <div className="post-header">
                  <Avatar id={target} />
                  <Name id={target} />
                </div>

                <div className="chat-history">
                  {messages.filter(m =>
                    (m.sender_id === user.id &&
                     m.receiver_id === target) ||
                    (m.sender_id === target &&
                     m.receiver_id === user.id)
                  ).map(m => (
                    <div key={m.id}
                      className={
                        m.sender_id === user.id
                          ? "chat-bubble mine"
                          : "chat-bubble theirs"
                      }>
                      <div>{m.message}</div>
                      <small>
                        {new Date(m.created_at)
                          .toLocaleTimeString("tr-TR", {
                            hour: "2-digit",
                            minute: "2-digit"
                          })}

                        {m.sender_id === user.id &&
                          (m.read_at ? " · Görüldü" : " · Gönderildi")}
                      </small>
                    </div>
                  ))}
                </div>

                <form className="inline-form"
                  onSubmit={sendMessage}>
                  <input
                    value={chat}
                    maxLength="2000"
                    placeholder="Mesaj yaz..."
                    onChange={e => setChat(e.target.value)}
                    required
                  />

                  <button disabled={busy}>Gönder</button>
                </form>
              </> : (
                <p>Mesajlaşmak için bir kullanıcı seç.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {story &&
        new Date(story.expires_at).getTime() > now && (
          <div className="story-overlay">
            <div className="story-viewer">
              <div className="story-progress">
                <div style={{
                  width: Math.max(0, Math.min(
                    100,
                    (new Date(story.expires_at) - now) /
                      864000
                  )) + "%"
                }} />
              </div>

              <div className="post-header">
                <Avatar id={story.user_id} />
                <Name id={story.user_id} />
                <button onClick={() => setStory(null)}>×</button>
              </div>

              <Media post={story} />
              <p>{story.body}</p>

              <button className="ghost"
                onClick={() => report(story.id)}>
                Şikâyet Et
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
