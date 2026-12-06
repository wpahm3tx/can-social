
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";
import Admin from "./Admin.jsx";
import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";
import "./style.css";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

const empty = {
  username: "",
  full_name: "",
  bio: "",
  website: "",
  avatar_url: ""
};

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function Badge({ verified }) {
  if (!verified) return null;

  return (
    <svg
      className="verified"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      aria-label="Doğrulanmış hesap"
      role="img"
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

function Avatar({ person, size = 45 }) {
  return (
    <img
      className="avatar"
      src={person?.avatar_url || logo}
      width={size}
      height={size}
      alt="Profil fotoğrafı"
    />
  );
}

function Name({ person }) {
  return (
    <strong>
      {person?.username
        ? "@" + person.username
        : "CAN SOCIAL üyesi"}
      <Badge verified={person?.verified} />
    </strong>
  );
}

async function signed(bucket, path, seconds = 3600) {
  if (!path) return null;

  const result = await db.storage
    .from(bucket)
    .createSignedUrl(path, seconds);

  return result.data?.signedUrl || null;
}

async function upload(bucket, file, prefix = "") {
  if (!file) return null;

  const types = {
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

  if (!types[file.type]) {
    throw new Error("Desteklenmeyen dosya biçimi.");
  }

  if (file.size > 20971520) {
    throw new Error("Dosya en fazla 20 MB olabilir.");
  }

  const path =
    prefix + crypto.randomUUID() + "." + types[file.type];

  check(await db.storage.from(bucket).upload(
    path,
    file,
    { contentType: file.type }
  ));

  return path;
}

function MusicLibrary({ admin = false, onSelect, onClose }) {
  const [songs, setSongs] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Tümü");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(null);

  const categories = [
    "Tümü", "Türkçe", "Pop", "Rap",
    "Arabesk", "Rock", "Yabancı", "Elektronik"
  ];

  async function load() {
    try {
      const rows = check(await db.from("social_music")
        .select("*")
        .order("created_at", { ascending: false }));

      const prepared = await Promise.all(
        rows.map(async song => ({
          ...song,
          audioUrl: await signed(
            "music-library", song.audio_path
          ),
          coverUrl: await signed(
            "music-library", song.cover_path
          )
        }))
      );

      setSongs(prepared);
    } catch (e) {
      setNotice(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const uploaded = [];
    let saved = false;

    setBusy(true);
    setNotice("");

    try {
      const audio = data.get("audio");
      const cover = data.get("cover");

      if (!audio?.size ||
          !audio.type.startsWith("audio/")) {
        throw new Error("Bir müzik dosyası seçin.");
      }

      const audioPath = await upload(
        "music-library", audio
      );

      uploaded.push(audioPath);

      let coverPath = null;

      if (cover?.size) {
        if (!cover.type.startsWith("image/")) {
          throw new Error("Geçerli kapak resmi seçin.");
        }

        coverPath = await upload(
          "music-library", cover
        );

        uploaded.push(coverPath);
      }

      check(await db.from("social_music").insert({
        title: String(data.get("title")).trim(),
        artist: String(data.get("artist")).trim(),
        category: data.get("category"),
        audio_path: audioPath,
        cover_path: coverPath
      }));

      saved = true;
      form.reset();

      setNotice("Müzik kütüphaneye eklendi.");
      await load();

    } catch (e) {
      if (!saved && uploaded.length) {
        await db.storage
          .from("music-library")
          .remove(uploaded);
      }

      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(song) {
    if (!confirm("Müzik silinsin mi?")) return;

    try {
      check(await db.from("social_music")
        .delete()
        .eq("id", song.id));

      check(await db.storage
        .from("music-library")
        .remove([
          song.audio_path,
          song.cover_path
        ].filter(Boolean)));

      setPlaying(null);
      await load();
    } catch (e) {
      setNotice(e.message);
    }
  }

  const found = songs.filter(song =>
    (song.title + " " + song.artist)
      .toLocaleLowerCase("tr-TR")
      .includes(query.toLocaleLowerCase("tr-TR")) &&
    (category === "Tümü" || song.category === category)
  );

  return (
    <section className="card music-library">
      <div className="heading">
        <h2>♫ CAN SOCIAL MUSIC</h2>
        {onClose && <button onClick={onClose}>×</button>}
      </div>

      {notice && <p className="message">{notice}</p>}

      {admin && (
        <form onSubmit={add}>
          <h3>Yeni Müzik Yükle</h3>

          <input
            name="title"
            placeholder="Şarkı adı"
            maxLength="150"
            required
          />

          <input
            name="artist"
            placeholder="Sanatçı"
            maxLength="150"
            required
          />

          <select name="category">
            {categories.slice(1).map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>

          <label>
            Müzik dosyası
            <input
              type="file"
              name="audio"
              accept="audio/mpeg,audio/mp4,audio/wav,audio/ogg"
              required
            />
          </label>

          <label>
            Albüm kapağı
            <input
              type="file"
              name="cover"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>

          <button disabled={busy}>
            {busy ? "Yükleniyor..." : "Müziği Yayınla"}
          </button>

          <small>
            Yalnızca yayınlama hakkına sahip olduğunuz
            müzikleri yükleyin.
          </small>
        </form>
      )}

      <input
        placeholder="Şarkı veya sanatçı ara..."
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      <div className="categories">
        {categories.map(c => (
          <button
            key={c}
            className={category === c ? "" : "ghost"}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {!found.length && <p>Henüz müzik bulunamadı.</p>}

      {found.map(song => (
        <div className="song" key={song.id}>
          {song.coverUrl ? (
            <img src={song.coverUrl} alt="Albüm kapağı" />
          ) : (
            <div className="song-cover">♫</div>
          )}

          <div className="grow">
            <strong>{song.title}</strong>
            <small>{song.artist}</small>

            {playing === song.id && (
              <audio
                controls
                autoPlay
                src={song.audioUrl}
              />
            )}
          </div>

          <button
            className="ghost"
            onClick={() =>
              setPlaying(playing === song.id
                ? null : song.id)
            }
          >
            {playing === song.id ? "■" : "▶"}
          </button>

          {onSelect && (
            <button onClick={() => onSelect(song)}>＋</button>
          )}

          {admin && (
            <button onClick={() => remove(song)}>Sil</button>
          )}
        </div>
      ))}
    </section>
  );
}

function Media({ post }) {
  return (
    <>
      {post.mediaUrl && (
        post.media_type === "video" ? (
          <video
            className="media"
            src={post.mediaUrl}
            controls
            playsInline
            preload="metadata"
            loop={post.kind === "reel"}
          />
        ) : (
          <img
            className="media"
            src={post.mediaUrl}
            alt="Gönderi"
          />
        )
      )}

      {post.musicUrl && (
        <div className="music-player">
          <strong>♫ {post.song?.title || "Gönderi müziği"}</strong>
          <small>{post.song?.artist || ""}</small>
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

function PostCard({
  post, person, user, likes, comments,
  onLike, onComment, onProfile, onReport
}) {
  const liked = likes.some(l =>
    l.post_id === post.id && l.user_id === user.id
  );

  function submit(e) {
    e.preventDefault();

    const form = e.currentTarget;
    const text = new FormData(form).get("comment");

    onComment(post.id, text).then(ok => {
      if (ok) form.reset();
    });
  }

  return (
    <article className="card post">
      <div className="post-header">
        <Avatar person={person(post.user_id)} />

        <button
          className="plain"
          onClick={() => onProfile(post.user_id)}
        >
          <Name person={person(post.user_id)} />
        </button>

        <button
          className="ghost push"
          onClick={() => onReport(post.id)}
        >
          ⋯
        </button>
      </div>

      <Media post={post} />

      <div className="post-actions">
        <button
          className={liked ? "liked" : "ghost"}
          onClick={() => onLike(post.id)}
        >
          {liked ? "♥" : "♡"} {
            likes.filter(l => l.post_id === post.id).length
          }
        </button>

        <span>
          Yorum {
            comments.filter(c => c.post_id === post.id).length
          }
        </span>
      </div>

      <p>{post.body}</p>

      <small>
        {new Date(post.created_at).toLocaleString("tr-TR")}
      </small>

      {comments.filter(c => c.post_id === post.id)
        .map(c => (
          <div className="comment" key={c.id}>
            <Name person={person(c.user_id)} />
            <p>{c.body}</p>
          </div>
        ))}

      <form className="inline" onSubmit={submit}>
        <input
          name="comment"
          placeholder="Yorum yaz..."
          maxLength="1000"
          required
        />
        <button>Gönder</button>
      </form>
    </article>
  );
}

function Social({ user, profile, page, setPage, onEdit }) {
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [likes, setLikes] = useState([]);
  const [follows, setFollows] = useState([]);
  const [comments, setComments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [messages, setMessages] = useState([]);
  const [target, setTarget] = useState(null);
  const [viewProfile, setViewProfile] = useState(null);
  const [query, setQuery] = useState("");
  const [story, setStory] = useState(null);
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
      await fn();
      return true;
    } catch (e) {
      setNotice(e.message);
      return false;
    }
  }

  async function load() {
    const results = await Promise.all([
      db.from("social_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),

      db.from("profiles").select("*").limit(500),
      db.from("social_status").select("*"),
      db.from("social_likes").select("*"),
      db.from("social_follows").select("*"),
      db.from("social_comments").select("*"),
      db.from("social_announcements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5),

      db.from("social_music").select("*")
    ]);

    const [p, u, v, l, f, c, a, music] =
      results.map(check);

    setPeople(u.map(x => ({
      ...x,
      verified: v.some(s =>
        s.user_id === x.id && s.verified
      )
    })));

    setLikes(l);
    setFollows(f);
    setComments(c);
    setAnnouncements(a);

    const prepared = await Promise.all(
      p.filter(item =>
        item.kind !== "story" ||
        new Date(item.expires_at).getTime() > Date.now()
      ).map(async item => {
        const song = music.find(
          s => s.id === item.music_id
        );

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
          song,
          mediaUrl: await signed(
            "social-media", item.media_path, seconds
          ),
          musicUrl: song
            ? await signed(
                "music-library", song.audio_path, seconds
              )
            : await signed(
                "social-media", item.music_path, seconds
              )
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

  async function publish(e) {
    e.preventDefault();

    if (busy) return;

    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("media");
    const body = String(data.get("body") || "").trim();

    let path = null;
    let saved = false;

    setBusy(true);
    setNotice("");

    try {
      if (!body && !file?.size) {
        throw new Error("Fotoğraf, video veya açıklama ekleyin.");
      }

      if (kind !== "post" && !file?.size) {
        throw new Error("Medya dosyası gerekli.");
      }

      if (file?.size && !/^(image|video)\//.test(file.type)) {
        throw new Error("Geçerli fotoğraf veya video seçin.");
      }

      if (kind === "reel" &&
          !file?.type.startsWith("video/")) {
        throw new Error("Reels için video seçin.");
      }

      if (file?.size) {
        path = await upload(
          "social-media",
          file,
          user.id + "/"
        );
      }

      check(await db.from("social_posts").insert({
        user_id: user.id,
        body: body || (
          kind === "story" ? "Hikâye" :
          kind === "reel" ? "Reels" : "Fotoğraf"
        ),
        kind,
        media_path: path,
        media_type: path
          ? file.type.startsWith("video/")
            ? "video" : "image"
          : null,
        music_path: null,
        music_id: selectedMusic?.id || null
      }));

      saved = true;

      form.reset();
      setSelectedMusic(null);
      setNotice("Başarıyla paylaşıldı.");

      setPage(
        kind === "story" ? "stories" :
        kind === "reel" ? "reels" : "home"
      );

      await load();

    } catch (e) {
      if (!saved && path) {
        await db.storage
          .from("social-media")
          .remove([path]);
      }

      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function like(id) {
    await run(async () => {
      const exists = likes.some(l =>
        l.post_id === id && l.user_id === user.id
      );

      if (exists) {
        check(await db.from("social_likes")
          .delete()
          .eq("post_id", id)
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

  async function follow(id) {
    if (id === user.id) return;

    await run(async () => {
      const exists = follows.some(f =>
        f.follower_id === user.id &&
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

  async function comment(id, body) {
    if (!body?.trim()) return false;

    return run(async () => {
      check(await db.from("social_comments").insert({
        user_id: user.id,
        post_id: id,
        body: body.trim()
      }));

      await load();
    });
  }

  async function report(id) {
    const reason = prompt("Şikâyet nedeniniz:");

    if (!reason?.trim()) return;

    await run(async () => {
      check(await db.from("social_reports").insert({
        reporter: user.id,
        post_id: id,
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
    setViewProfile(id);
    setPage("profile-view");
  }

  function openChat(id) {
    setTarget(id);
    setPage("messages");
  }

  function create(type) {
    setKind(type);
    setSelectedMusic(null);
    setPage("create");
  }

  const stories = posts.filter(p =>
    p.kind === "story" &&
    new Date(p.expires_at).getTime() > now
  );

  const normal = posts.filter(p =>
    !p.kind || p.kind === "post"
  );

  const reels = posts.filter(p => p.kind === "reel");

  const found = people.filter(p =>
    p.id !== user.id &&
    ((p.username || "") + " " + (p.full_name || ""))
      .toLocaleLowerCase("tr-TR")
      .includes(
        query.replace(/^@/, "")
          .toLocaleLowerCase("tr-TR")
      )
  );

  function postCard(post) {
    return (
      <PostCard
        key={post.id}
        post={post}
        person={person}
        user={user}
        likes={likes}
        comments={comments}
        onLike={like}
        onComment={comment}
        onProfile={openProfile}
        onReport={report}
      />
    );
  }

  const storyBar = (
    <div className="story-bar">
      <button className="story-item"
        onClick={() => create("story")}>
        <div className="story-add">＋</div>
        <small>Hikâye ekle</small>
      </button>

      {stories.map(s => (
        <button
          className="story-item"
          key={s.id}
          onClick={() => setStory(s)}
        >
          <Avatar person={person(s.user_id)} size={70} />
          <small>
            {person(s.user_id).username}
            <Badge verified={person(s.user_id).verified} />
          </small>
        </button>
      ))}
    </div>
  );

  return (
    <div className="feed">
      {notice && (
        <p className="message">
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

          <section className="card heading">
            <h2>Ana Sayfa</h2>
            <button onClick={() => create("post")}>
              ＋ Gönderi
            </button>
          </section>

          {!normal.length && (
            <p>Henüz gönderi paylaşılmamış.</p>
          )}

          {normal.map(postCard)}
        </>
      )}

      {page === "create" && (
        <section className="card">
          <h2>Yeni Paylaşım</h2>

          <form onSubmit={publish}>
            <label>
              Paylaşım türü

              <select
                value={kind}
                onChange={e => setKind(e.target.value)}
              >
                <option value="post">Gönderi</option>
                <option value="story">Hikâye</option>
                <option value="reel">Reels</option>
              </select>
            </label>

            <textarea
              name="body"
              maxLength="2000"
              placeholder="Bir açıklama yaz..."
            />

            <label>
              Fotoğraf veya video

              <input
                type="file"
                name="media"
                accept={kind === "reel"
                  ? "video/mp4,video/webm"
                  : "image/jpeg,image/png,image/webp,video/mp4,video/webm"}
              />
            </label>

            <button
              type="button"
              onClick={() => setMusicOpen(true)}
            >
              ♫ Müzik Ekle
            </button>

            {selectedMusic && (
              <div className="song">
                <div className="song-cover">♫</div>

                <div className="grow">
                  <strong>{selectedMusic.title}</strong>
                  <small>{selectedMusic.artist}</small>
                </div>

                <button
                  type="button"
                  className="ghost"
                  onClick={() => setSelectedMusic(null)}
                >
                  Kaldır
                </button>
              </div>
            )}

            <small>
              Dosya boyutu en fazla 20 MB.
            </small>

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
          <section className="card heading">
            <h2>Reels</h2>
            <button onClick={() => create("reel")}>
              ＋ Reels Paylaş
            </button>
          </section>

          <div className="reels">
            {!reels.length && <p>Henüz Reels yok.</p>}
            {reels.map(postCard)}
          </div>
        </>
      )}

      {page === "search" && (
        <section className="card">
          <h2>Profil Ara</h2>

          <input
            placeholder="Kullanıcı adı veya isim..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

          {found.map(p => (
            <div className="user-row" key={p.id}>
              <Avatar person={p} />

              <div className="grow">
                <button
                  className="plain"
                  onClick={() => openProfile(p.id)}
                >
                  <Name person={p} />
                </button>

                <small>{p.full_name}</small>
              </div>

              <button onClick={() => follow(p.id)}>
                {follows.some(f =>
                  f.follower_id === user.id &&
                  f.following_id === p.id
                ) ? "Takiptesin" : "Takip Et"}
              </button>

              <button
                className="ghost"
                onClick={() => openChat(p.id)}
              >
                Mesaj
              </button>
            </div>
          ))}

          {!found.length && <p>Kullanıcı bulunamadı.</p>}
        </section>
      )}

      {page === "profile-view" && viewProfile && (
        <>
          <section className="card profile-view">
            <Avatar person={person(viewProfile)} size={110} />

            <h2><Name person={person(viewProfile)} /></h2>
            <p>{person(viewProfile).full_name}</p>
            <p>{person(viewProfile).bio}</p>

            <div className="profile-counts">
              <span>
                {follows.filter(f =>
                  f.following_id === viewProfile
                ).length} Takipçi
              </span>

              <span>
                {follows.filter(f =>
                  f.follower_id === viewProfile
                ).length} Takip
              </span>
            </div>

            {viewProfile === user.id ? (
              <button onClick={onEdit}>
                Profili Düzenle
              </button>
            ) : (
              <div className="actions">
                <button onClick={() => follow(viewProfile)}>
                  {follows.some(f =>
                    f.follower_id === user.id &&
                    f.following_id === viewProfile
                  ) ? "Takibi Bırak" : "Takip Et"}
                </button>

                <button onClick={() => openChat(viewProfile)}>
                  Mesaj Gönder
                </button>
              </div>
            )}
          </section>

          {posts.filter(p =>
            p.user_id === viewProfile &&
            p.kind !== "story"
          ).map(postCard)}
        </>
      )}

      {page === "profile" && (
        <>
          <section className="card profile-view">
            <Avatar person={person(user.id)} size={110} />
            <h2><Name person={person(user.id)} /></h2>
            <p>{profile.full_name}</p>
            <p>{profile.bio}</p>

            <div className="profile-counts">
              <span>
                {posts.filter(p =>
                  p.user_id === user.id &&
                  p.kind !== "story"
                ).length} Gönderi
              </span>

              <span>
                {follows.filter(f =>
                  f.following_id === user.id
                ).length} Takipçi
              </span>

              <span>
                {follows.filter(f =>
                  f.follower_id === user.id
                ).length} Takip
              </span>
            </div>

            <button onClick={onEdit}>
              Profili Düzenle
            </button>
          </section>

          {posts.filter(p =>
            p.user_id === user.id &&
            p.kind !== "story"
          ).map(postCard)}
        </>
      )}

      {page === "music" && <MusicLibrary />}

      {page === "messages" && (
        <section className="card">
          <h2>Mesajlar</h2>

          <div className="chat-layout">
            <div className="contacts">
              {people.filter(p => p.id !== user.id)
                .map(p => (
                  <button
                    key={p.id}
                    className={target === p.id ? "" : "ghost"}
                    onClick={() => setTarget(p.id)}
                  >
                    <Avatar person={p} size={32} />
                    <Name person={p} />

                    {messages.some(m =>
                      m.sender_id === p.id &&
                      m.receiver_id === user.id &&
                      !m.read_at
                    ) && <span className="red">●</span>}
                  </button>
                ))}
            </div>

            <div className="chat-panel">
              {!target ? (
                <p>Mesaj göndermek için kullanıcı seç.</p>
              ) : (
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
                      <div
                        className={
                          "bubble " +
                          (m.sender_id === user.id
                            ? "mine" : "theirs")
                        }
                        key={m.id}
                      >
                        <div>{m.message}</div>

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
                      placeholder="Mesaj yaz..."
                      maxLength="2000"
                      value={chat}
                      onChange={e => setChat(e.target.value)}
                    />

                    <button disabled={busy}>Gönder</button>
                  </form>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {musicOpen && (
        <div className="overlay">
          <div className="modal">
            <MusicLibrary
              onClose={() => setMusicOpen(false)}
              onSelect={song => {
                setSelectedMusic(song);
                setMusicOpen(false);
              }}
            />
          </div>
        </div>
      )}

      {story &&
        new Date(story.expires_at).getTime() > now && (
          <div className="overlay">
            <section className="modal card">
              <div className="post-header">
                <Avatar person={person(story.user_id)} />
                <Name person={person(story.user_id)} />

                <button
                  className="push"
                  onClick={() => setStory(null)}
                >
                  ×
                </button>
              </div>

              <Media post={story} />
              <p>{story.body}</p>

              <button
                className="ghost"
                onClick={() => report(story.id)}
              >
                Şikâyet Et
              </button>
            </section>
          </div>
        )}
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [profile, setProfile] = useState(empty);
  const [page, setPage] = useState("home");
  const [mode, setMode] = useState("login");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [editing, setEditing] = useState(false);

  async function run(fn) {
    setBusy(true);
    setNotice("");

    try {
      await fn();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    db.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message);
      setSession(data.session);
      if (!data.session) setLoading(false);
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
        const enabled = check(
          await db.rpc("social_active")
        );

        if (!enabled) {
          throw new Error("Hesabınız askıya alınmış.");
        }

        const results = await Promise.all([
          db.from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle(),

          db.rpc("social_is_admin"),

          db.from("social_status")
            .select("verified")
            .eq("user_id", session.user.id)
            .maybeSingle()
        ]);

        const [p, role, status] = results.map(check);

        if (!active) return;

        setProfile({
          ...(p || {
            ...empty,
            username:
              session.user.user_metadata?.username || "",
            full_name:
              session.user.user_metadata?.full_name || ""
          }),
          verified: status?.verified === true
        });

        setAdmin(role === true);
        setAllowed(true);
        setEditing(!p);
        setPage("home");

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
              full_name: String(data.get("full_name")).trim(),
              username: String(data.get("username"))
                .toLowerCase().trim()
            },
            emailRedirectTo: window.location.origin
          }
        }));

        setNotice(result.session
          ? "Hesap oluşturuldu."
          : "E-posta doğrulama bağlantısını kontrol edin.");

      } else if (mode === "forgot") {
        check(await db.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin
        }));

        setNotice("Şifre sıfırlama bağlantısı gönderildi.");

      } else {
        check(await db.auth.signInWithPassword({
          email,
          password
        }));
      }
    });
  }

  async function saveProfile(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);

    await run(async () => {
      let avatarUrl = profile.avatar_url;
      const file = data.get("avatar");

      if (file?.size) {
        const types = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (!types[file.type] || file.size > 5242880) {
          throw new Error("En fazla 5 MB JPG, PNG veya WEBP seçin.");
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
          .toLowerCase().trim(),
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
      setMode("login");
      setProfile(empty);
      setEditing(false);
      setRecovery(false);
      setPage("home");
    });
  }

  if (loading) {
    return (
      <div className="auth-screen">
        <img className="brand-logo" src={logo} alt="CAN SOCIAL" />
        <h2>CAN SOCIAL</h2>
        <p>Yükleniyor...</p>
      </div>
    );
  }

  if (!session || recovery) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <img className="brand-logo" src={logo} alt="CAN SOCIAL" />

          <h1>CAN <span>SOCIAL</span></h1>
          <p>Türkiye'den dünyaya 🇹🇷</p>

          <h2>
            {recovery ? "Yeni Şifre" :
             mode === "register" ? "Hesap Oluştur" :
             mode === "forgot" ? "Şifremi Unuttum" :
             "Giriş Yap"}
          </h2>

          <form onSubmit={authenticate} key={mode}>
            {!recovery && mode === "register" && (
              <>
                <input
                  name="full_name"
                  placeholder="Ad Soyad"
                  maxLength="80"
                  required
                />

                <input
                  name="username"
                  placeholder="Kullanıcı adı"
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required
                />
              </>
            )}

            {!recovery && (
              <input
                name="email"
                type="email"
                placeholder="E-posta"
                required
              />
            )}

            {(recovery || mode !== "forgot") && (
              <input
                name="password"
                type="password"
                placeholder="Şifre"
                minLength={mode === "login" && !recovery ? 1 : 8}
                required
              />
            )}

            {!recovery && mode === "register" && (
              <input
                name="repeat"
                type="password"
                placeholder="Şifre tekrar"
                required
              />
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
              <button className="ghost"
                onClick={() => {
                  setMode(mode === "login"
                    ? "register" : "login");
                  setNotice("");
                }}>
                {mode === "login"
                  ? "Hesap Oluştur" : "Girişe Dön"}
              </button>

              {mode === "login" && (
                <button
                  className="ghost"
                  onClick={() => setMode("forgot")}
                >
                  Şifremi Unuttum
                </button>
              )}
            </>
          )}

          {notice && <p className="message">{notice}</p>}

          <small>© 2026 CAN SOFTWARE</small>
        </section>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <p>{notice || "Hesap bilgileri yüklenemedi."}</p>
          <button onClick={logout}>Çıkış Yap</button>
        </section>
      </div>
    );
  }

  const menu = [
    ["home", "⌂", "Ana Sayfa"],
    ["search", "⌕", "Profil Ara"],
    ["messages", "✉", "Mesajlar"],
    ["stories", "◉", "Hikâyeler"],
    ["reels", "▶", "Reels"],
    ["music", "♫", "Müzikler"],
    ["create", "＋", "Paylaş"],
    ["profile", "◎", "Profilim"]
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <img className="sidebar-logo" src={logo} alt="CAN SOCIAL" />

        <h2>CAN <span>SOCIAL</span></h2>

        {menu.map(([key, icon, label]) => (
          <button
            key={key}
            className={page === key ? "nav active" : "nav"}
            onClick={() => {
              setEditing(false);
              setPage(key);
            }}
          >
            <span>{icon}</span>
            <b>{label}</b>
          </button>
        ))}

        {admin && (
          <>
            <button className="nav"
              onClick={() => setPage("admin")}>
              🛡 Admin Paneli
            </button>

            <button className="nav"
              onClick={() => setPage("admin-music")}>
              ♫ Müzik Yönetimi
            </button>
          </>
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

        {notice && (
          <p className="message">{notice}</p>
        )}

        {page === "admin" && admin ? (
          <Admin db={db} close={() => setPage("home")} />

        ) : page === "admin-music" && admin ? (
          <MusicLibrary admin />

        ) : editing || !profile.username ? (
          <section className="card">
            <h2>Profili Düzenle</h2>

            <Avatar person={profile} size={110} />

            <form onSubmit={saveProfile}>
              <label>
                Profil fotoğrafı
                <input
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>

              <label>
                Ad Soyad
                <input
                  name="full_name"
                  defaultValue={profile.full_name}
                  maxLength="80"
                  required
                />
              </label>

              <label>
                Kullanıcı adı
                <input
                  name="username"
                  defaultValue={profile.username}
                  pattern="[a-zA-Z0-9_.]{3,24}"
                  required
                />
              </label>

              <label>
                Biyografi
                <textarea
                  name="bio"
                  defaultValue={profile.bio}
                  maxLength="150"
                />
              </label>

              <label>
                Web sitesi
                <input
                  name="website"
                  defaultValue={profile.website}
                  type="url"
                  maxLength="250"
                />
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
            onEdit={() => setEditing(true)}
          />
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
