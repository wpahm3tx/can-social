
import React, {
  useEffect,
  useState
} from "react";

import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";

import V7Admin from "./V7Admin.jsx";
import V7Settings from "./V7Settings.jsx";
import V7System from "./V7System.jsx";
import BotBadge from "./BotBadge.jsx";
import OnlineStatus from "./OnlineStatus.jsx";
import ProfileCover from "./ProfileCover.jsx";
import FollowButton from "./FollowButton.jsx";
import BlockButton from "./BlockButton.jsx";

import Highlights, {
  AddToHighlight
} from "./Highlights.jsx";

import {
  StoryAudience
} from "./CloseFriends.jsx";

import {
  MFAGate
} from "./Security.jsx";

import TypingStatus, {
  useTyping
} from "./TypingStatus.jsx";

import MusicLocal from "./MusicLocal.jsx";
import WhatsApp from "./WhatsApp.jsx";
import InstallApp from "./InstallApp.jsx";
import Live from "./Live.jsx";

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";

import "./style.css";
import "./V7.css";

const VERSION = "7.0.0";

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

function check(result) {
  if (result.error) throw result.error;
  return result.data;
}

function Avatar({ person, size = 44 }) {
  return (
    <img
      className="avatar"
      src={person?.avatar_url || logo}
      width={size}
      height={size}
      alt=""
    />
  );
}

function Name({ person }) {
  return (
    <span className="account-name">

      <strong>
        @{person?.username || "kullanici"}
      </strong>

      {person?.id && (
        <BotBadge
          db={db}
          userId={person.id}
        />
      )}

    </span>
  );
}

function Auth() {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");

    try {
      if (register) {
        check(await db.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: username.trim()
            }
          }
        }));

        setNotice(
          "Kayıt işlemi tamamlandı. " +
          "Gerekirse e-postanı doğrula."
        );

      } else {
        check(await db.auth.signInWithPassword({
          email,
          password
        }));
      }

    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!email) {
      setNotice("E-posta adresini gir.");
      return;
    }

    try {
      check(await db.auth.resetPasswordForEmail(
        email,
        {
          redirectTo: window.location.origin
        }
      ));

      setNotice(
        "Şifre sıfırlama bağlantısı gönderildi."
      );

    } catch (e) {
      setNotice(e.message);
    }
  }

  return (
    <div className="auth-page">

      <div className="auth-card">

        <img
          className="auth-logo"
          src={logo}
          alt="CAN SOCIAL"
        />

        <h1>CAN SOCIAL</h1>

        <p>Türkiye'den Dünyaya</p>

        <form onSubmit={submit}>

          {register && (
            <input
              placeholder="Kullanıcı adı"
              value={username}
              required
              minLength={3}
              maxLength={30}
              pattern="[a-zA-Z0-9_.]+"
              onChange={e =>
                setUsername(e.target.value)
              }
            />
          )}

          <input
            type="email"
            placeholder="E-posta"
            value={email}
            required
            onChange={e =>
              setEmail(e.target.value)
            }
          />

          <input
            type="password"
            placeholder="Şifre"
            value={password}
            minLength={6}
            required
            onChange={e =>
              setPassword(e.target.value)
            }
          />

          <button disabled={busy}>
            {busy
              ? "İşleniyor..."
              : register
                ? "Kayıt Ol"
                : "Giriş Yap"}
          </button>

        </form>

        <button
          className="ghost"
          onClick={() => setRegister(!register)}
        >
          {register
            ? "Zaten hesabın var mı? Giriş Yap"
            : "Hesabın yok mu? Kayıt Ol"}
        </button>

        {!register && (
          <button
            className="plain"
            onClick={resetPassword}
          >
            Şifremi Unuttum
          </button>
        )}

        {notice && (
          <p className="message">{notice}</p>
        )}

        <InstallApp />

        <WhatsApp db={db} />

        <footer>
          CAN SOFTWARE © 2026
          <br />
          V{VERSION}
        </footer>

      </div>

    </div>
  );
}

