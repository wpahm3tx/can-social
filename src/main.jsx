
import React, {
  useState,
  useEffect,
  useRef
} from "react";

import { createRoot } from "react-dom/client";
import { createClient } from "@supabase/supabase-js";

import Admin from "./Admin.jsx";
import Music from "./MusicLocal.jsx";
import Explore from "./Explore.jsx";
import RoleBadge from "./RoleBadge.jsx";
import CorporatePages from "./CorporatePages.jsx";
import TagPicker, { TaggedPeople } from "./TagPicker.jsx";

import Live from "./Live.jsx";
import Notifications from "./Notifications.jsx";
import Repost from "./Repost.jsx";
import Drafts from "./Drafts.jsx";
import Business from "./Business.jsx";
import CreatorStudio from "./CreatorStudio.jsx";
import ProfessionalBadge from "./ProfessionalBadge.jsx";

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";

import "./style.css";
import "./SocialPlus.css";
import "./Professional.css";

// CAN SOCIAL V6.1 FINAL

const VERSION = "6.1.0";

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

const icons = {
  home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  search: "M21 21L16 16M18 10A8 8 0 1 1 2 10A8 8 0 0 1 18 10",
  messages: "M21 11A9 9 0 0 1 12 21L3 22L4 15A9 9 0 1 1 21 11",
  notifications: "M18 8A6 6 0 0 0 6 8C6 16 3 16 3 18H21C21 16 18 16 18 8M10 21H14",
  stories: "M12 2A10 10 0 1 0 22 12M12 6V12L16 15",
  reels: "M3 8H21V21H3ZM3 8L5 3H23L21 8M8 3L12 8M16 3L20 8M10 12L16 15L10 18Z",
  live: "M3 5H15V19H3ZM15 10L22 6V18L15 14",
  music: "M9 18V5L21 2V15M9 18A3 3 0 1 1 3 18A3 3 0 0 1 9 18M21 15A3 3 0 1 1 15 15A3 3 0 0 1 21 15",
  create: "M3 3H21V21H3ZM12 7V17M7 12H17",
  saved: "M5 3H19V22L12 17L5 22Z",
  profile: "M12 3A5 5 0 1 1 12 13A5 5 0 1 1 12 3M3 22V19Q12 10 21 19V22",
  business: "M3 21H21M5 21V6L12 2L19 6V21M9 9H15M9 13H15M9 17H15",
  studio: "M3 21H22M5 18V10H9V18M11 18V3H15V18M17 18V7H21V18",
  corporate: "M3 21H21M5 21V6L12 2L19 6V21M9 9H15M9 13H15M9 17H15",
  admin: "M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9",
  logout: "M10 3H3V21H10M14 7L19 12L14 17M8 12H19",
  heart: "M12 21L3 12C-3 3 8 0 12 7C16 0 27 3 21 12Z",
  tag: "M3 3H12L22 13L13 22L3 12ZM7 7H7.1",
  image: "M3 3H21V21H3ZM6 18L12 11L17 15L21 10M7 7H7.1",
  send: "M2 3L22 12L2 21L6 12ZM6 12H22",
  more: "M4 12H4.1M12 12H12.1M20 12H20.1",
  repost: "M3 7H20L16 3M21 17H4L8 21M20 7V13M4 17V11"
};

function Icon({ name, size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name] || icons.home} />
    </svg>
  );
}

function Avatar({ person, size = 44 }) {
  return (
    <img
      className="avatar"
      width={size}
      height={size}
      src={safeUrl(person?.avatar_url) || logo}
      alt="Profil"
      loading="lazy"
      onError={e => {
        if (
          e.currentTarget.src !==
          new URL(logo, window.location.href).href
        ) {
          e.currentTarget.src = logo;
        }
      }}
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
        <RoleBadge
          db={db}
          userId={person.id}
          role={person.role}
          verified={person.verified}
        />
      )}
    </span>
  );
}

// HATA KORUMASI

class FeatureBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("CAN SOCIAL:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <section className="card">
          <h2>{this.props.title || "CAN SOCIAL"}</h2>

          <p className="message">
            Bu özellik açılırken hata oluştu.
          </p>

          <small>
            {this.state.error.message}
          </small>

          <div className="actions">
            <button
              onClick={() =>
                this.setState({ error: null })
              }
            >
              Tekrar Dene
            </button>

            {this.props.onClose && (
              <button
                className="ghost"
                onClick={this.props.onClose}
              >
                Kapat
              </button>
            )}
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}

function Modal({ title, onClose, children }) {
  return (
    <div className="overlay">
      <section className="modal card">
        <div className="heading">
          <h2>{title}</h2>

          <button
            type="button"
            className="ghost"
            onClick={onClose}
          >
            Kapat ×
          </button>
        </div>

        {children}
      </section>
    </div>
  );
}

// MEDYA DEPOLAMA

async function signed(bucket, path, seconds = 3600) {
  if (!path) return "";

  const result = await db.storage
    .from(bucket)
    .createSignedUrl(path, seconds);

  return result.data?.signedUrl || "";
}

function mediaExpiry(post) {
  if (post.kind !== "story") return 3600;

  return Math.max(
    1,
    Math.min(
      3600,
      Math.floor(
        (
          new Date(post.expires_at).getTime() -
          Date.now()
        ) / 1000
      )
    )
  );
}

async function uploadMedia(file, userId) {
  const formats = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm"
  };

  if (!formats[file.type]) {
    throw new Error("Desteklenmeyen dosya türü.");
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Dosya en fazla 20 MB olabilir.");
  }

  const path =
    userId + "/" +
    crypto.randomUUID() + "." +
    formats[file.type];

  check(
    await db.storage
      .from("social-media")
      .upload(path, file, {
        contentType: file.type
      })
  );

  return path;
}

// MUZIK VE MEDYA OYNATICISI

function Media({ post, active = false }) {
  const [mediaUrl, setMediaUrl] = useState("");
  const [song, setSong] = useState(null);
  const [musicUrl, setMusicUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const audio = useRef(null);
  const request = useRef(0);
  const box = useRef(null);
  const [visible, setVisible] = useState(active);

  const start = Math.max(
    0,
    Number(post.music_start) || 0
  );

  const duration = Math.min(
    60,
    Math.max(
      1,
      Number(post.music_duration) || 30
    )
  );

  useEffect(() => {
    if (active || !window.IntersectionObserver) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px" }
    );

    if (box.current) {
      observer.observe(box.current);
    }

    return () => observer.disconnect();
  }, [active, post.id]);

  useEffect(() => {
    if (!visible) return;

    let alive = true;

    setMediaUrl("");
    setSong(null);
    setMusicUrl("");

    async function load() {
      if (post.media_path) {
        const url = await signed(
          "social-media",
          post.media_path,
          mediaExpiry(post)
        );

        if (alive) {
          setMediaUrl(url);

          if (!url) {
            setError("Medya dosyası açılamadı.");
          }
        }
      }

      if (post.music_id) {
        const result = await db
          .from("social_music")
          .select("*")
          .eq("id", post.music_id)
          .maybeSingle();

        if (alive && !result.error) {
          setSong(result.data);
        }
      }
    }

    load().catch(e => {
      if (alive) setError(e.message);
    });

    return () => {
      alive = false;
      request.current++;
      audio.current?.pause();
    };

  }, [
    visible,
    post.id,
    post.media_path,
    post.music_id
  ]);

  async function playMusic() {
    const id = ++request.current;

    setLoading(true);
    setError("");

    try {
      if (
        post.kind === "story" &&
        new Date(post.expires_at).getTime() <= Date.now()
      ) {
        throw new Error("Hikâyenin süresi doldu.");
      }

      let url = "";

      if (song?.audio_path && song.published !== false) {
        const result = await db.storage
          .from("music-library")
          .createSignedUrl(
            song.audio_path,
            mediaExpiry(post)
          );

        url = check(result)?.signedUrl;

      } else if (post.music_path) {
        url = await signed(
          "social-media",
          post.music_path,
          mediaExpiry(post)
        );

      } else if (
        post.external_music_source === "openverse" &&
        ["cc0", "pdm"].includes(
          post.external_music_license
        )
      ) {
        url = safeUrl(post.external_music_url);
      }

      if (!url) {
        throw new Error(
          "Müzik dosyası bulunamadı veya erişim izni yok."
        );
      }

      if (request.current === id) {
        setMusicUrl(url);
      }

    } catch (e) {
      if (request.current === id) {
        setError(e.message);
      }
    } finally {
      if (request.current === id) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!musicUrl || !audio.current) return;

    const player = audio.current;
    let alive = true;

    player.play().catch(e => {
      if (alive) {
        setError(
          e.name === "NotAllowedError"
            ? "Sesi başlatmak için oynat düğmesine bas."
            : "Müzik oynatılamadı."
        );
      }
    });

    return () => {
      alive = false;
      player.pause();
    };
  }, [musicUrl]);

  const hasMusic = Boolean(
    post.music_id ||
    post.music_path ||
    post.external_music_url
  );

  return (
    <div ref={box}>

      {post.media_path && !mediaUrl && !error && (
        <small>Medya yükleniyor...</small>
      )}

      {mediaUrl && (
        post.media_type === "video" ? (
          <video
            className="media"
            src={mediaUrl}
            controls
            playsInline
            preload="none"
            autoPlay={active}
            muted={Boolean(musicUrl)}
            loop={post.kind === "reel"}
            onPause={() => audio.current?.pause()}
          />
        ) : (
          <img
            className="media"
            src={mediaUrl}
            alt="Paylaşım"
            loading="lazy"
          />
        )
      )}

      {hasMusic && (
        <div className="music-player">

          <div className="music-info">
            <div className="music-disc">
              <Icon name="music" />
            </div>

            <div className="grow">
              <strong>
                {song?.title ||
                  post.external_music_title ||
                  "Gönderi müziği"}
              </strong>

              <small>
                {song?.artist ||
                  post.external_music_artist ||
                  ""}
              </small>
            </div>

            {musicUrl ? (
              <button
                className="ghost"
                onClick={() => {
                  audio.current?.pause();
                  setMusicUrl("");
                }}
              >
                ×
              </button>
            ) : (
              <button
                className="ghost"
                disabled={loading}
                onClick={playMusic}
              >
                {loading
                  ? "Yükleniyor..."
                  : "▶ Dinle"}
              </button>
            )}
          </div>

          {musicUrl && (
            <audio
              ref={audio}
              src={musicUrl}
              controls
              preload="metadata"
              onLoadedMetadata={e => {
                if (post.music_id) {
                  e.currentTarget.currentTime = start;
                }
              }}
              onTimeUpdate={e => {
                const p = e.currentTarget;

                if (
                  post.music_id &&
                  p.currentTime >= start + duration
                ) {
                  p.pause();
                  p.currentTime = start;
                }
              }}
              onError={() =>
                setError("Ses dosyası oynatılamadı.")
              }
            />
          )}
        </div>
      )}

      {error && (
        <p className="message">{error}</p>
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
          title="YouTube"
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      )}

    </div>
  );
}

