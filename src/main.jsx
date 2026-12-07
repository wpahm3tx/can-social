
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";

import Admin from "./Admin.jsx";
import Music from "./Music.jsx";
import Explore from "./Explore.jsx";

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";
import "./style.css";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function Badge({ verified }) {
  if (!verified) return null;

  return (
    <svg className="verified" viewBox="0 0 24 24"
      width="19" height="19"
      role="img" aria-label="Doğrulanmış hesap">
      <path fill="#3897E9"
        d="M12 0L15 3L19 2L20 6L24 9L22 12L24 16L20 19L19 23L15 22L12 24L9 22L5 23L4 19L0 16L2 12L0 9L4 6L5 2L9 3Z" />
      <path d="M6 12L10 16L18 8"
        stroke="white" strokeWidth="2.8"
        fill="none" strokeLinejoin="round" />
    </svg>
  );
}

function Avatar({ person, size = 44 }) {
  return (
    <img className="avatar"
      src={safeUrl(person?.avatar_url) || logo}
      width={size} height={size}
      alt="Profil fotoğrafı" />
  );
}

function Name({ person }) {
  return (
    <strong>
      @{person?.username || "kullanici"}
      <Badge verified={person?.verified} />
    </strong>
  );
}

async function signed(bucket, path, seconds = 3600) {
  if (!path) return null;

  const result = await db.storage.from(bucket)
    .createSignedUrl(path, seconds);

  return result.data?.signedUrl || null;
}

async function uploadMedia(file, userId) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm"
  };

  if (!extensions[file.type]) {
    throw new Error("Desteklenmeyen dosya biçimi.");
  }

  if (file.size > 20971520) {
    throw new Error("Dosya en fazla 20 MB olabilir.");
  }

  const path = userId + "/" +
    crypto.randomUUID() + "." + extensions[file.type];

  check(await db.storage.from("social-media")
    .upload(path, file, {
      contentType: file.type
    }));

  return path;
}

async function preparePost(post) {
  const seconds = post.kind === "story"
    ? Math.max(1, Math.min(3600,
        Math.floor(
          (new Date(post.expires_at) - Date.now()) / 1000
        )))
    : 3600;

  let musicUrl = null;
  let song = null;

  if (post.music_id) {
    const result = await db.from("social_music")
      .select("*")
      .eq("id", post.music_id)
      .maybeSingle();

    song = result.data;

    if (song) {
      musicUrl = await signed(
        "music-library",
        song.audio_path,
        seconds
      );
    }
  } else if (
    post.external_music_source === "openverse" &&
    ["cc0", "pdm"].includes(post.external_music_license)
  ) {
    musicUrl = safeUrl(post.external_music_url);
  } else if (post.music_path) {
    musicUrl = await signed(
      "social-media", post.music_path, seconds
    );
  }

  return {
    ...post,
    song,
    musicUrl,
    mediaUrl: await signed(
      "social-media", post.media_path, seconds
    )
  };
}

function Media({ post }) {
  return (
    <>
      {post.mediaUrl && (
        post.media_type === "video" ? (
          <video className="media"
            src={post.mediaUrl}
            controls playsInline
            preload="metadata"
            loop={post.kind === "reel"} />
        ) : (
          <img className="media"
            src={post.mediaUrl}
            alt="Paylaşım"
            loading="lazy" />
        )
      )}

      {post.musicUrl && (
        <div className="music-player">
          <strong>
            ♫ {post.external_music_title ||
                post.song?.title || "Gönderi müziği"}
          </strong>

          <small>
            {post.external_music_artist ||
             post.song?.artist || ""}
          </small>

          <audio controls preload="none"
            src={post.musicUrl} />

          {safeUrl(post.external_music_link) && (
            <a href={safeUrl(post.external_music_link)}
              target="_blank" rel="noopener noreferrer">
              Müzik kaynağı · {post.external_music_license}
            </a>
          )}
        </div>
      )}

      {/^[A-Za-z0-9_-]{11}$/.test(
        post.youtube_id || ""
      ) && (
        <iframe
          className="youtube-player"
          src={
            "https://www.youtube-nocookie.com/embed/" +
            post.youtube_id
          }
          title="YouTube video"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />
      )}
    </>
  );
}