function ProfileEditor({
  user,
  profile,
  reload
}) {

  const [username, setUsername] =
    useState(profile?.username || "");

  const [bio, setBio] =
    useState(profile?.bio || "");

  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);

    try {
      check(await db
        .from("profiles")
        .upsert({
          id: user.id,
          username: username.trim(),
          bio: bio.trim()
        })
      );

      setNotice("Profil kaydedildi.");

      await reload();

    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="card cs7-settings"
      onSubmit={save}
    >

      <h2>Profili Düzenle</h2>

      <input
        value={username}
        required
        minLength={3}
        maxLength={30}
        pattern="[a-zA-Z0-9_.]+"
        placeholder="Kullanıcı adı"
        onChange={e =>
          setUsername(e.target.value)
        }
      />

      <textarea
        value={bio}
        maxLength={300}
        placeholder="Biyografi"
        onChange={e =>
          setBio(e.target.value)
        }
      />

      <button disabled={busy}>
        Profili Kaydet
      </button>

      {notice && <p>{notice}</p>}

    </form>
  );
}

function Composer({
  user,
  reload
}) {

  const [body, setBody] = useState("");
  const [kind, setKind] = useState("post");
  const [audience, setAudience] =
    useState("everyone");

  const [file, setFile] = useState(null);
  const [music, setMusic] = useState(null);
  const [musicOpen, setMusicOpen] =
    useState(false);

  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function publish() {

    if (busy || (!body.trim() && !file)) {
      return;
    }

    setBusy(true);
    setNotice("");

    let mediaPath = null;
    let committed = false;

    try {

      if (file) {

        if (file.size > 50 * 1024 * 1024) {
          throw new Error(
            "Dosya en fazla 50 MB olabilir."
          );
        }

        if (
          !file.type.startsWith("image/") &&
          !file.type.startsWith("video/")
        ) {
          throw new Error(
            "Fotoğraf veya video seç."
          );
        }

        if (
          kind === "reel" &&
          !file.type.startsWith("video/")
        ) {
          throw new Error(
            "Reels için video seçmelisin."
          );
        }

        const ext =
          file.name.split(".").pop()
            .replace(/[^a-zA-Z0-9]/g, "");

        mediaPath =
          user.id + "/" +
          crypto.randomUUID() + "." + ext;

        check(await db.storage
          .from("social-media")
          .upload(mediaPath, file, {
            contentType: file.type
          })
        );
      }

      if (kind === "reel" && !mediaPath) {
        throw new Error("Reels videosu seç.");
      }

      const post = {
        user_id: user.id,
        body: body.trim(),
        kind,
        audience:
          kind === "story"
            ? audience
            : "everyone",

        expires_at:
          kind === "story"
            ? new Date(
                Date.now() + 86400000
              ).toISOString()
            : null,

        media_path: mediaPath,

        media_type:
          file?.type.startsWith("video/")
            ? "video"
            : file
              ? "image"
              : null
      };

      if (music?.type === "library") {

        post.music_id = music.id;
        post.music_start = music.start || 0;
        post.music_duration =
          music.duration || 30;

      } else if (
        music?.type === "youtube"
      ) {

        post.youtube_id =
          music.youtube_id || music.id;

      }

      check(await db
        .from("social_posts")
        .insert(post)
      );

      committed = true;

      setBody("");
      setFile(null);
      setMusic(null);

      setNotice("İçerik paylaşıldı.");

      await reload();

    } catch (e) {

      if (mediaPath && !committed) {
        await db.storage
          .from("social-media")
          .remove([mediaPath]);
      }

      setNotice(e.message);

    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card composer">

      <h2>Yeni Paylaşım</h2>

      <div className="actions">

        {[
          ["post", "Gönderi"],
          ["story", "Hikâye"],
          ["reel", "Reels"]
        ].map(([id, label]) => (
          <button
            key={id}
            className={
              kind === id ? "" : "ghost"
            }
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}

      </div>

      <textarea
        placeholder="Bugün neler oluyor?"
        value={body}
        maxLength={5000}
        onChange={e => setBody(e.target.value)}
      />

      <input
        type="file"
        accept={
          kind === "reel"
            ? "video/*"
            : "image/*,video/*"
        }
        onChange={e =>
          setFile(e.target.files?.[0] || null)
        }
      />

      {kind === "story" && (
        <StoryAudience
          audience={audience}
          setAudience={setAudience}
        />
      )}

      <button
        className="ghost"
        onClick={() => setMusicOpen(!musicOpen)}
      >
        🎵 {music?.title || "Müzik Ekle"}
      </button>

      {musicOpen && (
        <MusicLocal
          db={db}
          user={user}
          onSelect={item => {
            setMusic(item);
            setMusicOpen(false);
          }}
          close={() => setMusicOpen(false)}
        />
      )}

      <button
        disabled={busy}
        onClick={publish}
      >
        {busy ? "Paylaşılıyor..." : "Paylaş"}
      </button>

      {notice && <p>{notice}</p>}

    </section>
  );
}

function Media({ post }) {

  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;

    setUrl("");

    if (!post.media_path) return;

    db.storage
      .from("social-media")
      .createSignedUrl(
        post.media_path,
        120
      )
      .then(({ data, error }) => {

        if (active && !error) {
          setUrl(data.signedUrl);
        }

      });

    return () => {
      active = false;
    };

  }, [post.media_path]);

  if (!url) return null;

  return post.media_type === "video" ? (

    <video
      className="post-media"
      src={url}
      controls
      playsInline
      preload="metadata"
    />

  ) : (

    <img
      className="post-media"
      src={url}
      alt="Gönderi"
      loading="lazy"
    />

  );
}

function Post({
  post,
  user,
  person,
  people,
  reload,
  openProfile
}) {

  const [comments, setComments] =
    useState([]);

  const [comment, setComment] = useState("");
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [showComments, setShowComments] =
    useState(false);

  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {

    const [a, b, c] = await Promise.all([

      db.from("social_likes")
        .select("*", {
          count: "exact",
          head: true
        })
        .eq("post_id", post.id),

      db.from("social_likes")
        .select("user_id")
        .eq("post_id", post.id)
        .eq("user_id", user.id)
        .maybeSingle(),

      db.from("social_comments")
        .select("*")
        .eq("post_id", post.id)
        .order("created_at")

    ]);

    setLikes(a.count || 0);
    setLiked(Boolean(b.data));
    setComments(c.data || []);
  }

  useEffect(() => {
    load();
  }, [post.id, user.id]);

  async function toggleLike() {

    if (busy) return;

    setBusy(true);

    try {

      if (liked) {

        check(await db
          .from("social_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", user.id)
        );

      } else {

        check(await db
          .from("social_likes")
          .insert({
            post_id: post.id,
            user_id: user.id
          })
        );
      }

      await load();

    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function addComment(e) {

    e.preventDefault();

    if (!comment.trim() || busy) return;

    setBusy(true);

    try {

      check(await db
        .from("social_comments")
        .insert({
          post_id: post.id,
          user_id: user.id,
          body: comment.trim()
        })
      );

      setComment("");
      await load();

    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {

    if (post.user_id !== user.id) return;

    if (!confirm("İçerik silinsin mi?")) return;

    try {

      check(await db
        .from("social_posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", user.id)
      );

      if (post.media_path) {
        await db.storage
          .from("social-media")
          .remove([post.media_path]);
      }

      await reload();

    } catch (e) {
      setNotice(e.message);
    }
  }

  return (
    <article className="card post">

      <div className="post-header">

        <button
          className="plain user-row"
          onClick={() =>
            openProfile(post.user_id)
          }
        >

          <Avatar person={person} />

          <Name person={person} />

        </button>

        {post.user_id === user.id && (
          <button
            className="ghost"
            onClick={remove}
          >
            Sil
          </button>
        )}

      </div>

      <small className="muted">
        {new Date(post.created_at)
          .toLocaleString("tr-TR")}
      </small>

      {post.audience === "close_friends" && (
        <small className="cs7-close-friends-label">
          🟢 Yakın Arkadaşlar
        </small>
      )}

      <p className="post-body">
        {post.body}
      </p>

      <Media post={post} />

      <div className="actions">

        <button
          className="ghost"
          disabled={busy}
          onClick={toggleLike}
        >
          {liked ? "❤️" : "♡"} {likes}
        </button>

        <button
          className="ghost"
          onClick={() =>
            setShowComments(!showComments)
          }
        >
          💬 {comments.length}
        </button>

        <button
          className="ghost"
          onClick={async () => {

            try {

              await navigator.clipboard.writeText(
                location.origin +
                "/?post=" + post.id
              );

              setNotice("Bağlantı kopyalandı.");

            } catch {
              setNotice(
                "Bağlantı kopyalanamadı."
              );
            }

          }}
        >
          Paylaş
        </button>

      </div>

      {showComments && (

        <div className="comments">

          {comments.map(c => (
            <div
              key={c.id}
              className="comment"
            >

              <Name person={people[c.user_id]} />

              <p>{c.body}</p>

            </div>
          ))}

          <form
            className="actions"
            onSubmit={addComment}
          >

            <input
              value={comment}
              placeholder="Yorum yaz..."
              maxLength={1000}
              onChange={e =>
                setComment(e.target.value)
              }
            />

            <button disabled={busy}>
              Gönder
            </button>

          </form>

        </div>

      )}

      {notice && (
        <p className="message">{notice}</p>
      )}

    </article>
  );
}

function Messages({
  user,
  people,
  targetId,
  setTargetId
}) {

  const [messages, setMessages] =
    useState([]);

  const [body, setBody] = useState("");
  const [notice, setNotice] = useState("");

  const { typing, stopTyping } = useTyping({
    db,
    userId: user.id,
    receiverId: targetId
  });

  useEffect(() => {

    let active = true;

    setMessages([]);

    if (!targetId) return;

    async function load() {

      const { data, error } = await db
        .from("social_messages")
        .select("*")
        .or(
          `and(sender_id.eq.${user.id},receiver_id.eq.${targetId}),` +
          `and(sender_id.eq.${targetId},receiver_id.eq.${user.id})`
        )
        .order("created_at")
        .limit(500);

      if (!active) return;

      if (error) {
        setNotice(error.message);
      } else {
        setMessages(data || []);
      }
    }

    load();

    const timer = setInterval(load, 2500);

    return () => {
      active = false;
      clearInterval(timer);
    };

  }, [user.id, targetId]);

  async function send(e) {

    e.preventDefault();

    if (!targetId || !body.trim()) return;

    try {

      check(await db
        .from("social_messages")
        .insert({
          sender_id: user.id,
          receiver_id: targetId,
          body: body.trim()
        })
      );

      setBody("");
      await stopTyping();

    } catch (e) {
      setNotice(e.message);
    }
  }

  return (
    <section className="card">

      <h2>Mesajlar</h2>

      <select
        value={targetId || ""}
        onChange={e =>
          setTargetId(e.target.value)
        }
      >

        <option value="">
          Kullanıcı seç
        </option>

        {Object.values(people)
          .filter(p => p.id !== user.id)
          .map(p => (
            <option
              key={p.id}
              value={p.id}
            >
              @{p.username}
            </option>
          ))}

      </select>

      {targetId && (

        <>

          <OnlineStatus
            db={db}
            userId={targetId}
          />

          <div className="chat-history">

            {messages.map(m => (
              <div
                key={m.id}
                className={
                  m.sender_id === user.id
                    ? "chat-bubble mine"
                    : "chat-bubble"
                }
              >
                {m.message}
              </div>
            ))}

          </div>

          <TypingStatus
            db={db}
            userId={user.id}
            receiverId={targetId}
          />

          <form
            className="actions"
            onSubmit={send}
          >

            <input
              value={body}
              placeholder="Mesaj yaz..."
              maxLength={5000}
              onChange={e => {
                setBody(e.target.value);
                typing();
              }}
            />

            <button>Gönder</button>

          </form>

        </>

      )}

      {notice && <p>{notice}</p>}

    </section>
  );
}

function Dashboard({ session }) {

  const user = session.user;

  const [page, setPage] = useState("home");
  const [people, setPeople] = useState({});
  const [posts, setPosts] = useState([]);

  const [profileId, setProfileId] =
    useState(user.id);

  const [targetId, setTargetId] =
    useState("");

  const [admin, setAdmin] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const [story, setStory] = useState(null);
  const [notice, setNotice] = useState("");

  async function load() {

    try {

      const [p, f, a] =
        await Promise.all([

          db.from("profiles")
            .select("*")
            .limit(1000),

          db.from("social_posts")
            .select("*")
            .order("created_at", {
              ascending: false
            })
            .limit(200),

          db.rpc("social_is_admin")

        ]);

      setPeople(
        Object.fromEntries(
          (check(p) || []).map(
            person => [person.id, person]
          )
        )
      );

      setPosts(check(f) || []);

      setAdmin(
        !a.error && a.data === true
      );

    } catch (e) {
      setNotice(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [user.id]);

  const me = people[user.id];

  function openProfile(id) {
    setProfileId(id);
    setEditing(false);
    setPage("profile");
  }

  function renderPost(post) {
    return (
      <Post
        key={post.id}
        post={post}
        user={user}
        people={people}
        person={people[post.user_id]}
        openProfile={openProfile}
        reload={load}
      />
    );
  }

  const stories = posts.filter(
    p =>
      p.kind === "story" &&
      new Date(p.expires_at).getTime() >
        Date.now()
  );

  const menus = [

    ["home", "⌂", "Ana Sayfa"],
    ["explore", "⌕", "Keşfet"],
    ["reels", "▶", "Reels"],
    ["create", "＋", "Paylaş"],
    ["messages", "✉", "Mesajlar"],
    ["live", "🔴", "Canlı Yayın"],
    ["profile", "♙", "Profil"],
    ["settings", "⚙", "Ayarlar"]

  ];

  if (admin) {
    menus.push(
      ["admin", "◆", "Yönetim"]
    );
  }

  return (
    <div className="app-shell">

      <V7System
        db={db}
        user={user}
        page={page}
      />

      <aside className="sidebar">

        <div className="brand">

          <img src={logo} alt="" />

          <div>
            <h2>CAN SOCIAL</h2>
            <small>V{VERSION}</small>
          </div>

        </div>

        {menus.map(([id, icon, label]) => (

          <button
            key={id}
            className={
              page === id
                ? "nav active"
                : "nav"
            }
            onClick={() => {

              if (id === "profile") {
                openProfile(user.id);
              } else {
                setPage(id);
              }

            }}
          >

            <span>{icon}</span>
            <b>{label}</b>

          </button>

        ))}

        <button
          className="nav"
          onClick={() => db.auth.signOut()}
        >
          🚪 Çıkış Yap
        </button>

      </aside>

      <main className="content">

        <header className="topbar">

          <strong>CAN SOCIAL</strong>

          <button
            className="plain"
            onClick={() => openProfile(user.id)}
          >
            <Avatar person={me} />
          </button>

        </header>

        {notice && (
          <p className="message">{notice}</p>
        )}

        {page === "home" && (

          <>

            <div className="story-strip">

              <button
                className="story-item plain"
                onClick={() =>
                  setPage("create")
                }
              >
                <div className="story-ring">
                  ＋
                </div>
                <small>Hikâyen</small>
              </button>

              {stories.map(s => (

                <button
                  key={s.id}
                  className="story-item plain"
                  onClick={() => setStory(s)}
                >

                  <div className={
                    s.audience === "close_friends"
                      ? "story-ring cs7-close-friends-ring"
                      : "story-ring"
                  }>

                    <Avatar
                      person={people[s.user_id]}
                      size={58}
                    />

                  </div>

                  <small>
                    {people[s.user_id]?.username}
                  </small>

                </button>

              ))}

            </div>

            <Composer
              user={user}
              reload={load}
            />

            {posts
              .filter(p => p.kind !== "story")
              .map(renderPost)}

          </>

        )}

        {page === "create" && (
          <Composer user={user} reload={load} />
        )}

        {page === "explore" && (

          <section className="card">

            <h2>Keşfet</h2>

            <input
              placeholder="Kullanıcı ara..."
              value={search}
              onChange={e =>
                setSearch(e.target.value)
              }
            />

            {Object.values(people)
              .filter(p =>
                (p.username || "")
                  .toLowerCase()
                  .includes(search.toLowerCase())
              )
              .map(p => (

                <button
                  key={p.id}
                  className="plain user-row"
                  onClick={() =>
                    openProfile(p.id)
                  }
                >

                  <Avatar person={p} />

                  <Name person={p} />

                </button>

              ))}

          </section>

        )}

        {page === "reels" &&
          posts
            .filter(p => p.kind === "reel")
            .map(renderPost)}

        {page === "messages" && (
          <Messages
            user={user}
            people={people}
            targetId={targetId}
            setTargetId={setTargetId}
          />
        )}

        {page === "live" && (
          <Live
            db={db}
            user={user}
            profile={me}
            logo={logo}
          />
        )}

        {page === "settings" && (
          <V7Settings
            db={db}
            user={user}
            logo={logo}
            onProfile={openProfile}
            onUpdated={load}
          />
        )}

        {page === "admin" && admin && (
          <V7Admin
            db={db}
            user={user}
            close={() => setPage("home")}
          />
        )}

        {page === "profile" && (

          <>

            <section className="card">

              {people[profileId] && (

                <>

                  <ProfileCover
                    key={profileId}
                    db={db}
                    user={user}
                    profile={people[profileId]}
                    logo={logo}
                    onUpdated={load}
                  />

                  <div className="profile-header">

                    <Avatar
                      person={people[profileId]}
                      size={90}
                    />

                    <div>

                      <Name
                        person={people[profileId]}
                      />

                      <OnlineStatus
                        db={db}
                        userId={profileId}
                      />

                    </div>

                  </div>

                  <p>
                    {people[profileId]?.bio}
                  </p>

                  <div className="actions">

                    {profileId === user.id ? (

                      <button
                        onClick={() =>
                          setEditing(!editing)
                        }
                      >
                        Profili Düzenle
                      </button>

                    ) : (

                      <>

                        <FollowButton
                          db={db}
                          user={user}
                          targetId={profileId}
                          onUpdated={load}
                        />

                        <BlockButton
                          db={db}
                          user={user}
                          targetId={profileId}
                          onUpdated={load}
                        />

                        <button
                          className="ghost"
                          onClick={() => {
                            setTargetId(profileId);
                            setPage("messages");
                          }}
                        >
                          Mesaj Gönder
                        </button>

                      </>

                    )}

                  </div>

                  <Highlights
                    db={db}
                    user={user}
                    profile={people[profileId]}
                    logo={logo}
                    onStory={setStory}
                  />

                </>

              )}

            </section>

            {(editing ||
              (profileId === user.id && !me)) && (

              <ProfileEditor
                user={user}
                profile={me}
                reload={load}
              />

            )}

            {posts
              .filter(p =>
                p.user_id === profileId &&
                p.kind !== "story"
              )
              .map(renderPost)}

          </>

        )}

      </main>

      <aside className="rightbar">

        <section className="card">

          <Avatar person={me} size={65} />

          <Name person={me} />

          <p>CAN SOCIAL V{VERSION}</p>

        </section>

        <InstallApp />

        <WhatsApp db={db} />

        <footer>

          CAN SOFTWARE
          <br />

          Kurucu ve Geliştirici
          <br />

          Ahmet Utku Can

        </footer>

      </aside>

      {story && (

        <div className="modal-backdrop">

          <section className="story-modal">

            <button
              className="ghost"
              onClick={() => setStory(null)}
            >
              ✕ Kapat
            </button>

            <Name
              person={people[story.user_id]}
            />

            <Media post={story} />

            <p>{story.body}</p>

            <AddToHighlight
              db={db}
              user={user}
              story={story}
            />

          </section>

        </div>

      )}

    </div>
  );
}

function App() {

  const [session, setSession] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [recovery, setRecovery] =
    useState(false);

  const [password, setPassword] =
    useState("");

  const [notice, setNotice] =
    useState("");

  useEffect(() => {

    let active = true;

    db.auth.getSession().then(
      ({ data }) => {

        if (!active) return;

        setSession(data.session);
        setLoading(false);

      }
    );

    const {
      data: { subscription }
    } = db.auth.onAuthStateChange(
      (event, next) => {

        setSession(next);

        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
        }

        if (event === "SIGNED_OUT") {
          setRecovery(false);
        }

      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };

  }, []);

  if (loading) {

    return (
      <div className="loading-screen">

        <img src={logo} alt="" />

        <h1>CAN SOCIAL</h1>

        <p>V{VERSION} yükleniyor...</p>

      </div>
    );
  }

  if (recovery && session) {

    return (
      <div className="auth-page">

        <form
          className="auth-card"
          onSubmit={async e => {

            e.preventDefault();

            try {

              check(await db.auth.updateUser({
                password
              }));

              setRecovery(false);

            } catch (e) {
              setNotice(e.message);
            }

          }}
        >

          <h2>Yeni Şifre Belirle</h2>

          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={e =>
              setPassword(e.target.value)
            }
          />

          <button>Şifreyi Güncelle</button>

          {notice && <p>{notice}</p>}

        </form>

      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  return (
    <MFAGate
      db={db}
      key={session.user.id}
    >

      <Dashboard
        key={session.user.id}
        session={session}
      />

    </MFAGate>
  );
}

createRoot(
  document.getElementById("root")
).render(<App />);