// GONDERI KARTI

function PostCard({
  post,
  user,
  person,
  likes,
  comments,
  saved,
  tags,
  admin,
  onLike,
  onComment,
  onDelete,
  onSave,
  onReport,
  onProfile,
  onRefresh,
  onSend
}) {
  const [menu, setMenu] = useState(false);
  const [showComments, setShowComments] = useState(false);

  const liked = likes.some(l =>
    l.post_id === post.id &&
    l.user_id === user.id
  );

  const isSaved = saved.some(
    s => s.post_id === post.id
  );

  const rows = comments.filter(
    c => c.post_id === post.id
  );

  return (
    <article className="card post">

      <div className="post-header">

        <button
          className="plain"
          onClick={() => onProfile(post.user_id)}
        >
          <Avatar person={person(post.user_id)} />
        </button>

        <div className="grow">
          <button
            className="plain"
            onClick={() => onProfile(post.user_id)}
          >
            <Name person={person(post.user_id)} />
          </button>

          <small className="block">
            {new Date(post.created_at)
              .toLocaleString("tr-TR")}

            {post.edited_at && " · Düzenlendi"}
          </small>
        </div>

        <button
          className="ghost"
          onClick={() => setMenu(v => !v)}
        >
          <Icon name="more" />
        </button>

      </div>

      {menu && (
        <div className="post-menu">

          {(post.user_id === user.id || admin) && (
            <button
              onClick={() => {
                setMenu(false);
                onDelete(post);
              }}
            >
              İçeriği Sil
            </button>
          )}

          {post.user_id !== user.id && (
            <button
              className="ghost"
              onClick={() => {
                setMenu(false);
                onReport(post.id);
              }}
            >
              Şikâyet Et
            </button>
          )}

          <button
            className="ghost"
            onClick={() => setMenu(false)}
          >
            Kapat
          </button>

        </div>
      )}

      <Media key={post.id} post={post} />

      <div className="post-actions">

        <button
          className={liked ? "liked" : "plain"}
          onClick={() => onLike(post.id)}
          aria-label="Beğen"
        >
          <Icon name="heart" size={26} />
        </button>

        <button
          className="plain"
          onClick={() => setShowComments(v => !v)}
          aria-label="Yorumlar"
        >
          <Icon name="messages" />
        </button>

        <Repost
          db={db}
          user={user}
          post={post}
          onRefresh={onRefresh}
          onSend={onSend}
        />

        <button
          className={
            (isSaved ? "liked" : "plain") +
            " push"
          }
          onClick={() => onSave(post.id)}
          aria-label="Kaydet"
        >
          <Icon name="saved" />
        </button>

      </div>

      <strong>
        {likes.filter(
          l => l.post_id === post.id
        ).length} beğenme
      </strong>

      <p className="post-caption">
        <Name person={person(post.user_id)} />
        {" "}{post.body}
      </p>

      <TaggedPeople
        tags={tags.filter(
          t => t.post_id === post.id
        )}
        person={person}
        onProfile={onProfile}
      />

      <button
        className="plain muted"
        onClick={() => setShowComments(v => !v)}
      >
        {rows.length} yorum
      </button>

      {showComments && rows.map(c => (
        <div className="comment" key={c.id}>
          <Avatar
            person={person(c.user_id)}
            size={32}
          />

          <div>
            <Name person={person(c.user_id)} />
            <p>{c.body}</p>
          </div>
        </div>
      ))}

      <form
        className="inline"
        onSubmit={async e => {
          e.preventDefault();

          const form = e.currentTarget;

          const text =
            new FormData(form).get("comment");

          if (await onComment(post.id, text)) {
            form.reset();
            setShowComments(true);
          }
        }}
      >
        <input
          name="comment"
          placeholder="Bir yorum yaz..."
          maxLength={1000}
          required
        />

        <button aria-label="Yorum gönder">
          <Icon name="send" size={18} />
        </button>
      </form>

    </article>
  );
}

// SOSYAL MEDYA ANA SISTEMI