function PostCard({
  post, person, user, likes, comments,
  saved, admin, onLike, onComment,
  onDelete, onSave, onReport, onProfile
}) {
  const liked = likes.some(l =>
    l.post_id === post.id && l.user_id === user.id
  );

  const isSaved = saved.some(s => s.post_id === post.id);

  return (
    <article className="card post">
      <div className="post-header">
        <Avatar person={person(post.user_id)} />

        <button className="plain"
          onClick={() => onProfile(post.user_id)}>
          <Name person={person(post.user_id)} />
        </button>

        <div className="push actions">
          {(post.user_id === user.id || admin) && (
            <button className="ghost"
              onClick={() => onDelete(post)}>
              Sil
            </button>
          )}

          <button className="ghost"
            onClick={() => onReport(post.id)}>
            ⋯
          </button>
        </div>
      </div>

      <Media post={post} />

      <div className="post-actions">
        <button
          className={liked ? "liked" : "ghost"}
          onClick={() => onLike(post.id)}>
          {liked ? "♥" : "♡"}
          {" "}
          {likes.filter(l =>
            l.post_id === post.id).length}
        </button>

        <span>
          Yorum {comments.filter(c =>
            c.post_id === post.id).length}
        </span>

        {post.kind !== "story" && (
          <button className="ghost push"
            onClick={() => onSave(post.id)}>
            {isSaved ? "Kaydedildi" : "Kaydet"}
          </button>
        )}
      </div>

      <p>{post.body}</p>

      <small>
        {new Date(post.created_at)
          .toLocaleString("tr-TR")}
      </small>

      {comments.filter(c =>
        c.post_id === post.id).map(c => (
        <div className="comment" key={c.id}>
          <Name person={person(c.user_id)} />
          <p>{c.body}</p>
        </div>
      ))}

      <form className="inline" onSubmit={async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const text = new FormData(form).get("comment");
        if (await onComment(post.id, text)) {
          form.reset();
        }
      }}>
        <input name="comment"
          maxLength="1000"
          placeholder="Yorum yaz..." required />
        <button>Gönder</button>
      </form>
    </article>
  );
}

