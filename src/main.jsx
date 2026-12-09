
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

import logo from "../Uluyan Kurt ve Kızıl Dünya Logo.png";
import "./style.css";

// CAN SOCIAL V6.1 MEGA UPDATE

const db = createClient(
  "https://ljxntffslaiktvowfrhy.supabase.co",
  "sb_publishable_ocK6GDjELMi0f6qD0NrpVQ_ZkkmURzf"
);

const VERSION = "6.1.0";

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

// PROFESYONEL SVG IKONLARI

const icons = {
  home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  search: "M21 21L16 16M18 10A8 8 0 1 1 2 10A8 8 0 0 1 18 10",
  messages: "M21 11A9 9 0 0 1 12 21L3 22L4 15A9 9 0 1 1 21 11",
  stories: "M12 2A10 10 0 1 0 22 12M12 6V12L16 15",
  reels: "M3 8H21V21H3ZM3 8L5 3H23L21 8M8 3L12 8M16 3L20 8M10 12L16 15L10 18Z",
  live: "M3 5H15V19H3ZM15 10L22 6V18L15 14",
  music: "M9 18V5L21 2V15M9 18A3 3 0 1 1 3 18A3 3 0 1 1 9 18M21 15A3 3 0 1 1 15 15A3 3 0 1 1 21 15",
  create: "M3 3H21V21H3ZM12 7V17M7 12H17",
  saved: "M5 3H19V22L12 17L5 22Z",
  profile: "M12 3A5 5 0 1 1 12 13A5 5 0 1 1 12 3M3 22V19Q12 10 21 19V22",
  corporate: "M3 21H21M5 21V6L12 2L19 6V21M9 9H15M9 13H15M9 17H15",
  admin: "M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9",
  logout: "M10 3H3V21H10M14 7L19 12L14 17M8 12H19",
  heart: "M12 21L3 12C-3 3 8 0 12 7C16 0 27 3 21 12Z",
  tag: "M3 3H12L22 13L13 22L3 12ZM7 7H7.1",
  image: "M3 3H21V21H3ZM6 18L12 11L17 15L21 10M7 7H7.1",
  more: "M4 12H4.1M12 12H12.1M20 12H20.1",
  send: "M2 3L22 12L2 21L6 12ZM6 12H22",
  play: "M7 3L21 12L7 21Z",
  bell: "M18 8A6 6 0 0 0 6 8C6 16 3 16 3 18H21C21 16 18 16 18 8M10 21H14",
  share: "M12 16V3M7 8L12 3L17 8M4 13V21H20V13"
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

      <path d={icons[name] || icons.home}/>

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

// UYGULAMA HATA KORUMASI

class FeatureBoundary extends React.Component {

  constructor(props) {

    super(props);

    this.state = {
      error: null
    };

  }

  static getDerivedStateFromError(error) {

    return {
      error
    };

  }

  componentDidCatch(error, info) {

    console.error(
      "CAN SOCIAL:",
      error,
      info
    );

  }

  render() {

    if (this.state.error) {

      return (

        <section className="card">

          <h2>
            {this.props.title || "CAN SOCIAL"}
          </h2>

          <p className="message">

            Bu özellik açılırken bir hata oluştu.

          </p>

          <small>

            {this.state.error.message}

          </small>

          <div className="actions">

            <button
              onClick={() =>
                this.setState({
                  error: null
                })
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

// MUZIK BAGLANTISI

function MusicPanel({ onSelect, onClose }) {

  return (

    <FeatureBoundary
      title="CAN SOCIAL MUSIC"
      onClose={onClose}
    >

      <Music
        db={db}
        onSelect={onSelect}
        onClose={onClose}
      />

    </FeatureBoundary>

  );

}

// MEDYA DOSYALARI

async function signed(bucket, path, seconds = 3600) {

  if (!path) return null;

  const result = await db.storage
    .from(bucket)
    .createSignedUrl(path, seconds);

  return result.data?.signedUrl || null;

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

    throw new Error(
      "Desteklenmeyen dosya türü."
    );

  }

  if (file.size > 20 * 1024 * 1024) {

    throw new Error(
      "Dosya en fazla 20 MB olabilir."
    );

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

async function preparePost(post) {

  const seconds = post.kind === "story"
    ? Math.max(
        1,
        Math.min(
          3600,
          Math.floor(
            (
              new Date(post.expires_at)
                .getTime() -
              Date.now()
            ) / 1000
          )
        )
      )
    : 3600;

  let song = null;

  if (post.music_id) {

    const result = await db
      .from("social_music")
      .select("*")
      .eq("id", post.music_id)
      .maybeSingle();

    song = result.data || null;

  }

  return {

    ...post,

    song,

    mediaUrl: await signed(
      "social-media",
      post.media_path,
      seconds
    )

  };

}

// BELLEK DOSTU MUZIK VE VIDEO

function Media({ post, active = false }) {

  const audio = useRef(null);
  const video = useRef(null);
  const request = useRef(0);

  const [musicUrl, setMusicUrl] =
    useState("");

  const [musicLoading, setMusicLoading] =
    useState(false);

  const [musicError, setMusicError] =
    useState("");

  const start = Math.max(
    0,
    Number(post.music_start) || 0
  );

  const length = Math.min(
    60,
    Math.max(
      1,
      Number(post.music_duration) || 30
    )
  );

  const hasMusic = Boolean(

    (
      post.song?.audio_path &&
      post.song?.published !== false
    ) ||

    post.music_path ||

    (
      post.external_music_source === "openverse" &&
      ["cc0", "pdm"].includes(
        post.external_music_license
      ) &&
      safeUrl(post.external_music_url)
    )

  );

  useEffect(() => {

    const a = audio.current;
    const v = video.current;

    return () => {

      request.current++;

      a?.pause();
      v?.pause();

    };

  }, [post.id]);

  async function loadMusic() {

    const id = ++request.current;

    setMusicLoading(true);
    setMusicError("");

    try {

      if (
        post.kind === "story" &&
        new Date(post.expires_at).getTime()
          <= Date.now()
      ) {

        throw new Error(
          "Hikâyenin süresi dolmuş."
        );

      }

      let url = "";

      const seconds = post.kind === "story"
        ? Math.max(
            1,
            Math.min(
              3600,
              Math.floor(
                (
                  new Date(post.expires_at)
                    .getTime() -
                  Date.now()
                ) / 1000
              )
            )
          )
        : 3600;

      if (
        post.song?.audio_path &&
        post.song.published !== false
      ) {

        const result = await db.storage
          .from("music-library")
          .createSignedUrl(
            post.song.audio_path,
            seconds
          );

        if (result.error) {
          throw result.error;
        }

        url = result.data?.signedUrl;

      } else if (post.music_path) {

        url = await signed(
          "social-media",
          post.music_path,
          seconds
        );

      } else if (
        post.external_music_source === "openverse" &&
        ["cc0", "pdm"].includes(
          post.external_music_license
        )
      ) {

        url = safeUrl(
          post.external_music_url
        );

      }

      if (!url) {

        throw new Error(
          "Müzik dosyası bulunamadı."
        );

      }

      if (id === request.current) {

        setMusicUrl(url);

      }

    } catch (e) {

      if (id === request.current) {

        setMusicError(
          e.message ||
          "Müzik yüklenemedi."
        );

      }

    } finally {

      if (id === request.current) {

        setMusicLoading(false);

      }

    }

  }

  useEffect(() => {

    if (!musicUrl) return;

    const player = audio.current;

    return () => {

      if (player) {

        player.pause();
        player.removeAttribute("src");
        player.load();

      }

    };

  }, [musicUrl]);

  function closeMusic() {

    request.current++;

    if (audio.current) {

      audio.current.pause();
      audio.current.removeAttribute("src");
      audio.current.load();

    }

    setMusicUrl("");
    setMusicLoading(false);

  }

  return (

    <>

      {post.mediaUrl && (

        post.media_type === "video" ? (

          <video
            ref={video}
            className="media"
            src={post.mediaUrl}
            controls
            playsInline
            preload="none"
            autoPlay={active}
            muted={Boolean(musicUrl)}
            loop={post.kind === "reel"}
            onPlay={() => {

              if (audio.current) {

                audio.current.play()
                  .catch(() => {});

              }

            }}
            onPause={() =>
              audio.current?.pause()
            }
            onEnded={() =>
              audio.current?.pause()
            }
          />

        ) : (

          <img
            className="media"
            src={post.mediaUrl}
            alt="Paylaşım"
            loading="lazy"
            decoding="async"
          />

        )

      )}

      {hasMusic && (

        <div className="music-player">

          <div className="music-info">

            <div className="music-disc">

              <Icon name="music"/>

            </div>

            <div className="grow">

              <strong>

                {post.song?.title ||
                  post.external_music_title ||
                  "Gönderi müziği"}

              </strong>

              <small>

                {post.song?.artist ||
                  post.external_music_artist ||
                  ""}

              </small>

            </div>

            {musicUrl ? (

              <button
                className="ghost"
                onClick={closeMusic}
              >
                ×
              </button>

            ) : (

              <button
                className="ghost"
                disabled={musicLoading}
                onClick={loadMusic}
              >

                {musicLoading
                  ? "Yükleniyor..."
                  : "▶ Dinle"}

              </button>

            )}

          </div>

          {musicError && (

            <p className="message">
              {musicError}
            </p>

          )}

          {musicUrl && (

            <audio
              ref={audio}
              src={musicUrl}
              controls
              autoPlay
              preload="metadata"
              onError={() =>
                setMusicError(
                  "Ses dosyası oynatılamadı."
                )
              }
              onLoadedMetadata={e => {

                if (post.music_id) {

                  e.currentTarget.currentTime =
                    start;

                }

              }}
              onTimeUpdate={e => {

                const player = e.currentTarget;

                if (
                  post.music_id &&
                  player.currentTime >=
                    start + length
                ) {

                  player.pause();
                  player.currentTime = start;

                }

              }}
              onPlay={e => {

                if (
                  post.music_id &&
                  (
                    e.currentTarget.currentTime <
                      start ||

                    e.currentTarget.currentTime >=
                      start + length
                  )
                ) {

                  e.currentTarget.currentTime =
                    start;

                }

              }}
            />

          )}

          {safeUrl(post.external_music_link) && (

            <a
              href={safeUrl(
                post.external_music_link
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Müzik kaynağı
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
          title="YouTube"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          loading="lazy"
        />

      )}

    </>

  );

}

// GONDERI KARTI

function PostCard({

  post,
  person,
  user,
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
  onProfile

}) {

  const [menu, setMenu] =
    useState(false);

  const [showComments, setShowComments] =
    useState(false);

  const liked = likes.some(l =>

    l.post_id === post.id &&
    l.user_id === user.id

  );

  const isSaved = saved.some(
    s => s.post_id === post.id
  );

  const postComments = comments.filter(
    c => c.post_id === post.id
  );

  return (

    <article className="card post">

      <div className="post-header">

        <button
          className="plain"
          onClick={() =>
            onProfile(post.user_id)
          }
        >

          <Avatar
            person={person(post.user_id)}
          />

        </button>

        <div className="grow">

          <button
            className="plain"
            onClick={() =>
              onProfile(post.user_id)
            }
          >

            <Name
              person={person(post.user_id)}
            />

          </button>

          <small className="block">

            {new Date(post.created_at)
              .toLocaleString("tr-TR")}

          </small>

        </div>

        <button
          className="ghost"
          onClick={() => setMenu(!menu)}
          aria-label="Gönderi menüsü"
        >

          <Icon name="more"/>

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

      <Media post={post}/>

      <div className="post-actions">

        <button
          className={liked ? "liked" : "plain"}
          onClick={() => onLike(post.id)}
          aria-label="Beğen"
        >

          <Icon name="heart" size={26}/>

        </button>

        <button
          className="plain"
          onClick={() =>
            setShowComments(!showComments)
          }
          aria-label="Yorumlar"
        >

          <Icon name="messages"/>

        </button>

        <button
          className={
            (isSaved ? "liked" : "plain") +
            " push"
          }
          onClick={() => onSave(post.id)}
          aria-label="Kaydet"
        >

          <Icon name="saved"/>

        </button>

      </div>

      <strong>

        {likes.filter(
          l => l.post_id === post.id
        ).length}

        {" "}beğenme

      </strong>

      <p className="post-caption">

        <Name person={person(post.user_id)}/>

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
        onClick={() =>
          setShowComments(!showComments)
        }
      >

        {postComments.length} yorum

      </button>

      {showComments && postComments.map(c => (

        <div className="comment" key={c.id}>

          <Avatar
            person={person(c.user_id)}
            size={32}
          />

          <div>

            <Name person={person(c.user_id)}/>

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

          <Icon name="send" size={18}/>

        </button>

      </form>

    </article>

  );

}

// ANA SOSYAL MEDYA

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
  const [messages, setMessages] = useState([]);

  const [announcements, setAnnouncements] =
    useState([]);

  const [target, setTarget] =
    useState(null);

  const [viewProfile, setViewProfile] =
    useState(null);

  const [openedPost, setOpenedPost] =
    useState(null);

  const [story, setStory] =
    useState(null);

  const [viewers, setViewers] =
    useState([]);

  const [kind, setKind] =
    useState("post");

  const [musicOpen, setMusicOpen] =
    useState(false);

  const [selectedMusic, setSelectedMusic] =
    useState(null);

  const [tagOpen, setTagOpen] =
    useState(false);

  const [selectedTags, setSelectedTags] =
    useState([]);

  const [chat, setChat] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [now, setNow] =
    useState(Date.now());

  const [feedMode, setFeedMode] =
    useState("all");

  const [profileTab, setProfileTab] =
    useState("all");

  const [preview, setPreview] =
    useState(null);

  const [previewType, setPreviewType] =
    useState("");

  const [visibleCount, setVisibleCount] =
    useState(10);

  const [liveCount, setLiveCount] =
    useState(0);

  const loadId = useRef(0);

  const publishLock = useRef(false);

  function person(id) {

    const p = people.find(
      item => item.id === id
    );

    if (id === user.id) {

      return {
        ...p,
        ...profile,
        id
      };

    }

    return p || { id };

  }

  async function run(fn) {

    try {

      setNotice("");

      await fn();

      return true;

    } catch (e) {

      setNotice(
        e.message ||
        "Bir hata oluştu."
      );

      return false;

    }

  }

  async function loadLiveCount() {

    const result = await db
      .from("social_live")
      .select("id", {
        count: "exact",
        head: true
      })
      .eq("status", "live");

    if (!result.error) {

      setLiveCount(result.count || 0);

    }

  }

  async function load() {

    const current = ++loadId.current;

    try {

      const r = await Promise.all([

        db.from("social_posts")
          .select("*")
          .order("created_at", {
            ascending: false
          })
          .limit(200),

        db.from("profiles")
          .select("*")
          .limit(1000),

        db.from("social_status")
          .select("user_id,verified"),

        db.rpc("social_public_roles"),

        db.from("social_likes")
          .select("*"),

        db.from("social_comments")
          .select("*")
          .order("created_at"),

        db.from("social_follows")
          .select("*"),

        db.from("social_saved")
          .select("*")
          .eq("user_id", user.id),

        db.from("social_announcements")
          .select("*")
          .order("created_at", {
            ascending: false
          })
          .limit(5),

        db.from("social_post_tags")
          .select("*")

      ]);

      if (current !== loadId.current) return;

      if (!r[0].error) {

        const rows = (r[0].data || [])
          .filter(p =>

            p.kind !== "story" ||

            new Date(p.expires_at)
              .getTime() > Date.now()

          );

        const prepared = [];

        for (
          let i = 0;
          i < rows.length;
          i += 10
        ) {

          if (
            current !== loadId.current
          ) return;

          const batch = await Promise.all(

            rows.slice(i, i + 10)
              .map(preparePost)

          );

          prepared.push(...batch);

        }

        if (
          current !== loadId.current
        ) return;

        setPosts(prepared);

      }

      const status = r[2].data || [];

      const roles = r[3].data || [];

      if (!r[1].error) {

        setPeople(

          (r[1].data || []).map(p => ({

            ...p,

            role: roles.find(
              item => item.user_id === p.id
            )?.role || null,

            verified: status.some(
              item =>
                item.user_id === p.id &&
                item.verified
            )

          }))

        );

      }

      if (!r[4].error) {

        setLikes(r[4].data || []);

      }

      if (!r[5].error) {

        setComments(r[5].data || []);

      }

      if (!r[6].error) {

        setFollows(r[6].data || []);

      }

      if (!r[7].error) {

        setSaved(r[7].data || []);

      }

      if (!r[8].error) {

        setAnnouncements(
          r[8].data || []
        );

      }

      if (!r[9].error) {

        setTags(r[9].data || []);

      }

      const errors = r.filter(
        item => item.error
      );

      if (errors.length) {

        setNotice(

          errors.map(
            item => item.error.message
          ).join(" | ")

        );

      }

    } catch (e) {

      if (
        current === loadId.current
      ) {

        setNotice(e.message);

      }

    } finally {

      if (
        current === loadId.current
      ) {

        setLoading(false);

      }

    }

  }

  useEffect(() => {

    load();

    loadLiveCount();

    const clock = setInterval(
      () => setNow(Date.now()),
      15000
    );

    const refresh = setInterval(
      load,
      120000
    );

    const liveRefresh = setInterval(
      loadLiveCount,
      15000
    );

    window.addEventListener(
      "social-badges-updated",
      load
    );

    return () => {

      loadId.current++;

      clearInterval(clock);
      clearInterval(refresh);
      clearInterval(liveRefresh);

      window.removeEventListener(
        "social-badges-updated",
        load
      );

    };

  }, []);

  useEffect(() => {

    return () => {

      if (preview) {

        URL.revokeObjectURL(preview);

      }

    };

  }, [preview]);

  useEffect(() => {

    setVisibleCount(10);

    if (page !== "create") {

      setMusicOpen(false);
      setTagOpen(false);

    }

  }, [page]);

  function create(type) {

    setKind(type);
    setSelectedMusic(null);
    setSelectedTags([]);
    setPreview(null);
    setPage("create");

  }

  function previewFile(e) {

    const file = e.target.files?.[0];

    if (!file) {

      setPreview(null);

      return;

    }

    setPreview(
      URL.createObjectURL(file)
    );

    setPreviewType(

      file.type.startsWith("video/")
        ? "video"
        : "image"

    );

  }

  // PAYLASIM OLUSTUR

  async function publish(e) {

    e.preventDefault();

    if (publishLock.current) return;

    const form = e.currentTarget;

    const data = new FormData(form);

    const file = data.get("media");

    const body = String(
      data.get("body") || ""
    ).trim();

    let path = null;
    let postId = null;

    publishLock.current = true;

    setBusy(true);
    setNotice("");

    try {

      if (
        !body &&
        !file?.size &&
        !selectedMusic
      ) {

        throw new Error(
          "Bir içerik ekle."
        );

      }

      if (
        kind !== "post" &&
        !file?.size
      ) {

        throw new Error(
          "Fotoğraf veya video gerekli."
        );

      }

      if (
        kind === "reel" &&
        !file?.type.startsWith("video/")
      ) {

        throw new Error(
          "Reels için video seç."
        );

      }

      if (file?.size) {

        path = await uploadMedia(
          file,
          user.id
        );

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

        throw new Error(
          "Geçersiz müzik kaynağı."
        );

      }

      const post = check(

        await db.from("social_posts")
          .insert({

            user_id: user.id,

            body: body || "Yeni paylaşım",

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
              ? Math.max(
                  0,
                  Number(selectedMusic.start) || 0
                )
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

          })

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

      form.reset();

      setPreview(null);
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
          ? "Paylaşım yayınlandı fakat etiketler kaydedilemedi: " +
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

  // ICERIK SILME

  async function deletePost(post) {

    if (!window.confirm(
      "İçerik kalıcı olarak silinsin mi?"
    )) return;

    await run(async () => {

      if (
        admin &&
        post.user_id !== user.id
      ) {

        check(

          await db.rpc(
            "social_admin_action",
            {

              op: "delete_post",

              target: post.id,

              payload: {}

            }
          )

        );

      } else {

        const deleted = check(

          await db.from("social_posts")
            .delete()
            .eq("id", post.id)
            .select("id")
            .maybeSingle()

        );

        if (!deleted) {

          throw new Error(
            "İçerik silinemedi."
          );

        }

      }

      setPosts(old =>

        old.filter(
          p => p.id !== post.id
        )

      );

      setOpenedPost(null);
      setStory(null);

      const paths = [

        post.media_path,
        post.music_path

      ].filter(Boolean);

      if (paths.length) {

        const result = await db.storage
          .from("social-media")
          .remove([...new Set(paths)]);

        if (result.error) {

          setNotice(
            "İçerik silindi fakat medya dosyası temizlenemedi."
          );

          return;

        }

      }

      await load();

      setNotice("İçerik silindi.");

    });

  }

  // BEGENI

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

  // KAYDET

  async function save(id) {

    await run(async () => {

      if (
        saved.some(s => s.post_id === id)
      ) {

        check(

          await db.from("social_saved")
            .delete()
            .eq("user_id", user.id)
            .eq("post_id", id)

        );

        setSaved(old =>

          old.filter(
            s => s.post_id !== id
          )

        );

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

  // YORUM

  async function comment(id, text) {

    if (!text?.trim()) return false;

    return run(async () => {

      const row = check(

        await db.from("social_comments")
          .insert({

            user_id: user.id,

            post_id: id,

            body: text.trim()

          })

          .select()
          .single()

      );

      setComments(old => [
        ...old,
        row
      ]);

    });

  }

  // TAKIP SISTEMI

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

  // SIKAYET SISTEMI

  async function report(id) {

    const reason = prompt(
      "Şikâyet nedeni:"
    );

    if (!reason?.trim()) return;

    await run(async () => {

      check(

        await db.from("social_reports")
          .insert({

            reporter: user.id,

            post_id: id,

            reason: reason.trim()
              .slice(0, 500)

          })

      );

      setNotice(
        "Şikâyet yöneticilere gönderildi."
      );

    });

  }

  // HIKAYELER

  async function openStory(post) {

    if (

      new Date(post.expires_at)
        .getTime() <= Date.now()

    ) {

      setNotice(
        "Hikâyenin süresi dolmuş."
      );

      return;

    }

    setStory(post);
    setViewers([]);

    await run(async () => {

      if (post.user_id !== user.id) {

        const result = await db
          .from("social_views")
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

          )

        );

      }

    });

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
        .order("created_at", {
          ascending: false
        })
        .limit(500)

    );

    setMessages([...rows].reverse());

    if (target) {

      check(

        await db.from("social_messages")
          .update({

            read_at: new Date()
              .toISOString()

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

    const timer = setInterval(
      refresh,
      4000
    );

    return () => clearInterval(timer);

  }, [page, target]);

  async function send(e) {

    e.preventDefault();

    if (
      !target ||
      !chat.trim() ||
      busy
    ) return;

    setBusy(true);

    await run(async () => {

      check(

        await db.from("social_messages")
          .insert({

            sender_id: user.id,

            receiver_id: target,

            message: chat.trim()

          })

      );

      setChat("");

      await loadMessages();

    });

    setBusy(false);

  }

  function openProfile(id) {

    setOpenedPost(null);
    setStory(null);
    setViewProfile(id);
    setProfileTab("all");
    setPage("profile-view");

  }

  function openChat(id) {

    setTarget(id);
    setPage("messages");

  }

  const stories = posts.filter(p =>

    p.kind === "story" &&

    new Date(p.expires_at)
      .getTime() > now

  );

  const normal = posts.filter(p =>

    !p.kind ||
    p.kind === "post"

  );

  const reels = posts.filter(
    p => p.kind === "reel"
  );

  const following = new Set(

    follows
      .filter(
        f => f.follower_id === user.id
      )
      .map(
        f => f.following_id
      )

  );

  const profileId =
    page === "profile"
      ? user.id
      : viewProfile;

  function renderPost(post) {

    return (

      <PostCard
        key={post.id}
        post={post}
        person={person}
        user={user}
        likes={likes}
        comments={comments}
        saved={saved}
        tags={tags}
        admin={admin}
        onLike={like}
        onComment={comment}
        onDelete={deletePost}
        onSave={save}
        onReport={report}
        onProfile={openProfile}
      />

    );

  }

  function renderFeed(rows) {

    return (

      <>

        {rows.slice(0, visibleCount)
          .map(renderPost)}

        {rows.length > visibleCount && (

          <button
            className="ghost"
            onClick={() =>
              setVisibleCount(
                old => old + 10
              )
            }
          >
            Daha Fazla Göster
          </button>

        )}

      </>

    );

  }

  const storyBar = (

    <div className="story-bar">

      <button
        className="story-item"
        onClick={() => create("story")}
      >

        <div className="story-add">

          <Icon name="create" size={27}/>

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

          <Name person={person(s.user_id)}/>

        </button>

      ))}

    </div>

  );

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

                profile.full_name ||
                profile.username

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

            <h2>

              CAN SOCIAL LIVE

            </h2>

            <p>

              {liveCount > 0

                ? `${liveCount} aktif yayın kaydı. Canlı yayınları keşfet.`

                : "Canlı yayın aç, takipçilerinle gerçek zamanlı buluş."}

            </p>

            <button
              onClick={() => setPage("live")}
            >

              <Icon name="live"/>

              Canlı Yayın Merkezi

            </button>

          </section>

          {storyBar}

          {announcements.map(a => (

            <section
              className="card announcement"
              key={a.id}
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
                feedMode === "all"
                  ? ""
                  : "ghost"
              }
              onClick={() =>
                setFeedMode("all")
              }
            >
              Senin İçin
            </button>

            <button
              className={
                feedMode === "following"
                  ? ""
                  : "ghost"
              }
              onClick={() =>
                setFeedMode("following")
              }
            >
              Takip Edilenler
            </button>

            <button
              className="push"
              onClick={() => create("post")}
            >

              <Icon name="create" size={18}/>

              Gönderi

            </button>

          </div>

          {renderFeed(

            normal.filter(p =>

              feedMode === "all" ||

              following.has(p.user_id) ||

              p.user_id === user.id

            )

          )}

          {!loading && !normal.length && (

            <div className="card empty-state">

              <Icon name="image" size={45}/>

              <h3>Henüz gönderi yok.</h3>

              <button
                onClick={() => create("post")}
              >
                İlk Paylaşımını Yap
              </button>

            </div>

          )}

        </>

      )}

      {/* CAN SOCIAL LIVE */}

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

      {/* KESFET */}

      {page === "search" && (

        <Explore
          db={db}
          user={user}
          logo={logo}
          onProfile={openProfile}
          onPost={p => run(async () => {

            setOpenedPost(
              await preparePost(p)
            );

          })}
        />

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

        <MusicPanel

          onSelect={song => {

            setSelectedMusic(song);
            setSelectedTags([]);
            setKind("post");
            setPreview(null);
            setPage("create");

          }}

        />

      )}

      {/* PAYLASIM STUDIOSU */}

      {page === "create" && (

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
                onChange={e =>
                  setKind(e.target.value)
                }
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

              <Icon name="image" size={44}/>

              Fotoğraf veya video seç

              <input
                name="media"
                type="file"
                accept={

                  kind === "reel"

                    ? "video/mp4,video/webm"

                    : "image/jpeg,image/png,image/webp,video/mp4,video/webm"

                }
                onChange={previewFile}
              />

            </label>

            {preview && (

              previewType === "video" ? (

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

            <textarea
              name="body"
              maxLength={2000}
              placeholder="Dünyayla bir şeyler paylaş..."
            />

            <div className="create-tools">

              <button
                type="button"
                className="ghost"
                onClick={() =>
                  setMusicOpen(true)
                }
              >

                <Icon name="music"/>

                Müzik Ekle

              </button>

              <button
                type="button"
                className="ghost"
                onClick={() =>
                  setTagOpen(true)
                }
              >

                <Icon name="tag"/>

                Kişi Etiketle

              </button>

            </div>

            {selectedTags.length > 0 && (

              <div className="tag-selected">

                {selectedTags.map(p => (

                  <button
                    type="button"
                    className="tag-chip"
                    key={p.id}
                    onClick={() =>

                      setSelectedTags(old =>

                        old.filter(
                          item => item.id !== p.id
                        )

                      )

                    }
                  >

                    @{p.username} ×

                  </button>

                ))}

              </div>

            )}

            {selectedMusic && (

              <div className="song selected-song">

                {safeUrl(selectedMusic.cover) ? (

                  <img
                    src={selectedMusic.cover}
                    alt="Albüm kapağı"
                  />

                ) : (

                  <div className="song-cover">

                    ♫

                  </div>

                )}

                <div className="grow">

                  <strong>

                    {selectedMusic.title ||
                      "YouTube videosu"}

                  </strong>

                  <small>

                    {selectedMusic.artist}

                  </small>

                  {selectedMusic.type === "library" && (

                    <small>

                      {selectedMusic.duration} saniye

                      {" · "}

                      Başlangıç: {selectedMusic.start} sn

                    </small>

                  )}

                </div>

                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    setSelectedMusic(null)
                  }
                >
                  Kaldır
                </button>

              </div>

            )}

            <button disabled={busy}>

              {busy
                ? "Yükleniyor..."
                : "Paylaş"}

            </button>

          </form>

        </section>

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

            <button
              onClick={() => create("reel")}
            >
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

              saved.some(
                s => s.post_id === p.id
              )

            )

          )}

          {!saved.length && (

            <p>
              Kaydedilen gönderi yok.
            </p>

          )}

        </>

      )}

      {/* PROFIL */}

      {["profile", "profile-view"].includes(page)
        && profileId && (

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

                  <Name
                    person={person(profileId)}
                  />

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

            <h3>

              {person(profileId).full_name}

            </h3>

            <p>

              {person(profileId).bio}

            </p>

            {safeUrl(
              person(profileId).website
            ) && (

              <a
                href={safeUrl(
                  person(profileId).website
                )}
                target="_blank"
                rel="noopener noreferrer"
              >

                {person(profileId).website}

              </a>

            )}

            {profileId === user.id ? (

              <button
                className="profile-edit"
                onClick={onEdit}
              >
                Profili Düzenle
              </button>

            ) : (

              <div className="actions">

                <button
                  onClick={() =>
                    follow(profileId)
                  }
                >

                  {following.has(profileId)
                    ? "Takibi Bırak"
                    : "Takip Et"}

                </button>

                <button
                  className="ghost"
                  onClick={() =>
                    openChat(profileId)
                  }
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
              ["tagged", "Etiketlenenler"]
            ].map(([id, label]) => (

              <button
                key={id}
                className={
                  profileTab === id
                    ? ""
                    : "ghost"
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

          <div className="explore-grid">

            {posts.filter(p => {

              if (p.kind === "story") {
                return false;
              }

              if (profileTab === "tagged") {

                return tags.some(t =>

                  t.post_id === p.id &&

                  t.tagged_user_id === profileId

                );

              }

              return (

                p.user_id === profileId &&

                (

                  profileTab === "all" ||

                  (p.kind || "post") === profileTab

                )

              );

            }).slice(0, visibleCount).map(p => (

              <button
                key={p.id}
                className="explore-tile"
                onClick={() =>
                  setOpenedPost(p)
                }
              >

                {p.mediaUrl ? (

                  p.media_type === "video" ? (

                    <video
                      src={p.mediaUrl}
                      muted
                      playsInline
                      preload="none"
                    />

                  ) : (

                    <img
                      src={p.mediaUrl}
                      alt="Gönderi"
                      loading="lazy"
                    />

                  )

                ) : (

                  <div className="explore-text">

                    {p.body}

                  </div>

                )}

                {p.kind === "reel" && (

                  <span className="reel-symbol">

                    ▶

                  </span>

                )}

              </button>

            ))}

          </div>

          <button
            className="ghost"
            onClick={() =>

              setVisibleCount(
                old => old + 10
              )

            }
          >
            Daha Fazla Göster
          </button>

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
                    target === p.id
                      ? ""
                      : "ghost"
                  }
                  onClick={() =>
                    setTarget(p.id)
                  }
                >

                  <Avatar
                    person={p}
                    size={38}
                  />

                  <Name person={p}/>

                  {messages.some(m =>

                    m.sender_id === p.id &&

                    m.receiver_id === user.id &&

                    !m.read_at

                  ) && (

                    <span className="unread-dot">

                      ●

                    </span>

                  )}

                </button>

              ))}

            </div>

            <div className="chat-panel">

              {target ? (

                <>

                  <div className="post-header">

                    <Avatar
                      person={person(target)}
                    />

                    <Name
                      person={person(target)}
                    />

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

                        <Name
                          person={person(m.sender_id)}
                        />

                        <div>

                          {m.message}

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
                    onSubmit={send}
                  >

                    <input
                      value={chat}
                      onChange={e =>
                        setChat(e.target.value)
                      }
                      placeholder="Mesaj yaz..."
                      maxLength={2000}
                      required
                    />

                    <button disabled={busy}>

                      <Icon name="send"/>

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

      {/* KISI ETIKETLEME */}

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

      {/* MUZIK SECME */}

      {musicOpen && page === "create" && (

        <div className="overlay">

          <div className="modal">

            <MusicPanel

              onClose={() =>
                setMusicOpen(false)
              }

              onSelect={song => {

                setSelectedMusic(song);

                setMusicOpen(false);

              }}

            />

          </div>

        </div>

      )}

      {/* GONDERI PENCERESI */}

      {openedPost && (

        <div className="overlay">

          <div className="modal">

            <button
              onClick={() =>
                setOpenedPost(null)
              }
            >
              Kapat ×
            </button>

            {renderPost(openedPost)}

          </div>

        </div>

      )}

      {/* HIKAYE IZLEME */}

      {story &&

        new Date(story.expires_at)
          .getTime() > now && (

        <div className="overlay story-overlay">

          <div className="modal card story-viewer">

            <div className="story-progress">

              <div style={{

                width: Math.max(

                  0,

                  Math.min(

                    100,

                    (

                      new Date(story.expires_at)
                        .getTime() - now

                    ) / 864000

                  )

                ) + "%"

              }}/>

            </div>

            <div className="post-header">

              <Avatar
                person={person(story.user_id)}
              />

              <Name
                person={person(story.user_id)}
              />

              <button
                className="push ghost"
                onClick={() => setStory(null)}
              >
                ×
              </button>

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

            <div className="actions">

              <button
                className="ghost"
                onClick={() => {

                  const i = stories.findIndex(
                    s => s.id === story.id
                  );

                  if (i > 0) {

                    openStory(
                      stories[i - 1]
                    );

                  }

                }}
              >

                ‹ Önceki

              </button>

              <button
                className="ghost"
                onClick={() => {

                  const i = stories.findIndex(
                    s => s.id === story.id
                  );

                  if (i < stories.length - 1) {

                    openStory(
                      stories[i + 1]
                    );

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
                    className="user-row"
                    key={v.user_id}
                  >

                    <Avatar
                      person={person(v.user_id)}
                    />

                    <Name
                      person={person(v.user_id)}
                    />

                  </div>

                ))}

              </section>

            )}

            {(story.user_id === user.id ||
              admin) && (

              <button
                onClick={() =>
                  deletePost(story)
                }
              >

                Hikâyeyi Sil

              </button>

            )}

          </div>

        </div>

      )}

    </div>

  );

}

// ANA UYGULAMA

function App() {

  const [session, setSession] =
    useState(null);

  const [profile, setProfile] =
    useState({});

  const [admin, setAdmin] =
    useState(false);

  const [allowed, setAllowed] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [page, setPage] =
    useState("home");

  const [mode, setMode] =
    useState("login");

  const [editing, setEditing] =
    useState(false);

  const [recovery, setRecovery] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  async function run(fn) {

    setBusy(true);
    setNotice("");

    try {

      await fn();

    } catch (e) {

      setNotice(
        e.message ||
        "Bir hata oluştu."
      );

    } finally {

      setBusy(false);

    }

  }

  useEffect(() => {

    db.auth.getSession().then(
      ({ data, error }) => {

        if (error) {

          setNotice(error.message);

        }

        setSession(
          data?.session || null
        );

        if (!data?.session) {

          setLoading(false);

        }

      }
    );

    const { data } = db.auth
      .onAuthStateChange(

        (event, nextSession) => {

          setSession(nextSession);

          if (event === "PASSWORD_RECOVERY") {

            setRecovery(true);

          }

        }

      );

    return () =>

      data.subscription.unsubscribe();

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

        const [p, isAdmin, status, roles] =

          await Promise.all([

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

        const adminResult = check(isAdmin);

        const roleData = roles.data || [];

        const role = roleData.find(
          r => r.user_id === session.user.id
        )?.role || null;

        if (!active) return;

        setProfile({

          ...(data || {

            username:

              session.user.user_metadata
                ?.username || "",

            full_name:

              session.user.user_metadata
                ?.full_name || "",

            bio: "",

            website: ""

          }),

          id: session.user.id,

          role,

          verified:

            status.data?.verified === true

        });

        setAdmin(
          adminResult === true
        );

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

        if (active) {

          setLoading(false);

        }

      }

    }

    loadAccount(true);

    const refresh = () =>

      loadAccount(false);

    const timer = setInterval(
      refresh,
      60000
    );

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

  // GIRIS VE KAYIT

  async function authenticate(e) {

    e.preventDefault();

    const data = new FormData(
      e.currentTarget
    );

    await run(async () => {

      const email = String(
        data.get("email") || ""
      ).trim();

      const password = String(
        data.get("password") || ""
      );

      if (recovery) {

        check(

          await db.auth.updateUser({

            password

          })

        );

        setRecovery(false);

        setNotice(
          "Şifreniz değiştirildi."
        );

      } else if (mode === "register") {

        if (
          password !== data.get("repeat")
        ) {

          throw new Error(
            "Şifreler aynı değil."
          );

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

              emailRedirectTo:
                window.location.origin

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

              redirectTo:
                window.location.origin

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

  // PROFIL DUZENLE

  async function saveProfile(e) {

    e.preventDefault();

    const data = new FormData(
      e.currentTarget
    );

    await run(async () => {

      let avatarUrl =
        profile.avatar_url || null;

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

        avatarUrl =

          db.storage
            .from("avatars")
            .getPublicUrl(path)
            .data.publicUrl +

          "?v=" + Date.now();

      }

      const result = await db
        .from("profiles")
        .upsert({

          id: session.user.id,

          username: String(
            data.get("username")
          ).trim().toLowerCase(),

          full_name: String(
            data.get("full_name")
          ).trim(),

          bio: String(
            data.get("bio") || ""
          ),

          website: String(
            data.get("website") || ""
          ),

          avatar_url: avatarUrl

        })
        .select()
        .single();

      if (result.error?.code === "23505") {

        throw new Error(
          "Bu kullanıcı adı kullanılıyor."
        );

      }

      const updated = check(result);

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

    await run(async () => {

      check(
        await db.auth.signOut()
      );

      setSession(null);
      setProfile({});
      setAdmin(false);
      setAllowed(false);
      setPage("home");
      setMode("login");
      setRecovery(false);
      setEditing(false);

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

        <div className="loader"/>

        <p>Yükleniyor...</p>

      </div>

    );

  }

  // KURUMSAL GIRIS EKRANI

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

              Sosyalleşmenin<br/>

              yeni nesli.

            </h2>

            <p>

              Türkiye'den dünyaya uzanan
              dijital topluluk.

            </p>

            <div className="brand-line"/>

            <small>

              PAYLAŞ · KEŞFET · BAĞLAN

            </small>

            <div className="actions">

              <span className="role-badge admin-badge">

                LIVE BETA

              </span>

              <span className="role-badge founder-badge">

                V{VERSION}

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

              {!recovery &&
                mode === "register" && (

                <>

                  <label>

                    Ad Soyad

                    <input
                      name="full_name"
                      placeholder="Adınız ve soyadınız"
                      maxLength={80}
                      required
                    />

                  </label>

                  <label>

                    Kullanıcı adı

                    <input
                      name="username"
                      placeholder="@kullaniciadi"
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

              {(recovery ||
                mode !== "forgot") && (

                <label>

                  Şifre

                  <input
                    name="password"
                    type="password"
                    placeholder="••••••••"
                    minLength={

                      mode === "login" &&
                      !recovery

                        ? 1

                        : 8

                    }
                    required
                  />

                </label>

              )}

              {!recovery &&
                mode === "register" && (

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
                    onClick={() =>
                      setMode("forgot")
                    }
                  >

                    Şifremi Unuttum

                  </button>

                )}

              </>

            )}

            {notice && (

              <p className="message">

                {notice}

              </p>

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

  // CAN SOCIAL MENU

  const menu = [

    ["home", "Ana Sayfa"],

    ["search", "Keşfet"],

    ["messages", "Mesajlar"],

    ["stories", "Hikâyeler"],

    ["reels", "Reels"],

    ["live", "Canlı Yayın"],

    ["music", "Müzikler"],

    ["create", "Oluştur"],

    ["saved", "Kaydedilenler"],

    ["profile", "Profilim"],

    ["corporate", "Kurumsal"]

  ];

  function navigate(id) {

    if (
      page === "live" &&
      id !== "live"
    ) {

      if (!window.confirm(

        "Canlı yayın sayfasından ayrılmak istediğine emin misin? Yayın açıksa sonlandırılabilir."

      )) return;

    }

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

          <h2>

            CAN <span>SOCIAL</span>

          </h2>

          <small>

            CONNECT TO THE WORLD

          </small>

        </div>

        <span className="nav-label">

          PLATFORM

        </span>

        {menu.map(([id, label]) => (

          <button
            key={id}
            className={

              "nav " +

              (page === id
                ? "active "
                : "") +

              (id === "create"
                ? "nav-create"
                : "")

            }
            onClick={() => navigate(id)}
          >

            <Icon name={id}/>

            <b>{label}</b>

            {id === "live" && (

              <small style={{

                marginLeft: "auto",

                color: "#ff6480",

                fontSize: "9px",

                fontWeight: 900

              }}>

                BETA

              </small>

            )}

          </button>

        ))}

        {admin && (

          <>

            <span className="nav-label">

              YÖNETİM

            </span>

            <button
              className={

                page === "admin"

                  ? "nav active"

                  : "nav"

              }
              onClick={() =>
                navigate("admin")
              }
            >

              <Icon name="admin"/>

              <b>Admin Paneli</b>

            </button>

          </>

        )}

        <div className="sidebar-footer">

          <Avatar person={profile}/>

          <div className="grow">

            <Name person={profile}/>

            <small className="block">

              CORPORATE V{VERSION}

            </small>

          </div>

        </div>

        <button
          className="nav logout"
          onClick={logout}
        >

          <Icon name="logout"/>

          Çıkış Yap

        </button>

      </aside>

      <main className="content">

        <header className="topbar">

          <img
            src={logo}
            alt="CAN SOCIAL"
          />

          <div>

            <strong>

              CAN SOCIAL

            </strong>

            <small className="block">

              TÜRKİYE'DEN DÜNYAYA

            </small>

          </div>

          <div className="push">

            <Name person={profile}/>

          </div>

        </header>

        {notice && (

          <p className="message">

            {notice}

          </p>

        )}

        {page === "admin" && admin ? (

          <FeatureBoundary
            title="CAN SOCIAL MANAGEMENT"
            onClose={() =>
              setPage("home")
            }
          >

            <Admin
              db={db}
              close={() =>
                setPage("home")
              }
            />

          </FeatureBoundary>

        ) : editing || !profile.username ? (

          <section className="card edit-profile">

            <h2>Profili Düzenle</h2>

            <Avatar
              person={profile}
              size={115}
            />

            <Name person={profile}/>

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

            </form>

          </section>

        ) : (

          <Social
            key={session.user.id}
            user={session.user}
            profile={profile}
            page={

              page === "admin"

                ? "home"

                : page

            }
            setPage={setPage}
            admin={admin}
            onEdit={() =>
              setEditing(true)
            }
          />

        )}

        <footer className="site-footer">

          <button
            className="plain"
            onClick={() =>
              navigate("corporate")
            }
          >

            CAN SOFTWARE

          </button>

          <span>

            © 2026 CAN SOCIAL

          </span>

          <span>

            V{VERSION} CORPORATE

          </span>

        </footer>

      </main>

    </div>

  );

}

createRoot(

  document.getElementById("root")

).render(

  <FeatureBoundary title="CAN SOCIAL">

    <App/>

  </FeatureBoundary>

);