function Social({
  user,
  profile,
  page,
  setPage,
  admin,
  onEdit
}) {
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [likes, setLikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [follows, setFollows] = useState([]);
  const [saved, setSaved] = useState([]);
  const [tags, setTags] = useState([]);
  const [reposts, setReposts] = useState([]);
  const [shares, setShares] = useState([]);
  const [announcements, setAnnouncements] = useState([]);

  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [visibleCount, setVisibleCount] = useState(10);
  const [feedMode, setFeedMode] = useState("all");

  const [viewProfile, setViewProfile] = useState(null);
  const [profileTab, setProfileTab] = useState("all");
  const [openedPost, setOpenedPost] = useState(null);
  const [story, setStory] = useState(null);
  const [sharedStory, setSharedStory] = useState(null);
  const [viewers, setViewers] = useState([]);

  const [kind, setKind] = useState("post");
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [musicOpen, setMusicOpen] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState(null);
  const [tagOpen, setTagOpen] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);

  const [messages, setMessages] = useState([]);
  const [target, setTarget] = useState(null);
  const [chat, setChat] = useState("");
  const [shareLink, setShareLink] = useState("");

  const [notificationShare, setNotificationShare] =
    useState(null);

  const loadId = useRef(0);
  const publishLock = useRef(false);

  function person(id) {
    const found = people.find(p => p.id === id);

    if (id === user.id) {
      return { ...found, ...profile, id };
    }

    return found || { id };
  }

  async function run(fn) {
    try {
      setNotice("");
      await fn();
      return true;
    } catch (e) {
      setNotice(e.message || "İşlem başarısız.");
      return false;
    }
  }

  async function load() {
    const request = ++loadId.current;

    try {
      const result = await Promise.all([

        db.from("social_posts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),

        db.from("profiles")
          .select("*")
          .limit(1000),

        db.from("social_status")
          .select("user_id,verified"),

        db.rpc("social_public_roles"),

        db.from("social_likes").select("*"),

        db.from("social_comments")
          .select("*")
          .order("created_at"),

        db.from("social_follows").select("*"),

        db.from("social_saved")
          .select("*")
          .eq("user_id", user.id),

        db.from("social_announcements")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(5),

        db.from("social_post_tags").select("*"),

        db.from("social_reposts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),

        db.from("social_story_shares")
          .select("*")
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(200)

      ]);

      if (request !== loadId.current) return;

      const [
        p, profiles, status, roles,
        l, c, f, s, a, t, r, sh
      ] = result;

      if (!p.error) {
        setPosts(
          (p.data || []).filter(item =>
            item.kind !== "story" ||
            new Date(item.expires_at).getTime() >
              Date.now()
          )
        );
      }

      if (!profiles.error) {
        setPeople(
          (profiles.data || []).map(item => ({
            ...item,
            verified: (status.data || []).some(x =>
              x.user_id === item.id && x.verified
            ),
            role: (roles.data || []).find(x =>
              x.user_id === item.id
            )?.role || null
          }))
        );
      }

      if (!l.error) setLikes(l.data || []);
      if (!c.error) setComments(c.data || []);
      if (!f.error) setFollows(f.data || []);
      if (!s.error) setSaved(s.data || []);
      if (!a.error) setAnnouncements(a.data || []);
      if (!t.error) setTags(t.data || []);
      if (!r.error) setReposts(r.data || []);
      if (!sh.error) setShares(sh.data || []);

      const errors = result.filter(x => x.error);

      if (errors.length) {
        setNotice(
          errors.map(x => x.error.message).join(" | ")
        );
      }

    } catch (e) {
      if (request === loadId.current) {
        setNotice(e.message);
      }
    } finally {
      if (request === loadId.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    load();

    const timer = setInterval(load, 60000);

    const clock = setInterval(
      () => setNow(Date.now()),
      10000
    );

    window.addEventListener(
      "social-badges-updated",
      load
    );

    return () => {
      loadId.current++;
      clearInterval(timer);
      clearInterval(clock);

      window.removeEventListener(
        "social-badges-updated",
        load
      );
    };
  }, [user.id]);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    setVisibleCount(10);

    if (page !== "create") {
      setMusicOpen(false);
      setTagOpen(false);
    }
  }, [page]);

  function create(type) {
    setKind(type);
    setBody("");
    setFile(null);
    setSelectedMusic(null);
    setSelectedTags([]);
    setPage("create");
  }

  function openProfile(id) {
    if (!id) return;

    setOpenedPost(null);
    setStory(null);
    setSharedStory(null);
    setViewProfile(id);
    setProfileTab("all");
    setPage("profile-view");

    if (id !== user.id) {
      db.rpc("social_record_profile_visit", {
        p_user: id
      }).then(result => {
        if (result.error) {
          console.error(result.error);
        }
      });
    }
  }

  async function fetchPost(id) {
    const post = check(
      await db.from("social_posts")
        .select("*")
        .eq("id", id)
        .maybeSingle()
    );

    if (!post) {
      throw new Error(
        "İçerik silinmiş veya erişime kapatılmış."
      );
    }

    if (
      post.kind === "story" &&
      new Date(post.expires_at).getTime() <= Date.now()
    ) {
      throw new Error("Hikâyenin süresi dolmuş.");
    }

    return post;
  }

  async function openPostId(id) {
    await run(async () => {
      const post = await fetchPost(id);

      if (post.kind === "story") {
        await openStory(post);
      } else {
        setOpenedPost(post);
      }
    });
  }

  // BAGLANTIDAN GONDERI ACMA

  useEffect(() => {
    const id = new URLSearchParams(
      window.location.search
    ).get("post");

    if (
      id &&
      /^[0-9a-f-]{36}$/i.test(id)
    ) {
      openPostId(id);
    }
  }, []);

  // GONDERI YAYINLAMA

  async function publish(e) {
    e.preventDefault();

    if (publishLock.current) return;

    publishLock.current = true;
    setBusy(true);
    setNotice("");

    let path = null;
    let postId = null;

    try {
      if (
        !body.trim() &&
        !file &&
        !selectedMusic
      ) {
        throw new Error("Bir içerik ekle.");
      }

      if (kind !== "post" && !file) {
        throw new Error("Fotoğraf veya video gerekli.");
      }

      if (
        kind === "reel" &&
        !file?.type.startsWith("video/")
      ) {
        throw new Error("Reels için video seç.");
      }

      if (file) {
        path = await uploadMedia(file, user.id);
      }

      const library =
        selectedMusic?.type === "library";

      const external =
        selectedMusic?.type === "openverse";

      if (
        external &&
        (
          !safeUrl(selectedMusic.url) ||
          !["cc0", "pdm"].includes(
            selectedMusic.license
          )
        )
      ) {
        throw new Error("Geçersiz müzik kaynağı.");
      }

      const payload = {
        user_id: user.id,
        body: body.trim() || "Yeni paylaşım",
        kind,
        media_path: path,

        media_type: path
          ? file.type.startsWith("video/")
            ? "video"
            : "image"
          : null,

        music_id: library
          ? selectedMusic.id
          : null,

        music_start: library
          ? Math.max(0, Number(selectedMusic.start) || 0)
          : 0,

        music_duration: library
          ? Math.min(
              60,
              Math.max(
                1,
                Number(selectedMusic.duration) || 30
              )
            )
          : 30,

        music_path: null,

        youtube_id:
          selectedMusic?.type === "youtube"
            ? selectedMusic.videoId
            : null,

        external_music_source:
          external ? "openverse" : null,

        external_music_url:
          external ? selectedMusic.url : null,

        external_music_title:
          external ? selectedMusic.title : null,

        external_music_artist:
          external ? selectedMusic.artist : null,

        external_music_license:
          external ? selectedMusic.license : null,

        external_music_link:
          external ? selectedMusic.link : null
      };

      const post = check(
        await db.from("social_posts")
          .insert(payload)
          .select("id")
          .single()
      );

      postId = post.id;

      let tagError = null;

      if (selectedTags.length) {
        const result = await db
          .from("social_post_tags")
          .insert(
            selectedTags.map(p => ({
              post_id: postId,
              tagged_user_id: p.id,
              tagged_by: user.id
            }))
          );

        tagError = result.error;
      }

      setBody("");
      setFile(null);
      setSelectedMusic(null);
      setSelectedTags([]);
      setMusicOpen(false);
      setTagOpen(false);

      setPage(
        kind === "story"
          ? "stories"
          : kind === "reel"
            ? "reels"
            : "home"
      );

      await load();

      setNotice(
        tagError
          ? "Paylaşım yayınlandı ancak etiketler eklenemedi: " +
            tagError.message
          : "Paylaşım başarıyla yayınlandı."
      );

    } catch (e) {
      if (!postId && path) {
        await db.storage
          .from("social-media")
          .remove([path]);
      }

      setNotice(e.message);

    } finally {
      publishLock.current = false;
      setBusy(false);
    }
  }

  // GONDERI SILME

  async function deletePost(post) {
    if (!window.confirm(
      "İçerik kalıcı olarak silinsin mi?"
    )) return;

    await run(async () => {
      if (admin && post.user_id !== user.id) {
        check(
          await db.rpc("social_admin_action", {
            op: "delete_post",
            target: post.id,
            payload: {}
          })
        );
      } else {
        const deleted = check(
          await db.from("social_posts")
            .delete()
            .eq("id", post.id)
            .eq("user_id", user.id)
            .select("id")
            .maybeSingle()
        );

        if (!deleted) {
          throw new Error("İçerik silinemedi.");
        }
      }

      setOpenedPost(null);
      setStory(null);
      setSharedStory(null);

      await load();

      const paths = [
        post.media_path,
        post.music_path
      ].filter(Boolean);

      if (
        paths.length &&
        post.user_id === user.id
      ) {
        const result = await db.storage
          .from("social-media")
          .remove([...new Set(paths)]);

        if (result.error) {
          setNotice(
            "Gönderi silindi fakat dosya temizlenemedi."
          );
          return;
        }
      }

      setNotice("İçerik silindi.");
    });
  }

  // BEGENI VE KAYDET

  async function like(id) {
    await run(async () => {
      const exists = likes.some(l =>
        l.post_id === id &&
        l.user_id === user.id
      );

      if (exists) {
        check(
          await db.from("social_likes")
            .delete()
            .eq("post_id", id)
            .eq("user_id", user.id)
        );

        setLikes(old => old.filter(l =>
          !(
            l.post_id === id &&
            l.user_id === user.id
          )
        ));
      } else {
        check(
          await db.from("social_likes")
            .insert({
              user_id: user.id,
              post_id: id
            })
        );

        setLikes(old => [
          ...old,
          {
            user_id: user.id,
            post_id: id
          }
        ]);
      }
    });
  }

  async function save(id) {
    await run(async () => {
      if (saved.some(s => s.post_id === id)) {
        check(
          await db.from("social_saved")
            .delete()
            .eq("user_id", user.id)
            .eq("post_id", id)
        );

        setSaved(old => old.filter(
          s => s.post_id !== id
        ));
      } else {
        check(
          await db.from("social_saved")
            .insert({
              user_id: user.id,
              post_id: id
            })
        );

        setSaved(old => [
          ...old,
          {
            user_id: user.id,
            post_id: id
          }
        ]);
      }
    });
  }

  async function comment(id, text) {
    if (!text?.trim()) return false;

    return run(async () => {
      const row = check(
        await db.from("social_comments")
          .insert({
            user_id: user.id,
            post_id: id,
            body: text.trim().slice(0, 1000)
          })
          .select()
          .single()
      );

      setComments(old => [...old, row]);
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
        check(
          await db.from("social_follows")
            .delete()
            .eq("follower_id", user.id)
            .eq("following_id", id)
        );
      } else {
        check(
          await db.from("social_follows")
            .insert({
              follower_id: user.id,
              following_id: id
            })
        );
      }

      await load();
    });
  }

  async function report(id) {
    const reason = window.prompt("Şikâyet nedeni:");

    if (!reason?.trim()) return;

    await run(async () => {
      check(
        await db.from("social_reports")
          .insert({
            reporter: user.id,
            post_id: id,
            reason: reason.trim().slice(0, 500)
          })
      );

      setNotice("Şikâyet yöneticilere gönderildi.");
    });
  }

  // HIKAYELER

  async function openStory(post) {
    if (
      new Date(post.expires_at).getTime() <= Date.now()
    ) {
      setNotice("Hikâyenin süresi dolmuş.");
      return;
    }

    setOpenedPost(null);
    setSharedStory(null);
    setStory(post);
    setViewers([]);

    await run(async () => {
      if (post.user_id !== user.id) {
        const result = await db.from("social_views")
          .insert({
            user_id: user.id,
            post_id: post.id
          });

        if (
          result.error &&
          result.error.code !== "23505"
        ) {
          throw result.error;
        }

      } else {
        setViewers(
          check(
            await db.from("social_views")
              .select("*")
              .eq("post_id", post.id)
          ) || []
        );
      }
    });
  }

  async function openSharedStory(share) {
    await run(async () => {
      if (
        new Date(share.expires_at).getTime() <= Date.now()
      ) {
        throw new Error("Hikâyenin süresi dolmuş.");
      }

      const original = await fetchPost(share.post_id);

      setStory(null);
      setOpenedPost(null);
      setSharedStory({
        ...share,
        original
      });
    });
  }

  async function deleteSharedStory(id) {
    if (!window.confirm(
      "Paylaşılan hikâye silinsin mi?"
    )) return;

    await run(async () => {
      check(
        await db.from("social_story_shares")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id)
      );

      setSharedStory(null);
      await load();
    });
  }

  // BILDIRIMDEN ETIKETLENEN HIKAYEYI PAYLAS

  async function shareTaggedStory(id) {
    await run(async () => {
      const post = await fetchPost(id);

      if (post.kind !== "story") {
        throw new Error("Bu içerik hikâye değil.");
      }

      setNotificationShare(post);
    });
  }

  async function confirmStoryShare(e) {
    e.preventDefault();

    if (!notificationShare || busy) return;

    const data = new FormData(e.currentTarget);

    setBusy(true);

    await run(async () => {
      check(
        await db.from("social_story_shares")
          .insert({
            user_id: user.id,
            post_id: notificationShare.id,
            caption: String(
              data.get("caption") || ""
            ).trim().slice(0, 500)
          })
      );

      setNotificationShare(null);
      setPage("stories");

      await load();

      setNotice("Hikâyene eklendi.");
    });

    setBusy(false);
  }

  // MESAJLASMA

  async function loadMessages() {
    const rows = check(
      await db.from("social_messages")
        .select("*")
        .or(
          "sender_id.eq." + user.id +
          ",receiver_id.eq." + user.id
        )
        .order("created_at", { ascending: false })
        .limit(500)
    );

    setMessages([...rows].reverse());

    if (target) {
      check(
        await db.from("social_messages")
          .update({
            read_at: new Date().toISOString()
          })
          .eq("receiver_id", user.id)
          .eq("sender_id", target)
          .is("read_at", null)
      );
    }
  }

  useEffect(() => {
    if (page !== "messages") return;

    const refresh = () =>
      loadMessages().catch(
        e => setNotice(e.message)
      );

    refresh();

    const timer = setInterval(refresh, 4000);

    return () => clearInterval(timer);
  }, [page, target, user.id]);

  function openChat(id) {
    setTarget(id);
    setChat("");
    setPage("messages");
    setOpenedPost(null);
  }

  async function sendMessage(e) {
    e.preventDefault();

    if (!target || !chat.trim() || busy) return;

    setBusy(true);

    await run(async () => {
      check(
        await db.from("social_messages")
          .insert({
            sender_id: user.id,
            receiver_id: target,
            message: chat.trim().slice(0, 2000)
          })
      );

      setChat("");
      await loadMessages();
    });

    setBusy(false);
  }

  async function sendPostTo(id) {
    if (!shareLink || busy) return;

    setBusy(true);

    await run(async () => {
      check(
        await db.from("social_messages")
          .insert({
            sender_id: user.id,
            receiver_id: id,
            message: shareLink
          })
      );

      setShareLink("");
      setOpenedPost(null);
      setTarget(id);
      setPage("messages");
      setNotice("Gönderi mesajla paylaşıldı.");
    });

    setBusy(false);
  }

  function renderMessage(message) {
    const value = String(message || "");

    try {
      const url = new URL(value);

      if (
        url.origin === window.location.origin &&
        url.searchParams.has("post")
      ) {
        return (
          <button
            className="ghost"
            onClick={() =>
              openPostId(url.searchParams.get("post"))
            }
          >
            Paylaşılan Gönderiyi Aç
          </button>
        );
      }
    } catch {}

    return value;
  }

  // ANA AKIS VERILERI

  const normal = posts.filter(p =>
    !p.kind || p.kind === "post"
  );

  const reels = posts.filter(p => p.kind === "reel");

  const stories = posts.filter(p =>
    p.kind === "story" &&
    new Date(p.expires_at).getTime() > now
  );

  const activeShares = shares.filter(s =>
    new Date(s.expires_at).getTime() > now
  );

  const following = new Set(
    follows
      .filter(f => f.follower_id === user.id)
      .map(f => f.following_id)
  );

  const profileId =
    page === "profile" ? user.id : viewProfile;

  async function refreshPost(id) {
    await load();

    if (openedPost?.id === id) {
      const result = await db.from("social_posts")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!result.error) {
        setOpenedPost(result.data);
      }
    }
  }

  function renderPost(post, key = post.id) {
    return (
      <PostCard
        key={key}
        post={post}
        user={user}
        person={person}
        likes={likes}
        comments={comments}
        saved={saved}
        tags={tags}
        admin={admin}
        onLike={like}
        onComment={comment}
        onSave={save}
        onDelete={deletePost}
        onReport={report}
        onProfile={openProfile}
        onRefresh={() => refreshPost(post.id)}
        onSend={setShareLink}
      />
    );
  }

  function moreButton(count) {
    return count > visibleCount ? (
      <button
        className="ghost"
        onClick={() =>
          setVisibleCount(v => v + 10)
        }
      >
        Daha Fazla Göster
      </button>
    ) : null;
  }

  function renderFeed(rows) {
    return (
      <>
        {rows.slice(0, visibleCount)
          .map(p => renderPost(p))}

        {moreButton(rows.length)}
      </>
    );
  }

  // REPOSTLARI ANA AKISA EKLE

  const feed = [
    ...normal.map(post => ({
      key: "post-" + post.id,
      post,
      actor: post.user_id,
      created_at: post.created_at
    })),

    ...reposts.map(r => ({
      key: "repost-" + r.id,
      post: posts.find(p => p.id === r.post_id),
      actor: r.user_id,
      repost: true,
      created_at: r.created_at
    }))
  ]
    .filter(row =>
      row.post &&
      row.post.kind !== "story" &&
      (
        feedMode === "all" ||
        row.actor === user.id ||
        following.has(row.actor)
      )
    )
    .sort((a, b) =>
      new Date(b.created_at) -
      new Date(a.created_at)
    );

  const storyBar = (
    <div className="story-bar">

      <button
        className="story-item"
        onClick={() => create("story")}
      >
        <div className="story-add">
          <Icon name="create" size={27} />
        </div>
        <small>Hikâyen</small>
      </button>

      {stories.map(s => (
        <button
          key={s.id}
          className="story-item"
          onClick={() => openStory(s)}
        >
          <Avatar
            person={person(s.user_id)}
            size={72}
          />
          <Name person={person(s.user_id)} />
        </button>
      ))}

      {activeShares.map(s => (
        <button
          key={"share-" + s.id}
          className="story-item"
          onClick={() => openSharedStory(s)}
        >
          <Avatar
            person={person(s.user_id)}
            size={72}
          />
          <Name person={person(s.user_id)} />
          <small>↻ Paylaşılan</small>
        </button>
      ))}

    </div>
  );

  const profilePosts = posts.filter(p => {
    if (p.kind === "story") return false;

    if (profileTab === "tagged") {
      return tags.some(t =>
        t.post_id === p.id &&
        t.tagged_user_id === profileId
      );
    }

    if (profileTab === "reposts") {
      return reposts.some(r =>
        r.post_id === p.id &&
        r.user_id === profileId
      );
    }

    return (
      p.user_id === profileId &&
      (
        profileTab === "all" ||
        (p.kind || "post") === profileTab
      )
    );
  });

  return (
    <div className="feed">

      {notice && (
        <div className="message">
          {notice}
          <button
            className="plain"
            onClick={() => setNotice("")}
          >
            ×
          </button>
        </div>
      )}

      {loading && page !== "live" && (
        <p className="muted">
          İçerikler yükleniyor...
        </p>
      )}

      {/* ANA SAYFA */}

      {page === "home" && (
        <>

          <div className="welcome-strip">
            <span className="eyebrow">
              CONNECT TO THE WORLD
            </span>

            <h2>
              Hoş geldin, {
                profile.full_name || profile.username
              }
            </h2>

            <p>
              Bugün dünyayla ne paylaşacaksın?
            </p>
          </div>

          <section className="card announcement">
            <span className="eyebrow">
              CAN SOFTWARE BROADCASTING
            </span>

            <h2>CAN SOCIAL LIVE</h2>

            <p>
              Canlı yayın aç, takipçilerinle buluş.
            </p>

            <button onClick={() => setPage("live")}>
              <Icon name="live" />
              Canlı Yayın Merkezi
            </button>
          </section>

          {storyBar}

          {announcements.map(a => (
            <section
              key={a.id}
              className="card announcement"
            >
              <span className="eyebrow">
                RESMÎ DUYURU
              </span>
              <h3>CAN SOCIAL</h3>
              <p>{a.body}</p>
            </section>
          ))}

          <div className="feed-tabs">

            <button
              className={
                feedMode === "all" ? "" : "ghost"
              }
              onClick={() => {
                setFeedMode("all");
                setVisibleCount(10);
              }}
            >
              Senin İçin
            </button>

            <button
              className={
                feedMode === "following" ? "" : "ghost"
              }
              onClick={() => {
                setFeedMode("following");
                setVisibleCount(10);
              }}
            >
              Takip Edilenler
            </button>

            <button
              className="push"
              onClick={() => create("post")}
            >
              + Gönderi
            </button>

          </div>

          {feed.slice(0, visibleCount).map(row => (
            <React.Fragment key={row.key}>

              {row.repost && (
                <div className="cs-repost-label">
                  <Icon name="repost" size={18} />

                  <button
                    className="plain"
                    onClick={() =>
                      openProfile(row.actor)
                    }
                  >
                    <Name person={person(row.actor)} />
                  </button>

                  yeniden paylaştı
                </div>
              )}

              {renderPost(row.post, row.key)}

            </React.Fragment>
          ))}

          {moreButton(feed.length)}

          {!loading && !feed.length && (
            <section className="card empty-state">
              <Icon name="image" size={40} />
              <h3>Henüz gönderi yok.</h3>
              <button onClick={() => create("post")}>
                İlk Paylaşımını Yap
              </button>
            </section>
          )}

        </>
      )}

      {/* CANLI YAYIN */}

      {page === "live" && (
        <FeatureBoundary
          title="CAN SOCIAL LIVE"
          onClose={() => setPage("home")}
        >
          <Live
            db={db}
            user={user}
            profile={profile}
            logo={logo}
            admin={admin}
            onProfile={openProfile}
          />
        </FeatureBoundary>
      )}

      {/* BILDIRIMLER */}

      {page === "notifications" && (
        <FeatureBoundary title="Bildirimler">
          <Notifications
            db={db}
            user={user}
            logo={logo}
            onProfile={openProfile}
            onPost={openPostId}
            onStory={openPostId}
            onShareStory={shareTaggedStory}
          />
        </FeatureBoundary>
      )}

      {/* PROFESYONEL HESAPLAR */}

      {page === "business" && (
        <FeatureBoundary title="CAN SOCIAL BUSINESS">
          <Business
            db={db}
            user={user}
            logo={logo}
            onStudio={() => setPage("studio")}
            onUpdated={load}
          />
        </FeatureBoundary>
      )}

      {page === "studio" && (
        <FeatureBoundary title="CAN SOCIAL STUDIO">
          <CreatorStudio
            db={db}
            user={user}
            logo={logo}
            onBusiness={() => setPage("business")}
          />
        </FeatureBoundary>
      )}

      {/* KESFET */}

      {page === "search" && (
        <FeatureBoundary title="Keşfet">
          <Explore
            db={db}
            user={user}
            logo={logo}
            onProfile={openProfile}
            onPost={post => openPostId(post.id)}
          />
        </FeatureBoundary>
      )}

      {/* KURUMSAL */}

      {page === "corporate" && (
        <CorporatePages
          db={db}
          logo={logo}
          onBack={() => setPage("home")}
          onProfile={openProfile}
        />
      )}

      {/* MUZIK MERKEZI */}

      {page === "music" && (
        <FeatureBoundary title="CAN SOCIAL MUSIC">
          <Music
            db={db}
            onSelect={song => {
              setKind("post");
              setSelectedMusic(song);
              setPage("create");
            }}
          />
        </FeatureBoundary>
      )}

      {/* YENI PAYLASIM */}

      {page === "create" && (
        <>

          <section className="card create-card">

            <span className="eyebrow">
              CAN SOCIAL STUDIO
            </span>

            <h2>Yeni Paylaşım</h2>

            <form onSubmit={publish}>

              <label>
                Paylaşım türü

                <select
                  value={kind}
                  onChange={e => {
                    setKind(e.target.value);
                    setFile(null);
                  }}
                >
                  <option value="post">
                    Gönderi
                  </option>
                  <option value="story">
                    Hikâye
                  </option>
                  <option value="reel">
                    Reels
                  </option>
                </select>
              </label>

              <label className="upload-box">

                <Icon name="image" size={44} />

                Fotoğraf veya video seç

                <input
                  key={kind}
                  type="file"
                  accept={
                    kind === "reel"
                      ? "video/mp4,video/webm"
                      : "image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  }
                  onChange={e =>
                    setFile(e.target.files?.[0] || null)
                  }
                />

              </label>

              {preview && (
                file?.type.startsWith("video/") ? (
                  <video
                    className="media"
                    src={preview}
                    controls
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  <img
                    className="media"
                    src={preview}
                    alt="Önizleme"
                  />
                )
              )}

              {file && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setFile(null)}
                >
                  Medyayı Kaldır
                </button>
              )}

              <textarea
                value={body}
                maxLength={2000}
                onChange={e => setBody(e.target.value)}
                placeholder="Dünyayla bir şeyler paylaş..."
              />

              <div className="create-tools">

                <button
                  type="button"
                  className="ghost"
                  onClick={() => setMusicOpen(true)}
                >
                  <Icon name="music" />
                  Müzik Ekle
                </button>

                <button
                  type="button"
                  className="ghost"
                  onClick={() => setTagOpen(true)}
                >
                  <Icon name="tag" />
                  Kişi Etiketle
                </button>

              </div>

              {selectedMusic && (
                <div className="song selected-song">

                  {safeUrl(selectedMusic.cover) ? (
                    <img
                      src={selectedMusic.cover}
                      alt="Albüm kapağı"
                    />
                  ) : (
                    <div className="song-cover">♫</div>
                  )}

                  <div className="grow">
                    <strong>{selectedMusic.title}</strong>
                    <small>{selectedMusic.artist}</small>

                    {selectedMusic.type === "library" && (
                      <small>
                        {selectedMusic.duration} sn ·
                        Başlangıç: {selectedMusic.start} sn
                      </small>
                    )}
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

              {selectedTags.length > 0 && (
                <div className="tag-selected">

                  {selectedTags.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="tag-chip"
                      onClick={() =>
                        setSelectedTags(old =>
                          old.filter(x => x.id !== p.id)
                        )
                      }
                    >
                      @{p.username} ×
                    </button>
                  ))}

                </div>
              )}

              <button disabled={busy}>
                {busy ? "Yükleniyor..." : "Paylaş"}
              </button>

            </form>

          </section>

          <Drafts
            user={user}
            body={body}
            kind={kind}
            onRestore={draft => {
              setBody(draft.body);
              setKind(draft.kind);
              setFile(null);
              setSelectedMusic(null);
              setSelectedTags([]);
              setNotice("Taslak geri yüklendi.");
            }}
          />

        </>
      )}

      {/* HIKAYELER */}

      {page === "stories" && (
        <section className="card">
          <h2>Hikâyeler</h2>
          {storyBar}
          <p>
            Hikâyeler 24 saat boyunca görünür.
          </p>
        </section>
      )}

      {/* REELS */}

      {page === "reels" && (
        <>
          <div className="card heading">
            <h2>CAN SOCIAL REELS</h2>

            <button onClick={() => create("reel")}>
              + Reels
            </button>
          </div>

          <div className="reels">
            {renderFeed(reels)}

            {!reels.length && (
              <p>Henüz Reels yok.</p>
            )}
          </div>
        </>
      )}

      {/* KAYDEDILENLER */}

      {page === "saved" && (
        <>
          <h2>Kaydedilenler</h2>

          {renderFeed(
            posts.filter(p =>
              p.kind !== "story" &&
              saved.some(s => s.post_id === p.id)
            )
          )}

          {!saved.length && (
            <p>Kaydedilen gönderi yok.</p>
          )}
        </>
      )}

      {/* PROFILLER */}

      {["profile", "profile-view"].includes(page) &&
        profileId && (
        <>

          <section className="card profile-view">

            <div className="profile-banner">
              <span>CAN SOCIAL MEMBER</span>
            </div>

            <div className="profile-top">

              <Avatar
                person={person(profileId)}
                size={115}
              />

              <div className="grow">

                <h2>
                  <Name person={person(profileId)} />
                </h2>

                <div className="profile-counts">

                  <span>
                    <b>
                      {posts.filter(p =>
                        p.user_id === profileId &&
                        p.kind !== "story"
                      ).length}
                    </b>
                    Gönderi
                  </span>

                  <span>
                    <b>
                      {follows.filter(f =>
                        f.following_id === profileId
                      ).length}
                    </b>
                    Takipçi
                  </span>

                  <span>
                    <b>
                      {follows.filter(f =>
                        f.follower_id === profileId
                      ).length}
                    </b>
                    Takip
                  </span>

                </div>

              </div>

            </div>

            <h3>{person(profileId).full_name}</h3>

            <ProfessionalBadge
              db={db}
              userId={profileId}
            />

            <p>{person(profileId).bio}</p>

            {safeUrl(person(profileId).website) && (
              <a
                href={safeUrl(person(profileId).website)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {person(profileId).website}
              </a>
            )}

            {profileId === user.id ? (
              <div className="actions">

                <button onClick={onEdit}>
                  Profili Düzenle
                </button>

                <button
                  className="ghost"
                  onClick={() => setPage("business")}
                >
                  Hesap Türü
                </button>

                <button
                  className="ghost"
                  onClick={() => setPage("studio")}
                >
                  Profesyonel Panel
                </button>

              </div>
            ) : (
              <div className="actions">

                <button onClick={() => follow(profileId)}>
                  {following.has(profileId)
                    ? "Takibi Bırak"
                    : "Takip Et"}
                </button>

                <button
                  className="ghost"
                  onClick={() => openChat(profileId)}
                >
                  Mesaj Gönder
                </button>

              </div>
            )}

          </section>

          <div className="profile-tabs">

            {[
              ["all", "Tümü"],
              ["post", "Gönderiler"],
              ["reel", "Reels"],
              ["reposts", "Repostlar"],
              ["tagged", "Etiketlenenler"]
            ].map(([id, label]) => (
              <button
                key={id}
                className={
                  profileTab === id ? "" : "ghost"
                }
                onClick={() => {
                  setProfileTab(id);
                  setVisibleCount(10);
                }}
              >
                {label}
              </button>
            ))}

          </div>

          {renderFeed(profilePosts)}

          {!profilePosts.length && (
            <section className="card">
              Henüz içerik yok.
            </section>
          )}

        </>
      )}

      {/* MESAJLAR */}

      {page === "messages" && (
        <section className="card">

          <h2>Mesajlar</h2>

          <div className="chat-layout">

            <div className="contacts">

              {people.filter(
                p => p.id !== user.id
              ).map(p => (
                <button
                  key={p.id}
                  className={
                    target === p.id ? "" : "ghost"
                  }
                  onClick={() => setTarget(p.id)}
                >
                  <Avatar person={p} size={38} />

                  <Name person={p} />

                  {messages.some(m =>
                    m.sender_id === p.id &&
                    m.receiver_id === user.id &&
                    !m.read_at
                  ) && (
                    <span className="unread-dot">●</span>
                  )}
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
                      (
                        m.sender_id === user.id &&
                        m.receiver_id === target
                      ) ||
                      (
                        m.sender_id === target &&
                        m.receiver_id === user.id
                      )
                    ).map(m => (
                      <div
                        key={m.id}
                        className={
                          "bubble " +
                          (
                            m.sender_id === user.id
                              ? "mine"
                              : "theirs"
                          )
                        }
                      >

                        <Name person={person(m.sender_id)} />

                        <div>
                          {renderMessage(m.message)}
                        </div>

                        <small>

                          {new Date(m.created_at)
                            .toLocaleTimeString(
                              "tr-TR",
                              {
                                hour: "2-digit",
                                minute: "2-digit"
                              }
                            )}

                          {m.sender_id === user.id && (
                            m.read_at
                              ? " · Görüldü"
                              : " · Gönderildi"
                          )}

                        </small>

                      </div>
                    ))}

                  </div>

                  <form
                    className="inline"
                    onSubmit={sendMessage}
                  >
                    <input
                      value={chat}
                      maxLength={2000}
                      onChange={e => setChat(e.target.value)}
                      placeholder="Mesaj yaz..."
                      required
                    />

                    <button disabled={busy}>
                      <Icon name="send" />
                    </button>
                  </form>

                </>
              ) : (
                <p>Bir kullanıcı seç.</p>
              )}

            </div>

          </div>

        </section>
      )}

      {/* MUZIK SECIM PENCERESI */}

      {musicOpen && page === "create" && (
        <Modal
          title="Müzik Seç"
          onClose={() => setMusicOpen(false)}
        >
          <FeatureBoundary title="CAN SOCIAL MUSIC">
            <Music
              db={db}
              onSelect={song => {
                setSelectedMusic(song);
                setMusicOpen(false);
              }}
            />
          </FeatureBoundary>
        </Modal>
      )}

      {/* ETIKETLEME */}

      {tagOpen && page === "create" && (
        <TagPicker
          db={db}
          user={user}
          selected={selectedTags}
          onChange={setSelectedTags}
          onClose={() => setTagOpen(false)}
          logo={logo}
        />
      )}

      {/* GONDERI AC */}

      {openedPost && (
        <Modal
          title="Gönderi"
          onClose={() => setOpenedPost(null)}
        >
          {renderPost(openedPost)}
        </Modal>
      )}

      {/* MESAJLA PAYLAS */}

      {shareLink && (
        <Modal
          title="Kime Göndermek İstersin?"
          onClose={() => setShareLink("")}
        >
          {people.filter(
            p => p.id !== user.id
          ).map(p => (
            <div className="user-row" key={p.id}>

              <Avatar person={p} />

              <div className="grow">
                <Name person={p} />
              </div>

              <button
                disabled={busy}
                onClick={() => sendPostTo(p.id)}
              >
                Gönder
              </button>

            </div>
          ))}
        </Modal>
      )}

      {/* HIKAYE IZLEME */}

      {story &&
        new Date(story.expires_at).getTime() > now && (
        <Modal
          title="Hikâye"
          onClose={() => setStory(null)}
        >

          <div className="post-header">

            <Avatar person={person(story.user_id)} />

            <Name person={person(story.user_id)} />

          </div>

          <Media
            key={story.id}
            post={story}
            active
          />

          <p>{story.body}</p>

          <TaggedPeople
            tags={tags.filter(
              t => t.post_id === story.id
            )}
            person={person}
            onProfile={openProfile}
          />

          {(
            story.user_id === user.id ||
            tags.some(t =>
              t.post_id === story.id &&
              t.tagged_user_id === user.id
            )
          ) && (
            <Repost
              db={db}
              user={user}
              post={story}
              onRefresh={load}
            />
          )}

          <div className="actions">

            <button
              className="ghost"
              onClick={() => {
                const index = stories.findIndex(
                  p => p.id === story.id
                );

                if (index > 0) {
                  openStory(stories[index - 1]);
                }
              }}
            >
              ‹ Önceki
            </button>

            <button
              className="ghost"
              onClick={() => {
                const index = stories.findIndex(
                  p => p.id === story.id
                );

                if (index < stories.length - 1) {
                  openStory(stories[index + 1]);
                } else {
                  setStory(null);
                }
              }}
            >
              Sonraki ›
            </button>

          </div>

          {story.user_id === user.id && (
            <section className="story-viewers">

              <h3>
                {viewers.length} görüntüleme
              </h3>

              {viewers.map(v => (
                <div
                  key={v.user_id}
                  className="user-row"
                >
                  <Avatar person={person(v.user_id)} />
                  <Name person={person(v.user_id)} />
                </div>
              ))}

            </section>
          )}

          {(story.user_id === user.id || admin) && (
            <button onClick={() => deletePost(story)}>
              Hikâyeyi Sil
            </button>
          )}

        </Modal>
      )}

      {/* YENIDEN PAYLASILAN HIKAYE */}

      {sharedStory &&
        new Date(sharedStory.expires_at).getTime() > now && (
        <Modal
          title="Paylaşılan Hikâye"
          onClose={() => setSharedStory(null)}
        >

          <div className="post-header">
            <Avatar
              person={person(sharedStory.user_id)}
            />

            <Name
              person={person(sharedStory.user_id)}
            />
          </div>

          <section className="cs-shared-story">

            <div className="cs-shared-story-author">

              Orijinal içerik:

              <button
                className="plain"
                onClick={() =>
                  openProfile(
                    sharedStory.original.user_id
                  )
                }
              >
                <Name
                  person={
                    person(sharedStory.original.user_id)
                  }
                />
              </button>

            </div>

            <Media
              post={sharedStory.original}
              active
            />

            <p>{sharedStory.original.body}</p>

            {sharedStory.caption && (
              <strong>{sharedStory.caption}</strong>
            )}

          </section>

          {sharedStory.original.kind !== "story" && (
            <button
              onClick={() => {
                const id = sharedStory.post_id;
                setSharedStory(null);
                openPostId(id);
              }}
            >
              Orijinal Gönderiye Git
            </button>
          )}

          {sharedStory.user_id === user.id && (
            <button
              className="ghost"
              onClick={() =>
                deleteSharedStory(sharedStory.id)
              }
            >
              Hikâyeyi Sil
            </button>
          )}

        </Modal>
      )}

      {/* BILDIRIMDEN HIKAYE PAYLAS */}

      {notificationShare && (
        <Modal
          title="Hikâyene Ekle"
          onClose={() => setNotificationShare(null)}
        >

          <Media post={notificationShare} />

          <form onSubmit={confirmStoryShare}>

            <textarea
              name="caption"
              maxLength={500}
              placeholder="Açıklama ekle..."
            />

            <button disabled={busy}>
              Hikâyende Paylaş
            </button>

          </form>

        </Modal>
      )}

    </div>
  );
}