function Social({
  user, profile, page, setPage,
  admin, onEdit
}) {
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [likes, setLikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [follows, setFollows] = useState([]);
  const [saved, setSaved] = useState([]);
  const [messages, setMessages] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [target, setTarget] = useState(null);
  const [viewProfile, setViewProfile] = useState(null);
  const [openedPost, setOpenedPost] = useState(null);
  const [story, setStory] = useState(null);
  const [viewers, setViewers] = useState([]);
  const [kind, setKind] = useState("post");
  const [musicOpen, setMusicOpen] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState(null);
  const [chat, setChat] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  function person(id) {
    return people.find(p => p.id === id) ||
      (id === user.id ? profile : {});
  }

  async function run(fn) {
    try {
      setNotice("");
      await fn();
      return true;
    } catch (e) {
      setNotice(e.message || "Bir hata oluştu.");
      return false;
    }
  }

  async function load() {
    const tasks = [
      ["Gönderiler",
        db.from("social_posts").select("*")
          .order("created_at", { ascending: false }).limit(100),
        async rows => setPosts(await Promise.all(
          rows.map(preparePost)))],

      ["Takipçiler",
        db.from("social_follows").select("*"),
        setFollows],

      ["Beğeniler",
        db.from("social_likes").select("*"),
        setLikes],

      ["Yorumlar",
        db.from("social_comments").select("*")
          .order("created_at"),
        setComments],

      ["Kaydedilenler",
        db.from("social_saved").select("*")
          .eq("user_id", user.id),
        setSaved],

      ["Duyurular",
        db.from("social_announcements").select("*")
          .order("created_at", { ascending: false })
          .limit(5),
        setAnnouncements]
    ];

    const errors = [];

    await Promise.all(tasks.map(async ([name, request, setter]) => {
      try {
        await setter(check(await request));
      } catch (e) {
        errors.push(name + ": " + e.message);
      }
    }));

    try {
      const rows = check(await db.from("profiles")
        .select("*").limit(500));

      const status = check(await db.from("social_status")
        .select("user_id,verified"));

      setPeople(rows.map(p => ({
        ...p,
        verified: status.some(s =>
          s.user_id === p.id && s.verified)
      })));
    } catch (e) {
      errors.push("Profiller: " + e.message);
    }

    if (errors.length) {
      setNotice(errors.join(" | "));
    }
  }

  useEffect(() => {
    load();

    const clock = setInterval(
      () => setNow(Date.now()), 1000
    );

    const refresh = setInterval(load, 60000);

    return () => {
      clearInterval(clock);
      clearInterval(refresh);
    };
  }, []);

  function create(type) {
    setKind(type);
    setSelectedMusic(null);
    setPage("create");
  }

  async function publish(e) {
    e.preventDefault();
    if (busy) return;

    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("media");
    const body = String(data.get("body") || "").trim();

    let path = null;
    let inserted = false;

    setBusy(true);
    setNotice("");

    try {
      if (!body && !file?.size && !selectedMusic) {
        throw new Error("Bir içerik eklemelisin.");
      }

      if (kind !== "post" && !file?.size) {
        throw new Error("Fotoğraf veya video gerekli.");
      }

      if (kind === "reel" &&
          !file?.type.startsWith("video/")) {
        throw new Error("Reels için video seç.");
      }

      if (file?.size) {
        path = await uploadMedia(file, user.id);
      }

      const external =
        selectedMusic?.type === "openverse";

      if (external && (
        !["cc0", "pdm"].includes(selectedMusic.license) ||
        !safeUrl(selectedMusic.url)
      )) {
        throw new Error("Geçersiz müzik kaynağı.");
      }

      const youtube =
        selectedMusic?.type === "youtube"
          ? selectedMusic.videoId : null;

      check(await db.from("social_posts").insert({
        user_id: user.id,
        body: body || (
          kind === "story" ? "Hikâye" :
          kind === "reel" ? "Reels" : "Yeni paylaşım"
        ),
        kind,
        media_path: path,
        media_type: path
          ? file.type.startsWith("video/")
            ? "video" : "image"
          : null,
        music_id: null,
        music_path: null,
        youtube_id: youtube,
        external_music_source: external
          ? "openverse" : null,
        external_music_url: external
          ? selectedMusic.url : null,
        external_music_title: external
          ? selectedMusic.title : null,
        external_music_artist: external
          ? selectedMusic.artist : null,
        external_music_license: external
          ? selectedMusic.license : null,
        external_music_link: external
          ? selectedMusic.link : null
      }));

      inserted = true;
      form.reset();

      setSelectedMusic(null);
      setPage(
        kind === "story" ? "stories" :
        kind === "reel" ? "reels" : "home"
      );

      setNotice("Paylaşım başarıyla yayınlandı.");
      await load();

    } catch (e) {
      if (!inserted && path) {
        await db.storage.from("social-media")
          .remove([path]);
      }

      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deletePost(post) {
    if (!confirm("Bu içerik kalıcı olarak silinsin mi?")) {
      return;
    }

    await run(async () => {
      const deleted = check(await db.from("social_posts")
        .delete().eq("id", post.id)
        .select("id").maybeSingle());

      if (!deleted) {
        throw new Error("Silme yetkiniz yok veya içerik bulunamadı.");
      }

      setPosts(old => old.filter(p => p.id !== post.id));
      setStory(null);
      setOpenedPost(null);

      const paths = [
        post.media_path,
        post.music_path
      ].filter(Boolean);

      if (paths.length) {
        const result = await db.storage
          .from("social-media").remove([...new Set(paths)]);

        if (result.error) {
          throw new Error(
            "İçerik silindi ancak medya temizlenemedi: " +
            result.error.message
          );
        }
      }

      setNotice("İçerik silindi.");
      await load();
    });
  }

  async function like(id) {
    await run(async () => {
      const exists = likes.some(l =>
        l.post_id === id && l.user_id === user.id
      );

      if (exists) {
        check(await db.from("social_likes")
          .delete().eq("post_id", id)
          .eq("user_id", user.id));
      } else {
        check(await db.from("social_likes").insert({
          user_id: user.id,
          post_id: id
        }));
      }

      await load();
    });
  }

  async function save(id) {
    await run(async () => {
      if (saved.some(s => s.post_id === id)) {
        check(await db.from("social_saved")
          .delete().eq("user_id", user.id)
          .eq("post_id", id));
      } else {
        check(await db.from("social_saved").insert({
          user_id: user.id,
          post_id: id
        }));
      }

      await load();
    });
  }

  async function comment(id, text) {
    if (!text?.trim()) return false;

    return run(async () => {
      check(await db.from("social_comments").insert({
        user_id: user.id,
        post_id: id,
        body: text.trim()
      }));

      await load();
    });
  }

  async function follow(id) {
    if (id === user.id) return;

    await run(async () => {
      const exists = follows.some(f =>
        f.follower_id === user.id &&
        f.following_id === id
      );

      if (exists) {
        check(await db.from("social_follows").delete()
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

  async function report(id) {
    const reason = prompt("Şikâyet nedeni:");

    if (!reason?.trim()) return;

    await run(async () => {
      check(await db.from("social_reports").insert({
        reporter: user.id,
        post_id: id,
        reason: reason.trim().slice(0, 500)
      }));

      setNotice("Şikâyet yöneticilere gönderildi.");
    });
  }

  async function openStory(post) {
    setStory(post);
    setViewers([]);

    await run(async () => {
      if (post.user_id !== user.id) {
        const result = await db.from("social_views").insert({
          user_id: user.id,
          post_id: post.id
        });

        if (result.error &&
            result.error.code !== "23505") {
          throw result.error;
        }
      } else {
        setViewers(check(await db.from("social_views")
          .select("*").eq("post_id", post.id)));
      }
    });
  }

  async function loadMessages() {
    const rows = check(await db.from("social_messages")
      .select("*")
      .or(
        "sender_id.eq." + user.id +
        ",receiver_id.eq." + user.id
      )
      .order("created_at", { ascending: false })
      .limit(500));

    setMessages([...rows].reverse());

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

    const refresh = () => loadMessages()
      .catch(e => setNotice(e.message));

    refresh();

    const timer = setInterval(refresh, 2000);

    return () => clearInterval(timer);
  }, [page, target]);

  async function send(e) {
    e.preventDefault();

    if (!target || !chat.trim() || busy) return;

    setBusy(true);

    await run(async () => {
      check(await db.from("social_messages").insert({
        sender_id: user.id,
        receiver_id: target,
        message: chat.trim()
      }));

      setChat("");
      await loadMessages();
    });

    setBusy(false);
  }

  function openProfile(id) {
    setOpenedPost(null);
    setViewProfile(id);
    setPage("profile-view");
  }

  function openChat(id) {
    setTarget(id);
    setPage("messages");
  }

  const stories = posts.filter(p =>
    p.kind === "story" &&
    new Date(p.expires_at).getTime() > now
  );

  const normal = posts.filter(p =>
    !p.kind || p.kind === "post"
  );

  const reels = posts.filter(p => p.kind === "reel");

  function renderPost(post) {
    return (
      <PostCard key={post.id}
        post={post}
        person={person}
        user={user}
        likes={likes}
        comments={comments}
        saved={saved}
        admin={admin}
        onLike={like}
        onComment={comment}
        onDelete={deletePost}
        onSave={save}
        onReport={report}
        onProfile={openProfile} />
    );
  }

  const storyBar = (
    <div className="story-bar">
      <button className="story-item"
        onClick={() => create("story")}>
        <div className="story-add">+</div>
        <small>Hikâye ekle</small>
      </button>

      {stories.map(s => (
        <button className="story-item"
          key={s.id}
          onClick={() => openStory(s)}>
          <Avatar person={person(s.user_id)} size={72} />
          <small>
            {person(s.user_id).username}
            <Badge verified={person(s.user_id).verified} />
          </small>
        </button>
      ))}
    </div>
  );

  const profileId =
    page === "profile" ? user.id : viewProfile;

  return (
    <div className="feed">

      {notice && (
        <p className="message" role="status">
          {notice}
          <button className="plain"
            onClick={() => setNotice("")}>×</button>
        </p>
      )}

      {page === "home" && (
        <>
          {storyBar}

          {announcements.map(a => (
            <section className="card" key={a.id}>
              <strong>CAN SOCIAL DUYURU</strong>
              <p>{a.body}</p>
            </section>
          ))}

          <div className="heading card">
            <h2>Ana Sayfa</h2>
            <button onClick={() => create("post")}>
              + Gönderi
            </button>
          </div>

          {normal.map(renderPost)}

          {!normal.length && <p>Henüz gönderi yok.</p>}
        </>
      )}

      {page === "search" && (
        <Explore
          db={db}
          user={user}
          logo={logo}
          onProfile={openProfile}
          onPost={p => run(async () => {
            setOpenedPost(await preparePost(p));
          })}
        />
      )}

      {page === "music" && (
        <Music onSelect={song => {
          setSelectedMusic(song);
          setKind("post");
          setPage("create");
        }} />
      )}

      {page === "create" && (
        <section className="card">
          <h2>Yeni Paylaşım</h2>

          <form onSubmit={publish}>
            <label>Paylaşım türü
              <select value={kind}
                onChange={e => setKind(e.target.value)}>
                <option value="post">Gönderi</option>
                <option value="story">Hikâye</option>
                <option value="reel">Reels</option>
              </select>
            </label>

            <textarea name="body"
              placeholder="Açıklama yaz..."
              maxLength="2000" />

            <label>Fotoğraf veya video
              <input type="file" name="media"
                accept={kind === "reel"
                  ? "video/mp4,video/webm"
                  : "image/jpeg,image/png,image/webp,video/mp4,video/webm"} />
            </label>

            <button type="button"
              onClick={() => setMusicOpen(true)}>
              ♫ Müzik Ekle
            </button>

            {selectedMusic && (
              <div className="song">
                <div className="song-cover">♫</div>

                <div className="grow">
                  <strong>
                    {selectedMusic.title || "YouTube videosu"}
                  </strong>
                  <small>{selectedMusic.artist || ""}</small>
                </div>

                <button type="button" className="ghost"
                  onClick={() => setSelectedMusic(null)}>
                  Kaldır
                </button>
              </div>
            )}

            <button disabled={busy}>
              {busy ? "Yükleniyor..." : "Paylaş"}
            </button>
          </form>
        </section>
      )}

      {page === "stories" && (
        <section className="card">
          <h2>Hikâyeler</h2>
          {storyBar}
          <p>Hikâyeler 24 saat boyunca görünür.</p>
        </section>
      )}

      {page === "reels" && (
        <>
          <div className="card heading">
            <h2>Reels</h2>
            <button onClick={() => create("reel")}>
              + Reels Paylaş
            </button>
          </div>

          <div className="reels">
            {reels.map(renderPost)}
            {!reels.length && <p>Henüz Reels yok.</p>}
          </div>
        </>
      )}

      {page === "saved" && (
        <>
          <h2>Kaydedilenler</h2>

          {posts.filter(p =>
            saved.some(s => s.post_id === p.id)
          ).map(renderPost)}

          {!saved.length && (
            <p>Henüz kayıtlı gönderin yok.</p>
          )}
        </>
      )}

      {["profile", "profile-view"].includes(page) &&
        profileId && (
          <>
            <section className="card profile-view">
              <Avatar person={person(profileId)} size={115} />
              <h2><Name person={person(profileId)} /></h2>
              <p>{person(profileId).full_name}</p>
              <p>{person(profileId).bio}</p>

              {safeUrl(person(profileId).website) && (
                <a href={safeUrl(person(profileId).website)}
                  target="_blank" rel="noopener noreferrer">
                  {person(profileId).website}
                </a>
              )}

              <div className="profile-counts">
                <span>
                  {posts.filter(p =>
                    p.user_id === profileId &&
                    p.kind !== "story").length} Gönderi
                </span>

                <span>
                  {follows.filter(f =>
                    f.following_id === profileId
                  ).length} Takipçi
                </span>

                <span>
                  {follows.filter(f =>
                    f.follower_id === profileId
                  ).length} Takip
                </span>
              </div>

              {profileId === user.id ? (
                <button onClick={onEdit}>
                  Profili Düzenle
                </button>
              ) : (
                <div className="actions">
                  <button onClick={() => follow(profileId)}>
                    {follows.some(f =>
                      f.follower_id === user.id &&
                      f.following_id === profileId
                    ) ? "Takibi Bırak" : "Takip Et"}
                  </button>

                  <button className="ghost"
                    onClick={() => openChat(profileId)}>
                    Mesaj Gönder
                  </button>
                </div>
              )}
            </section>

            {posts.filter(p =>
              p.user_id === profileId &&
              p.kind !== "story"
            ).map(renderPost)}
          </>
        )}

      {page === "messages" && (
        <section className="card">
          <h2>Mesajlar</h2>

          <div className="chat-layout">
            <div className="contacts">
              {people.filter(p => p.id !== user.id)
                .map(p => (
                  <button key={p.id}
                    className={target === p.id ? "" : "ghost"}
                    onClick={() => setTarget(p.id)}>
                    <Avatar person={p} size={35} />
                    <Name person={p} />

                    {messages.some(m =>
                      m.sender_id === p.id &&
                      m.receiver_id === user.id &&
                      !m.read_at
                    ) && <span>●</span>}
                  </button>
                ))}
            </div>

            <div className="chat-panel">
              {target ? (
                <>
                  <div className="post-header">
                    <Avatar person={person(target)} />
                    <Name person={person(target)} />
                  </div>

                  <div className="chat-history">
                    {messages.filter(m =>
                      (m.sender_id === user.id &&
                       m.receiver_id === target) ||
                      (m.sender_id === target &&
                       m.receiver_id === user.id)
                    ).map(m => (
                      <div key={m.id}
                        className={"bubble " +
                          (m.sender_id === user.id
                            ? "mine" : "theirs")}>
                        {m.message}

                        <small>
                          {new Date(m.created_at)
                            .toLocaleTimeString("tr-TR", {
                              hour: "2-digit",
                              minute: "2-digit"
                            })}

                          {m.sender_id === user.id &&
                            (m.read_at
                              ? " · Görüldü"
                              : " · Gönderildi")}
                        </small>
                      </div>
                    ))}
                  </div>

                  <form className="inline" onSubmit={send}>
                    <input
                      value={chat}
                      onChange={e => setChat(e.target.value)}
                      placeholder="Mesaj yaz..."
                      maxLength="2000"
                      required />

                    <button disabled={busy}>Gönder</button>
                  </form>
                </>
              ) : (
                <p>Mesajlaşmak için bir kullanıcı seç.</p>
              )}
            </div>
          </div>
        </section>
      )}

      {musicOpen && (
        <div className="overlay">
          <div className="modal">
            <Music
              onClose={() => setMusicOpen(false)}
              onSelect={song => {
                setSelectedMusic(song);
                setMusicOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {openedPost && (
        <div className="overlay">
          <div className="modal">
            <button onClick={() => setOpenedPost(null)}>
              Kapat ×
            </button>
            {renderPost(openedPost)}
          </div>
        </div>
      )}

      {story &&
        new Date(story.expires_at).getTime() > now && (
          <div className="overlay">
            <div className="modal card story-viewer">

              <div className="post-header">
                <Avatar person={person(story.user_id)} />
                <Name person={person(story.user_id)} />

                <button className="push"
                  onClick={() => setStory(null)}>×</button>
              </div>

              <Media post={story} />
              <p>{story.body}</p>

              {story.user_id === user.id && (
                <>
                  <h3>{viewers.length} görüntüleme</h3>

                  {viewers.map(v => (
                    <div className="user-row" key={v.user_id}>
                      <Avatar person={person(v.user_id)} />
                      <Name person={person(v.user_id)} />
                    </div>
                  ))}
                </>
              )}

              {(story.user_id === user.id || admin) && (
                <button onClick={() => deletePost(story)}>
                  Hikâyeyi Sil
                </button>
              )}
            </div>
          </div>
        )}
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState({});
  const [admin, setAdmin] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState("home");
  const [mode, setMode] = useState("login");
  const [editing, setEditing] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn) {
    setBusy(true);
    setNotice("");

    try {
      await fn();
    } catch (e) {
      setNotice(e.message || "Bir hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    db.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message);
      setSession(data?.session || null);
      if (!data?.session) setLoading(false);
    });

    const { data } = db.auth.onAuthStateChange(
      (event, s) => {
        setSession(s);
        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
        }
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;

    setAllowed(false);
    setAdmin(false);

    if (!session) {
      setLoading(false);
      return;
    }

    setLoading(true);

    async function load() {
      try {
        const enabled = check(await db.rpc("social_active"));

        if (!enabled) {
          throw new Error("Hesabınız yasaklanmış.");
        }

        const p = check(await db.from("profiles")
          .select("*").eq("id", session.user.id)
          .maybeSingle());

        const role = check(
          await db.rpc("social_is_admin")
        );

        const status = check(await db.from("social_status")
          .select("verified")
          .eq("user_id", session.user.id)
          .maybeSingle());

        if (!active) return;

        setProfile({
          ...(p || {
            username: session.user.user_metadata?.username || "",
            full_name: session.user.user_metadata?.full_name || "",
            bio: "",
            website: ""
          }),
          verified: status?.verified === true
        });

        setAdmin(role === true);
        setAllowed(true);
        setEditing(!p);
      } catch (e) {
        if (active) setNotice(e.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => { active = false; };
  }, [session?.user.id]);

  async function authenticate(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    await run(async () => {
      const email = String(data.get("email") || "").trim();
      const password = String(data.get("password") || "");

      if (recovery) {
        check(await db.auth.updateUser({ password }));
        setRecovery(false);
        setNotice("Şifreniz değiştirildi.");

      } else if (mode === "register") {
        if (password !== data.get("repeat")) {
          throw new Error("Şifreler aynı değil.");
        }

        const result = check(await db.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: String(data.get("username"))
                .trim().toLowerCase(),
              full_name: String(data.get("full_name")).trim()
            },
            emailRedirectTo: window.location.origin
          }
        }));

        setNotice(result.session
          ? "Hesabınız oluşturuldu."
          : "E-posta onay bağlantısını kontrol edin.");

      } else if (mode === "forgot") {
        check(await db.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin
        }));

        setNotice("Şifre sıfırlama bağlantısı gönderildi.");

      } else {
        check(await db.auth.signInWithPassword({
          email, password
        }));
      }
    });
  }

  async function saveProfile(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    await run(async () => {
      let avatarUrl = profile.avatar_url || null;
      const file = data.get("avatar");

      if (file?.size) {
        const types = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (!types[file.type] || file.size > 5242880) {
          throw new Error("En fazla 5 MB JPG, PNG veya WEBP seç.");
        }

        const path =
          session.user.id + "/avatar." + types[file.type];

        check(await db.storage.from("avatars")
          .upload(path, file, {
            upsert: true,
            contentType: file.type
          }));

        avatarUrl = db.storage.from("avatars")
          .getPublicUrl(path).data.publicUrl +
          "?v=" + Date.now();
      }

      const result = await db.from("profiles").upsert({
        id: session.user.id,
        username: String(data.get("username"))
          .trim().toLowerCase(),
        full_name: String(data.get("full_name")).trim(),
        bio: String(data.get("bio") || ""),
        website: String(data.get("website") || ""),
        avatar_url: avatarUrl
      }).select().single();

      if (result.error?.code === "23505") {
        throw new Error("Bu kullanıcı adı alınmış.");
      }

      setProfile({
        ...check(result),
        verified: profile.verified
      });

      setEditing(false);
      setPage("profile");
      setNotice("Profil kaydedildi.");
    });
  }

  async function logout() {
    await run(async () => {
      check(await db.auth.signOut());
      setSession(null);
      setProfile({});
      setPage("home");
      setMode("login");
      setRecovery(false);
      setEditing(false);
    });
  }

  if (loading) {
    return (
      <div className="auth-screen">
        <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
        <h2>CAN SOCIAL</h2>
        <p>Yükleniyor...</p>
      </div>
    );
  }

  if (!session || recovery) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
          <h1>CAN <span>SOCIAL</span></h1>
          <p>Türkiye'den dünyaya 🇹🇷</p>

          <h2>
            {recovery ? "Yeni Şifre" :
             mode === "register" ? "Hesap Oluştur" :
             mode === "forgot" ? "Şifremi Unuttum" :
             "Giriş Yap"}
          </h2>

          <form key={mode} onSubmit={authenticate}>
            {!recovery && mode === "register" && (
              <>
                <input name="full_name"
                  placeholder="Ad Soyad"
                  maxLength="80" required />

                <input name="username"
                  placeholder="Kullanıcı adı"
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required />
              </>
            )}

            {!recovery && (
              <input name="email" type="email"
                placeholder="E-posta" required />
            )}

            {(recovery || mode !== "forgot") && (
              <input name="password" type="password"
                placeholder="Şifre"
                minLength={mode === "login" && !recovery ? 1 : 8}
                required />
            )}

            {!recovery && mode === "register" && (
              <input name="repeat" type="password"
                placeholder="Şifre tekrar" required />
            )}

            <button disabled={busy}>
              {busy ? "İşleniyor..." :
               recovery ? "Şifreyi Kaydet" :
               mode === "register" ? "Kayıt Ol" :
               mode === "forgot" ? "Bağlantı Gönder" :
               "Giriş Yap"}
            </button>
          </form>

          {!recovery && (
            <>
              <button className="ghost" onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setNotice("");
              }}>
                {mode === "login"
                  ? "Hesap Oluştur" : "Girişe Dön"}
              </button>

              {mode === "login" && (
                <button className="ghost"
                  onClick={() => setMode("forgot")}>
                  Şifremi Unuttum
                </button>
              )}
            </>
          )}

          {notice && <p className="message">{notice}</p>}

          <small>© 2026 CAN SOFTWARE · V4.0</small>
        </section>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <img src={logo} className="brand-logo" alt="CAN SOCIAL" />
          <p>{notice || "Hesap bilgileri yüklenemedi."}</p>
          <button onClick={logout}>Çıkış Yap</button>
        </section>
      </div>
    );
  }

  const menu = [
    ["home", "⌂", "Ana Sayfa"],
    ["search", "⌕", "Keşfet"],
    ["messages", "✉", "Mesajlar"],
    ["stories", "◉", "Hikâyeler"],
    ["reels", "▶", "Reels"],
    ["music", "♫", "Müzikler"],
    ["create", "+", "Oluştur"],
    ["saved", "▣", "Kaydedilenler"],
    ["profile", "◎", "Profilim"]
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <img src={logo} className="sidebar-logo" alt="CAN SOCIAL" />
        <h2>CAN <span>SOCIAL</span></h2>

        {menu.map(([id, icon, label]) => (
          <button key={id}
            className={page === id ? "nav active" : "nav"}
            onClick={() => {
              setEditing(false);
              setPage(id);
            }}>
            <span>{icon}</span>
            <b>{label}</b>
          </button>
        ))}

        {admin && (
          <button className="nav"
            onClick={() => setPage("admin")}>
            🛡 Admin Paneli
          </button>
        )}

        <button className="nav" onClick={logout}>
          Çıkış Yap
        </button>
      </aside>

      <div className="content">
        <div className="topbar">
          <img src={logo} alt="CAN SOCIAL" />
          <strong>CAN SOCIAL</strong>

          <div className="push">
            <Name person={profile} />
          </div>
        </div>

        {notice && <p className="message">{notice}</p>}

        {page === "admin" && admin ? (
          <Admin db={db} close={() => setPage("home")} />
        ) : editing || !profile.username ? (
          <section className="card">
            <h2>Profili Düzenle</h2>
            <Avatar person={profile} size={110} />

            <form onSubmit={saveProfile}>
              <label>Profil fotoğrafı
                <input name="avatar" type="file"
                  accept="image/jpeg,image/png,image/webp" />
              </label>

              <label>Ad Soyad
                <input name="full_name"
                  defaultValue={profile.full_name}
                  maxLength="80" required />
              </label>

              <label>Kullanıcı adı
                <input name="username"
                  defaultValue={profile.username}
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required />
              </label>

              <label>Biyografi
                <textarea name="bio"
                  defaultValue={profile.bio}
                  maxLength="150" />
              </label>

              <label>Web sitesi
                <input name="website" type="url"
                  defaultValue={profile.website}
                  maxLength="250" />
              </label>

              <button disabled={busy}>Profili Kaydet</button>
            </form>
          </section>
        ) : (
          <Social
            key={session.user.id}
            user={session.user}
            profile={profile}
            page={page}
            setPage={setPage}
            admin={admin}
            onEdit={() => setEditing(true)}
          />
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