// GIRIS VE HESAP YONETIMI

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
  const [unread, setUnread] = useState(0);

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
    let active = true;

    db.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) setNotice(error.message);

      setSession(data?.session || null);

      if (!data?.session) {
        setLoading(false);
      }
    });

    const { data } = db.auth.onAuthStateChange(
      (event, nextSession) => {
        setSession(nextSession);

        if (event === "PASSWORD_RECOVERY") {
          setRecovery(true);
        }
      }
    );

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    setAllowed(false);
    setAdmin(false);

    if (!session) {
      setLoading(false);
      setUnread(0);
      return;
    }

    setLoading(true);

    async function loadAccount(initial = false) {
      try {
        const enabled = check(
          await db.rpc("social_active")
        );

        if (!enabled) {
          throw new Error(
            "Hesabınız devre dışı bırakılmış."
          );
        }

        const [p, a, s, r] = await Promise.all([

          db.from("profiles")
            .select("*")
            .eq("id", session.user.id)
            .maybeSingle(),

          db.rpc("social_is_admin"),

          db.from("social_status")
            .select("verified")
            .eq("user_id", session.user.id)
            .maybeSingle(),

          db.rpc("social_public_roles")

        ]);

        const data = check(p);
        const isAdmin = check(a);

        if (!active) return;

        setProfile({
          ...(data || {
            username:
              session.user.user_metadata?.username || "",
            full_name:
              session.user.user_metadata?.full_name || "",
            bio: "",
            website: ""
          }),

          id: session.user.id,

          role: (r.data || []).find(
            x => x.user_id === session.user.id
          )?.role || null,

          verified: s.data?.verified === true
        });

        setAdmin(isAdmin === true);
        setAllowed(true);

        if (initial) {
          setEditing(!data);
        }

      } catch (e) {
        if (active) {
          setAllowed(false);
          setAdmin(false);
          setNotice(e.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAccount(true);

    const refresh = () => loadAccount(false);

    const timer = setInterval(refresh, 60000);

    window.addEventListener(
      "social-badges-updated",
      refresh
    );

    return () => {
      active = false;
      clearInterval(timer);

      window.removeEventListener(
        "social-badges-updated",
        refresh
      );
    };

  }, [session?.user.id]);

  // OKUNMAMIS BILDIRIM SAYACI

  useEffect(() => {
    if (!session?.user.id || !allowed) return;

    let active = true;
    const uid = session.user.id;

    async function count() {
      const result = await db
        .from("social_notifications")
        .select("id", {
          count: "exact",
          head: true
        })
        .eq("user_id", uid)
        .is("read_at", null);

      if (active && !result.error) {
        setUnread(result.count || 0);
      }
    }

    count();

    const channel = db
      .channel("notification-count-" + uid)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "social_notifications",
          filter: "user_id=eq." + uid
        },
        count
      )
      .subscribe();

    const timer = setInterval(count, 15000);

    return () => {
      active = false;
      clearInterval(timer);
      db.removeChannel(channel);
    };
  }, [session?.user.id, allowed]);

  // GIRIS KAYIT SIFRE

  async function authenticate(e) {
    e.preventDefault();

    const data = new FormData(e.currentTarget);

    await run(async () => {
      const email = String(
        data.get("email") || ""
      ).trim();

      const password = String(
        data.get("password") || ""
      );

      if (recovery) {
        check(
          await db.auth.updateUser({ password })
        );

        setRecovery(false);
        setNotice("Şifreniz değiştirildi.");

      } else if (mode === "register") {
        if (password !== data.get("repeat")) {
          throw new Error("Şifreler aynı değil.");
        }

        const result = check(
          await db.auth.signUp({
            email,
            password,
            options: {
              data: {
                username: String(
                  data.get("username")
                ).trim().toLowerCase(),

                full_name: String(
                  data.get("full_name")
                ).trim()
              },
              emailRedirectTo: window.location.origin
            }
          })
        );

        setNotice(
          result.session
            ? "Hesap oluşturuldu."
            : "E-posta onay bağlantısını kontrol edin."
        );

      } else if (mode === "forgot") {
        check(
          await db.auth.resetPasswordForEmail(
            email,
            {
              redirectTo: window.location.origin
            }
          )
        );

        setNotice(
          "Şifre sıfırlama bağlantısı gönderildi."
        );

      } else {
        check(
          await db.auth.signInWithPassword({
            email,
            password
          })
        );
      }
    });
  }

  // PROFIL DUZENLEME

  async function saveProfile(e) {
    e.preventDefault();

    const data = new FormData(e.currentTarget);

    await run(async () => {
      let avatarUrl = profile.avatar_url || null;
      const file = data.get("avatar");

      if (file?.size) {
        const formats = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp"
        };

        if (
          !formats[file.type] ||
          file.size > 5242880
        ) {
          throw new Error(
            "En fazla 5 MB JPG, PNG veya WEBP seç."
          );
        }

        const path =
          session.user.id +
          "/avatar." +
          formats[file.type];

        check(
          await db.storage
            .from("avatars")
            .upload(path, file, {
              upsert: true,
              contentType: file.type
            })
        );

        avatarUrl = db.storage
          .from("avatars")
          .getPublicUrl(path)
          .data.publicUrl +
          "?v=" + Date.now();
      }

      const updated = check(
        await db.from("profiles")
          .upsert({
            id: session.user.id,

            username: String(
              data.get("username")
            ).trim().toLowerCase(),

            full_name: String(
              data.get("full_name")
            ).trim(),

            bio: String(data.get("bio") || ""),
            website: String(data.get("website") || ""),
            avatar_url: avatarUrl
          })
          .select()
          .single()
      );

      setProfile(old => ({
        ...updated,
        role: old.role,
        verified: old.verified
      }));

      setEditing(false);
      setPage("profile");
      setNotice("Profil kaydedildi.");
    });
  }

  async function logout() {
    if (
      page === "live" &&
      !window.confirm(
        "Canlı yayın sayfasından çıkılsın mı?"
      )
    ) return;

    await run(async () => {
      check(await db.auth.signOut());

      setSession(null);
      setProfile({});
      setAdmin(false);
      setAllowed(false);
      setPage("home");
      setMode("login");
      setEditing(false);
      setRecovery(false);
      setUnread(0);
    });
  }

  // YUKLEME EKRANI

  if (loading) {
    return (
      <div className="auth-screen">
        <img
          src={logo}
          className="brand-logo"
          alt="CAN SOCIAL"
        />

        <h1>CAN SOCIAL</h1>

        <div className="loader" />

        <p>Yükleniyor...</p>
      </div>
    );
  }

  // GIRIS EKRANI

  if (!session || recovery) {
    return (
      <div className="auth-screen">

        <div className="auth-layout">

          <section className="auth-brand">

            <img
              src={logo}
              className="brand-logo"
              alt="CAN SOCIAL"
            />

            <span className="eyebrow">
              CAN SOFTWARE TECHNOLOGIES
            </span>

            <h1>
              CAN <span>SOCIAL</span>
            </h1>

            <h2>
              Sosyalleşmenin
              <br />
              yeni nesli.
            </h2>

            <p>
              Türkiye'den dünyaya uzanan
              dijital topluluk.
            </p>

            <div className="brand-line" />

            <small>
              PAYLAŞ · KEŞFET · BAĞLAN
            </small>

            <div className="actions">

              <span className="role-badge admin-badge">
                LIVE BETA
              </span>

              <span className="role-badge founder-badge">
                V{VERSION} FINAL
              </span>

            </div>

          </section>

          <section className="auth-card">

            <span className="eyebrow">
              CAN SOCIAL ACCOUNT
            </span>

            <h2>
              {recovery
                ? "Yeni Şifre"
                : mode === "register"
                  ? "Hesap Oluştur"
                  : mode === "forgot"
                    ? "Şifremi Unuttum"
                    : "Tekrar Hoş Geldin"}
            </h2>

            <form
              key={mode}
              onSubmit={authenticate}
            >

              {!recovery && mode === "register" && (
                <>
                  <label>
                    Ad Soyad

                    <input
                      name="full_name"
                      maxLength={80}
                      required
                    />
                  </label>

                  <label>
                    Kullanıcı adı

                    <input
                      name="username"
                      pattern="[a-zA-Z0-9_.]{3,24}"
                      required
                    />
                  </label>
                </>
              )}

              {!recovery && (
                <label>
                  E-posta

                  <input
                    name="email"
                    type="email"
                    placeholder="ornek@email.com"
                    required
                  />
                </label>
              )}

              {(recovery || mode !== "forgot") && (
                <label>
                  Şifre

                  <input
                    name="password"
                    type="password"
                    minLength={
                      mode === "login" && !recovery
                        ? 1
                        : 8
                    }
                    required
                  />
                </label>
              )}

              {!recovery && mode === "register" && (
                <label>
                  Şifre tekrar

                  <input
                    name="repeat"
                    type="password"
                    required
                  />
                </label>
              )}

              <button disabled={busy}>

                {busy
                  ? "İşleniyor..."
                  : recovery
                    ? "Şifreyi Kaydet"
                    : mode === "register"
                      ? "Kayıt Ol"
                      : mode === "forgot"
                        ? "Bağlantı Gönder"
                        : "Giriş Yap"}

              </button>

            </form>

            {!recovery && (
              <>
                <button
                  className="ghost"
                  onClick={() => {
                    setMode(
                      mode === "login"
                        ? "register"
                        : "login"
                    );

                    setNotice("");
                  }}
                >
                  {mode === "login"
                    ? "Yeni Hesap Oluştur"
                    : "Girişe Dön"}
                </button>

                {mode === "login" && (
                  <button
                    className="plain muted"
                    onClick={() => setMode("forgot")}
                  >
                    Şifremi Unuttum
                  </button>
                )}
              </>
            )}

            {notice && (
              <p className="message">{notice}</p>
            )}

            <small>
              © 2026 CAN SOFTWARE · V{VERSION}
            </small>

          </section>

        </div>

      </div>
    );
  }

  // HESAP ERISIM KONTROLU

  if (!allowed) {
    return (
      <div className="auth-screen">
        <section className="auth-card">

          <img
            src={logo}
            className="brand-logo"
            alt="CAN SOCIAL"
          />

          <h2>Hesap Erişimi</h2>

          <p>
            {notice ||
              "Hesap bilgileri yüklenemedi."}
          </p>

          <button onClick={logout}>
            Çıkış Yap
          </button>

        </section>
      </div>
    );
  }

  // ANA MENU

  const menu = [
    ["home", "Ana Sayfa"],
    ["search", "Keşfet"],
    ["notifications", "Bildirimler"],
    ["messages", "Mesajlar"],
    ["stories", "Hikâyeler"],
    ["reels", "Reels"],
    ["live", "Canlı Yayın"],
    ["music", "Müzikler"],
    ["create", "Oluştur"],
    ["saved", "Kaydedilenler"],
    ["profile", "Profilim"],
    ["business", "İşletme Hesabı"],
    ["studio", "Creator Studio"],
    ["corporate", "Kurumsal"]
  ];

  function navigate(id) {
    if (
      page === "live" &&
      id !== "live" &&
      !window.confirm(
        "Canlı yayın sayfasından ayrılmak istiyor musun? Açık yayın sonlandırılabilir."
      )
    ) return;

    setEditing(false);
    setNotice("");
    setPage(id);
  }

  return (
    <div className="shell">

      <aside className="sidebar">

        <div className="sidebar-brand">

          <img
            src={logo}
            className="sidebar-logo"
            alt="CAN SOCIAL"
          />

          <h2>CAN <span>SOCIAL</span></h2>

          <small>CONNECT TO THE WORLD</small>

        </div>

        <span className="nav-label">PLATFORM</span>

        {menu.map(([id, label]) => (
          <button
            key={id}
            className={
              "nav " +
              (page === id ? "active " : "") +
              (id === "create" ? "nav-create" : "")
            }
            onClick={() => navigate(id)}
          >

            <Icon name={id} />

            <b>{label}</b>

            {id === "notifications" && unread > 0 && (
              <span
                style={{
                  background: "#ff1744",
                  color: "white",
                  borderRadius: 20,
                  padding: "3px 8px",
                  fontSize: 11,
                  marginLeft: "auto"
                }}
              >
                {unread > 99 ? "99+" : unread}
              </span>
            )}

            {id === "live" && (
              <small
                style={{
                  color: "#ff6484",
                  marginLeft: "auto"
                }}
              >
                LIVE
              </small>
            )}

          </button>
        ))}

        {admin && (
          <>

            <span className="nav-label">YÖNETİM</span>

            <button
              className={
                page === "admin"
                  ? "nav active"
                  : "nav"
              }
              onClick={() => navigate("admin")}
            >

              <Icon name="admin" />

              <b>Admin Paneli</b>

            </button>

          </>
        )}

        <div className="sidebar-footer">

          <Avatar person={profile} />

          <div className="grow">
            <Name person={profile} />

            <small className="block">
              CORPORATE V{VERSION}
            </small>
          </div>

        </div>

        <button
          className="nav logout"
          onClick={logout}
        >
          <Icon name="logout" />
          Çıkış Yap
        </button>

      </aside>

      <main className="content">

        <header className="topbar">

          <img src={logo} alt="CAN SOCIAL" />

          <div>
            <strong>CAN SOCIAL</strong>

            <small className="block">
              TÜRKİYE'DEN DÜNYAYA
            </small>
          </div>

          <div className="push">
            <Name person={profile} />
          </div>

          <button
            className="plain"
            aria-label="Bildirimler"
            onClick={() => navigate("notifications")}
          >
            <Icon name="notifications" />
            {unread > 0 && <small>{unread}</small>}
          </button>

        </header>

        {notice && (
          <p className="message">{notice}</p>
        )}

        {page === "admin" && admin ? (
          <FeatureBoundary
            title="CAN SOCIAL MANAGEMENT"
            onClose={() => setPage("home")}
          >
            <Admin
              db={db}
              close={() => setPage("home")}
            />
          </FeatureBoundary>

        ) : editing || !profile.username ? (

          <section className="card edit-profile">

            <h2>Profili Düzenle</h2>

            <Avatar person={profile} size={115} />

            <Name person={profile} />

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
                  maxLength={80}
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
                  maxLength={150}
                />
              </label>

              <label>
                Web sitesi

                <input
                  name="website"
                  type="url"
                  defaultValue={profile.website}
                  maxLength={250}
                />
              </label>

              <button disabled={busy}>
                Profili Kaydet
              </button>

              {profile.username && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setEditing(false)}
                >
                  İptal
                </button>
              )}

            </form>

          </section>

        ) : (

          <Social
            key={session.user.id}
            user={session.user}
            profile={profile}
            page={page === "admin" ? "home" : page}
            setPage={setPage}
            admin={admin}
            onEdit={() => setEditing(true)}
          />

        )}

        <footer className="site-footer">

          <button
            className="plain"
            onClick={() => navigate("corporate")}
          >
            CAN SOFTWARE
          </button>

          <span>© 2026 CAN SOCIAL</span>

          <span>V{VERSION} FINAL</span>

        </footer>

      </main>

    </div>
  );
}

createRoot(
  document.getElementById("root")
).render(
  <FeatureBoundary title="CAN SOCIAL">
    <App />
  </FeatureBoundary>
);
